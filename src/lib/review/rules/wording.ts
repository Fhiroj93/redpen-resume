import type { Block } from "../../sheet/types";
import { CLICHES, FILLERS } from "../data/wording";
import { canBeDrawn, changesBetween } from "../diff";
import { toActive } from "../rewrite/passive";
import { anchor, check, count, lowerFirst, mark, phrasePattern } from "../tools";
import type { Choice, Context, Findings, Line, Mark, Rule } from "../types";
import { firstVerb, isNounHere, readVerb } from "../verbs";
import { openingLength } from "./openings";

/** Words that take space and say nothing, claims without proof, and sentences that hide who did the work. */

interface Phrase {
  pattern: RegExp;
  action: { type: "cut" } | { type: "use"; text: string } | { type: "show" };
  note: string;
  why: string;
}

function readPhrases(source: string): Phrase[] {
  return source
    .trim()
    .split("\n")
    .map((row) => {
      const [words, action, note, why] = row.split(" | ").map((part) => part.trim());
      return {
        pattern: phrasePattern(words.split("/")),
        action: action.startsWith("use ") ? { type: "use", text: action.slice(4) } : { type: action as "cut" | "show" },
        note,
        why,
      };
    });
}

const FILLER_PHRASES = readPhrases(FILLERS);
const CLICHE_PHRASES = readPhrases(CLICHES);

function fillerMarks(blocks: Block[]): Mark[] {
  return blocks.flatMap((block) =>
    FILLER_PHRASES.flatMap(({ pattern, action, note, why }) =>
      // "Various duties including" already has a note about the whole opening.
      [...block.text.matchAll(pattern)].filter((match) => match.index >= openingLength(block.text)).map((match) => {
        const after = block.text.slice(match.index + match[0].length);
        const before = block.text.slice(0, match.index);
        // "quickly and efficiently": the "and" goes too.
        const lead = action.type === "cut" ? (before.match(/(?<=\w+ly)\s+and\s+$/i)?.[0].length ?? 0) : 0;
        const tail = action.type === "cut" && !lead ? (after.match(/^\s+and\s+(?=\w+ly\b)/i)?.[0].length ?? 0) : 0;
        const from = match.index - lead;
        const to = match.index + match[0].length + tail;
        const use = action.type === "use" ? action.text : "";
        const text = use && /^\p{Lu}/u.test(match[0]) ? use.charAt(0).toUpperCase() + use.slice(1) : use;
        const choices: Choice[] = action.type === "show" ? [] : [{ label: action.type === "cut" ? "Cut it" : "Use this", edits: [{ type: "replace", block: block.id, from, to, text }] }];
        return mark({
          rule: "filler", score: "writing", shape: action.type === "show" ? "circle" : "strike", anchors: [anchor(block, from, to)], quote: match[0],
          insert: text || undefined, note: action.type === "cut" ? `Cut “${lowerFirst(match[0])}”` : note, title: action.type === "show" ? "Too vague" : "Words that add nothing", why,
          question: action.type === "show" ? "Which ones exactly? Write the two or three that matter." : undefined,
          choices, weight: action.type === "show" ? 40 : 32, tone: action.type === "show" ? "ask" : "fix",
        });
      }),
    ),
  );
}

/** Several clichés in one paragraph get one note, not a rash of them. */
function clicheMarks({ outline, sheet }: Context): { marks: Mark[]; total: number } {
  const listed = new Set(outline.sections.filter((section) => section.kind === "skills").flatMap((section) => section.blocks.map((block) => block.id)));
  const marks: Mark[] = [];
  let total = 0;
  for (const block of sheet.blocks) {
    // Soft skills inside the skills list have their own rule.
    if (listed.has(block.id) || !["text", "bullet", "title"].includes(block.role)) continue;
    const taken: { from: number; to: number; phrase: Phrase; words: string }[] = [];
    for (const phrase of CLICHE_PHRASES) {
      for (const match of block.text.matchAll(phrase.pattern)) {
        const [from, to] = [match.index, match.index + match[0].length];
        if (!taken.some((item) => from < item.to && to > item.from)) taken.push({ from, to, phrase, words: match[0] });
      }
    }
    if (!taken.length) continue;
    total += taken.length;
    const [first] = taken;
    taken.sort((a, b) => a.from - b.from);
    marks.push(
      mark({
        rule: "cliche", score: "writing", shape: "wave", anchors: taken.slice(0, 4).map((item) => anchor(block, item.from, item.to)),
        quote: taken.slice(0, 4).map((item) => item.words).join(", "), note: taken.length > 1 ? "Anyone can say this" : first.phrase.note,
        title: taken.length > 1 ? "Claims without proof" : "A claim without proof",
        why: taken.length > 1 ? "These words are in most résumés, so they do not help anyone choose you. One real example is worth more than all of them." : first.phrase.why,
        question: first.phrase.action.type === "show" ? "What did you do that proves it?" : undefined,
        choices: [],
        weight: 54 + Math.min(16, taken.length * 5), tone: "ask",
      }),
    );
  }
  return { marks, total };
}

/** Praise is normally written in the passive: "was promoted", "were awarded". That is fine. */
const FINE_IN_PASSIVE = new Set("awarded promoted selected chosen appointed nominated elected recognised recognized invited ranked certified retained commended praised adopted accepted published featured based located involved known used born required needed expected shortlisted honoured honored rewarded elevated".split(" "));
const PASSIVE = /^((?:\S+\s+){0,9}?\S+)\s+(was|were|is|are|has been|have been|had been)\s+(?:(?:also|later|then|successfully|\w+ly)\s+)?([a-z]+(?:(?:\s*,\s*|\s+and\s+)[a-z]+)*?)(?=\s+(?:by|to|for|in|on|at|with|using|from|every|each|before|after|during|within|as|through|via|daily|weekly|monthly)\b|[.,;]|\s*$)(.*)$/i;

interface Passive {
  subject: string;
  /** "was", "are", "has been" */
  helper: string;
  participles: string;
  rest: string;
}

function readPassive(text: string): Passive | null {
  const match = text.match(PASSIVE);
  if (!match) return null;
  const [, subject, helper, participles, rest] = match;
  const words = participles.split(/\s*,\s*|\s+and\s+/i);
  if (!words.every((word) => readVerb(word).some((item) => item.form === "participle")) || FINE_IN_PASSIVE.has(words[0].toLowerCase())) return null;
  // "Rebuilt the service that was used by..." already starts with a verb. "I was..." has its own rule.
  if (/^(?:I|we|he|she)\b/i.test(subject) || /\b(?:that|which|who|whom|when|where|while|because|and|so)\s*$/i.test(subject) || /[,;:]/.test(subject)) return null;
  const opening = firstVerb(subject);
  if (opening && !isNounHere(opening.word, subject.slice(opening.end)) && !opening.forms.every((form) => form === "ing")) return null;
  return { subject, helper, participles, rest };
}

export const isPassive = (text: string) => readPassive(text) !== null;

function passiveMark(line: Line): Mark | null {
  const { block, tense } = line;
  const { text } = block;
  const found = readPassive(text);
  if (!found) return null;
  const { subject, helper, participles, rest } = found;
  const from = subject.length + 1;
  const to = text.length - rest.length;
  const base = { rule: "passive", score: "writing" as const, quote: text.slice(from, to), title: "Who did it?", weight: 60 - line.rank * 4 };
  const underline = { shape: "underline" as const, anchors: [anchor(block, from, to)] };
  const other = rest.match(/^\s+by\s+(?!me\b|us\b|our team\b|the team\b|\w+ing\b)(the\s+\w+|\w+\.?(?:\s+[A-Z]\w+)?)/i);
  if (other) {
    return mark({ ...base, ...underline, note: "And your part?", why: `This line says that ${other[1]} did it. Write about your own part, or leave the line out.`, question: "What did you do here?", tone: "ask" });
  }
  // "Attendance is marked by scanning the face" describes a program. Nobody can turn that into something you did.
  const isMine = /\bby\s+(?:me|us)\b/i.test(rest) || !/^(?:is|are)$/i.test(helper);
  const result = isMine ? toActive(/^(?:is|are)$/i.test(helper) ? tense : "past", lowerFirst(subject), participles, rest) : null;
  if (!result) {
    return mark({ ...base, ...underline, note: "Who did it?", why: "The passive hides the person who did the work. If that was you, say it first.", question: "Did you make this happen? Then start with what you built or did.", tone: "ask" });
  }
  const changes = changesBetween(text, result);
  const marks = canBeDrawn(changes) ? { shape: "strike" as const, anchors: changes.map((change) => ({ ...anchor(block, change.from, change.to), ...(change.text ? { insert: change.text } : {}) })) } : underline;
  return mark({
    ...base, ...marks, note: "Who did it? You", why: "The passive hides the person who did the work. That person is you, so say it first.",
    choices: [{ label: "Use this", edits: [{ type: "replace", block: block.id, from: 0, to: text.length, text: result }], result }], tone: "fix",
  });
}

export const wording: Rule = (context): Findings => {
  if (!context.english) return { checks: [], marks: [] };
  const prose = context.sheet.blocks.filter((block) => block.role === "text" || block.role === "bullet");
  const fillers = fillerMarks(prose);
  const { marks: cliches, total } = clicheMarks(context);
  const passives = context.lines.map(passiveMark).filter((item) => item !== null);
  const words = total + fillers.length;
  return {
    checks: [
      check("writing", "wording", "No empty words", 12, 1 - words * 0.14, words ? `${count(words, "word or phrase", "words or phrases")} an editor would cut or question.` : "Every word does some work."),
      ...(context.lines.length ? [check("writing", "active", "You are the one doing things", 6, 1 - passives.length * 0.4, passives.length ? `${count(passives.length, "line hides", "lines hide")} who did the work.` : "No hidden people.")] : []),
    ],
    marks: [...fillers, ...cliches, ...passives],
  };
};
