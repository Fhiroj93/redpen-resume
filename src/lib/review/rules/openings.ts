import { ANY_PART, LEARN_QUESTION, NOT_WEAK, OPENINGS, PART_QUESTIONS, QUALITY, QUALITY_QUESTION, type Opening } from "../data/openings";
import { canBeDrawn, changesBetween } from "../diff";
import { convertLater, readHead } from "../rewrite/joined";
import { asTeam, doneForSomeone, prizeFirst, withGroupLast, withoutPronoun } from "../rewrite/people";
import { startWithVerb } from "../rewrite/start";
import { toolsLast, whatWithTools } from "../rewrite/tools";
import { verbChoices } from "../rewrite/choices";
import { readsWell } from "../grammar";
import { anchor, check, count, mark, phrasePattern } from "../tools";
import type { Anchor, Check, Choice, Findings, Line, Mark, Rule } from "../types";
import { capitalise, firstVerb, inTense, isNounHere, isOnlyVerb, readVerb } from "../verbs";

/** The first words of a line decide whether the rest is read. This file looks only at them. */

const PATTERNS = OPENINGS.map((opening) => ({ opening, pattern: new RegExp(`^${phrasePattern(opening.words, "").source}`, "iu") }));
const PRONOUN = /^(?:in this (?:project|role|job|internship|position),?\s+)?(?:(?:I|we)(?:['’](?:ve|m|d)|\s+(?:have|had|also|am|was|were|personally|successfully))*)\s+/i;

/** How a line begins when it begins weakly, or null. Other rules wait until that is fixed. */
export function weakOpening(text: string): Opening["kind"] | null {
  return findOpening(text)?.opening.kind ?? null;
}

/** How many letters of the line belong to the weak opening. */
export const openingLength = (text: string) => findOpening(text)?.words.length ?? 0;

const SHARE = OPENINGS.find(({ kind }) => kind === "share") as Opening;

interface Found {
  opening: Opening;
  /** The weak words, as written. */
  words: string;
  rest: string;
}

function findOpening(text: string): Found | null {
  const start = text.match(PRONOUN)?.[0].length ?? 0;
  // "Supported 300 users" is fine. "Supported the sales team in closing deals" hides who closed them.
  const supported = text.slice(start).match(/^supported\s+/i);
  if (supported && TEAM_FIRST.test(text.slice(start + supported[0].length))) return { opening: SHARE, words: text.slice(0, start + supported[0].length), rest: text.slice(start + supported[0].length) };
  for (const { opening, pattern } of PATTERNS) {
    const plain = text.match(pattern);
    const found = plain ?? (start ? text.slice(start).match(pattern) : null);
    if (!found) continue;
    const words = text.slice(0, (plain ? 0 : start) + found[0].length);
    const rest = text.slice(words.length).trimStart();
    if (rest && !(opening.kind === "ask" && NOT_WEAK.test(rest))) return { opening, words, rest };
  }
  return null;
}

const whole = (line: Line, text: string): Choice["edits"] => [{ type: "replace", block: line.block.id, from: 0, to: line.block.text.length, text }];
const offer = (line: Line, result: string, label = "Use this"): Choice => ({ label, edits: whole(line, result), result });
const newer = (line: Line) => Math.max(0, 12 - line.rank * 6);

/**
 * The pencil may only draw what someone gets. When the new line is the old one with a few words changed, those words are struck
 * and the new ones written above. When the words change places, only the opening is underlined and the new line stands in the note.
 */
function drawn(line: Line, result: string, opening: string): Pick<Mark, "shape" | "anchors"> {
  const { block } = line;
  const changes = changesBetween(block.text, result);
  if (canBeDrawn(changes)) return { shape: "strike", anchors: changes.map(({ from, to, text }): Anchor => ({ ...anchor(block, from, to), ...(text ? { insert: text } : {}) })) };
  return { shape: "underline", anchors: [anchor(block, 0, opening.trimEnd().length)] };
}

const questionFor = (rest: string) => PART_QUESTIONS.find(({ when }) => when.test(rest))?.ask ?? ANY_PART;

/** Customers and students are the ones who are served. To help them is the job, so the line only needs to say how. */
const SERVED = /^(?:(?:the|our|all|new)\s+)*(?:customers|clients|patients|students|visitors|guests|users|children|people|passengers|residents)\s+(?:to\s+)?([a-z-]+)\b/i;

/** "Helped" and "was given" are over, even in a job that goes on. "Responsible for" is not. */
const IS_PAST = /\b(?:was|were|had|included|helped|assisted|supported|worked|participated|contributed|took|did|dealt|handled|looked)\b/i;
/** "the sales team in closing deals": the work comes after the people. */
const TEAM_FIRST = /^(?:the|our|my)\s+(?:[\w-]+\s+){0,3}(?:team|department|staff|crew)\s+(?:in|with|to)\s+/i;

function openingMark(line: Line, { opening, words, rest }: Found): Mark | null {
  const { block } = line;
  const tense = IS_PAST.test(words) ? "past" : line.tense;
  const { kind, note, why } = opening;
  const base = { rule: "weak-opening", score: "writing" as const, title: "Weak first words", note, why, quote: words.trim() };
  const ask = (question: string, choices: Choice[] = []): Mark =>
    mark({ ...base, shape: "underline", anchors: [anchor(block, 0, words.trimEnd().length)], question, choices, weight: (kind === "learn" ? 64 : 72) + newer(line), tone: "ask" });
  const fix = (result: string, choices: Choice[], weight: number): Mark => {
    const marks = drawn(line, result, words);
    return mark({ ...base, ...marks, question: marks.shape === "underline" ? questionFor(rest) : undefined, choices, weight: weight + newer(line), tone: "fix" });
  };

  if (kind === "learn") return ask(QUALITY.test(rest) ? QUALITY_QUESTION : LEARN_QUESTION);

  if (kind === "drop" || kind === "share") {
    // "Helped customers find the right product" already says what was done.
    const served = /^(?:helped|assisted)$/i.test(words.trim()) ? rest.match(SERVED) : null;
    if (served && readVerb(served[1]).some((item) => item.form === "base")) return null;
    const prize = /^(?:.*\b)?(?:participated|part) in$/i.test(words.trim()) ? prizeFirst(rest) : null;
    if (prize) return fix(prize, [offer(line, prize)], 74);
    // "Helped prepare the report" has its verb without "to". "Contributed to open source projects" has none.
    const isNounNext = /\b(?:contributed|assigned) to$/i.test(words.trim()) && !isOnlyVerb(rest.split(/\s/)[0]);
    const bare = !isNounNext && /\b(?:to|helped|assisted|team)$/i.test(words.trim());
    const team = rest.match(TEAM_FIRST)?.[0] ?? "";
    const result = startWithVerb(rest.slice(team.length), tense, { bare: team ? /\bto\s+$/i.test(team) : bare }) ?? (bare ? doneForSomeone(rest, tense) : null);
    if (result && kind === "drop") return fix(result, [offer(line, result)], 88);
    if (result) return fix(result, [offer(line, result, "I did this"), offer(line, asTeam(result), "We did it together")], 74);
  } else {
    const together = withGroupLast(rest, tense);
    if (together) return fix(together, [offer(line, together)], 76);
    const result = startWithVerb(rest, tense);
    if (result) return fix(result, [offer(line, result, "I did this"), offer(line, asTeam(result), "We did it together")], 78);
    const what = /\b(?:with|on|in)$/i.test(words.trim()) ? whatWithTools(rest, tense) : null;
    if (what) return mark({ ...ask("What did you make or do with it? One small thing is enough.", [offer(line, what)]), note: `And ${what.match(/^\S+/)?.[0].toLowerCase()} what?` });
  }

  // "Worked in the accounts department" says where, "Worked with the marketing team" says with whom. Neither says what.
  const isPlace = /\b(?:worked|working|work)(?: closely| directly)? (?:in|for)$/i.test(words.trim());
  const isGroup = /\bwith$/i.test(words.trim()) && !/^(?:(?:the|our|walk-in|regular|new)\s+)*(?:customers|clients|guests|patients|visitors)\b/i.test(rest) && kind === "ask" && !/^dealt/i.test(words.trim());
  // Whoever took part in a camp or helped in a kitchen did not have to run it, so nothing is offered for "share".
  const choices = isPlace || isGroup || kind === "share" ? [] : verbChoices(rest, tense, { leads: kind === "drop" });
  if (!choices.length && /\blooking after$/i.test(words)) {
    const result = `${tense === "past" ? "Looked" : "Look"} after ${rest}`;
    return fix(result, [offer(line, result)], 70);
  }
  if (!choices.length) return ask(questionFor(rest));
  const asked = choices.slice(0, 2).map(({ verb }) => `${verb}?`).join(" ");
  const added = choices[0].line.slice(choices[0].verb.length).trimStart().slice(0, -rest.length).trim();
  const at = block.text.length - rest.length;
  return mark({
    ...base, shape: "strike", anchors: [{ ...anchor(block, 0, words.trimEnd().length), insert: asked }, ...(added ? [{ ...anchor(block, at, at), insert: added }] : [])],
    question: "Which word is true for you?", choices: choices.map(({ verb, line: result }) => offer(line, result, verb)), weight: 80 + newer(line), tone: "ask",
  });
}

/** "Used React for front end" puts the tool first. The reader wants to know what was made with it. */
function toolsFirstMark(line: Line, start: number): Mark | null {
  const { text } = line.block;
  const used = text.slice(start).match(/^(?:used|using|utili[sz]ed|utili[sz]ing)\s+/i);
  if (!used) return null;
  const result = toolsLast(text.slice(start + used[0].length), /ed\s/i.test(used[0]) ? "past" : line.tense);
  if (!result) return null;
  const words = text.slice(0, start + used[0].length).trim();
  return mark({
    rule: "tools-first", score: "writing", ...drawn(line, result, words), quote: words, note: "What did you make?", title: "The tool comes before the work",
    why: "“Used” tells the reader which tool you opened. Start with what you made, then name the tool.",
    choices: [offer(line, result)], weight: 50 + newer(line), tone: "fix",
  });
}

function pronounMark(line: Line, pronoun: string): Mark | null {
  const { block, tense } = line;
  const isWe = /^(?:in this \w+,?\s+)?we\b/i.test(pronoun);
  const result = withoutPronoun(block.text.slice(pronoun.length), tense);
  const base = {
    rule: "first-person", score: "writing" as const, quote: pronoun.trim(), weight: 58 + newer(line),
    note: isWe ? "What did you do?" : "Leave out I", title: isWe ? "“We” hides your part" : "No need for “I”",
    why: isWe ? "A résumé is about one person. Say which part of the work was yours." : "Everyone knows the page is about you. Start with the verb. It is shorter and it sounds more certain.",
  };
  if (!result) return mark({ ...base, shape: "underline", anchors: [anchor(block, 0, pronoun.trimEnd().length)], question: "What did you do? Start the line with that word.", tone: "ask" });
  const choices = isWe ? [offer(line, result, "I did this"), offer(line, asTeam(result), "We did it together")] : [offer(line, result)];
  return mark({ ...base, ...drawn(line, result, pronoun), choices, tone: "fix" });
}

/** "Maintaining ledgers" and "Preparation of reports" sound like a job description. */
function verbFormMark(line: Line): Mark | null {
  const { block, tense } = line;
  const { text } = block;
  const word = text.match(/^[A-Za-z-]+/)?.[0] ?? "";
  const isGerund = /ing$/i.test(word) && !isNounHere(word, text.slice(word.length)) && readVerb(word).some((item) => item.form === "ing");
  const isNoun = /^(?:the\s+)?[A-Za-z-]+(?:\s+and\s+[A-Za-z-]+)?\s+of\s/i.test(text) || /^co-?ordination with\s/i.test(text) || /^data (?:entry|collection|analysis|cleaning)\b/i.test(text);
  const result = isGerund || isNoun ? startWithVerb(text, tense) : null;
  if (!result) return null;
  const [change] = changesBetween(text, result);
  const old = text.slice(0, change?.to ?? word.length);
  const time = tense === "past" ? "This work is finished, so tell it in the past tense" : "This is your job now, so use the present tense";
  return mark({
    rule: "verb-form", score: "writing", ...drawn(line, result, old), quote: old, note: "Make it a verb", title: "Start with a clear verb",
    why: `“${old}” sounds like a job description. ${time}: “${change?.text || result.split(" ")[0]}”.`,
    choices: [offer(line, result)], weight: 56 + newer(line), tone: "fix",
  });
}

/** The note about the first words of a line, or null when it starts well. */
export function firstWordsMark(line: Line): Mark | null {
  const { text } = line.block;
  const opening = findOpening(text);
  if (opening) return openingMark(line, opening);
  const pronoun = text.match(PRONOUN)?.[0] ?? "";
  const toolsFirst = toolsFirstMark(line, pronoun.length);
  if (toolsFirst) return toolsFirst;
  if (pronoun) return pronounMark(line, pronoun);
  // "Working as a buddy for new joiners" says what it needs to.
  if (/^work(?:ing|ed)?\s+as\b/i.test(text)) return null;
  return verbFormMark(line) ?? tenseMark(line);
}

/** "Manage petty cash" in a job that ended, or "Manages a team" in any job. */
function tenseMark(line: Line): Mark | null {
  const { block, tense, entry } = line;
  const { text } = block;
  const first = firstVerb(text);
  if (!first || !entry.span) return null;
  const isThird = first.forms.includes("third") && !first.forms.includes("base");
  const isBase = first.forms.includes("base") && !first.forms.some((form) => form === "past" || form === "participle");
  const next = text.slice(first.end).trimStart();
  // "Support engineer for..." and "Design of..." use the same word as a noun.
  if (!next || isNounHere(first.word, next) || /^(?:of|for|on|to|in|engineer|lead|developer|manager|team|member|work|role|:|-|–)\b/i.test(next)) return null;
  const isWrong = isThird || (tense === "past" && isBase && line.section.kind === "experience");
  if (!isWrong) return null;
  const start = text.toLowerCase().indexOf(first.word.toLowerCase());
  const form = isThird ? "third" : "base";
  const base = {
    rule: "tense", score: "writing" as const, title: tense === "past" ? "This job has ended" : "Write as if you say it yourself", weight: 50 + newer(line),
    why: tense === "past" ? "Use the past tense for work that is finished. Mixed tenses make people check the dates again." : "“Manages a team” sounds as if someone else wrote it. Use the plain form of the verb.",
  };
  const verb = capitalise(inTense(first.verb, tense));
  const unsure = mark({ ...base, shape: "underline", anchors: [anchor(block, start, start + first.word.length)], quote: first.word, note: tense === "past" ? "Past tense" : `${verb}, not ${first.word.toLowerCase()}`, question: `Start with “${verb}”, and check the other verbs in the line.`, tone: "ask" });
  const head = readHead(text.slice(start), form);
  const rest = head && convertLater(text.slice(start + head.end), form, tense);
  if (!head || !rest) return unsure;
  const words = head.verbs.map((verb) => inTense(verb, tense));
  const verbs = words.length < 2 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  const result = capitalise(`${text.slice(0, start)}${verbs}${rest}`);
  if (!readsWell(result)) return unsure;
  return mark({ ...unsure, key: "tense", ...drawn(line, result, text.slice(0, start + head.end)), quote: text.slice(start, start + head.end), question: undefined, choices: [offer(line, result)], tone: "fix" });
}

export const openings: Rule = ({ lines, english }): Findings => {
  if (!english || !lines.length) return { checks: [], marks: [] };
  const marks = lines.map(firstWordsMark).filter((item) => item !== null);
  const total = (...rules: string[]) => marks.filter((item) => rules.includes(item.rule)).length;
  const weak = total("weak-opening", "verb-form");
  const people = total("first-person");
  const tenses = total("tense");
  const checks: Check[] = [
    check("writing", "openings", "Lines start with a strong verb", 22, 1 - weak / lines.length, weak ? `${count(weak, "line")} of ${lines.length} start weakly.` : `All ${lines.length} lines start well.`),
    check("writing", "person", "No “I” and “we”", 6, 1 - (people / lines.length) * 2, people ? `${count(people, "line starts", "lines start")} with “I” or “we”.` : "Clean."),
    check("writing", "tense", "The tense fits the dates", 8, 1 - (tenses / lines.length) * 2.5, tenses ? `${count(tenses, "line")} in the wrong tense.` : "Finished jobs are in the past tense, the current one in the present."),
  ];
  return { checks, marks };
};
