import { verbChoices } from "../rewrite/choices";
import { anchor, check, count, mark, wholeBlock, wordCount } from "../tools";
import type { Choice, Findings, Line, Mark, Rule } from "../types";
import { capitalise, firstVerb, readVerb } from "../verbs";
import { weakOpening } from "./openings";

/** The rhythm of the page: lines that are too long or too short, and the same first word again and again. */

const TOO_LONG = 36;

/** The best place to cut a long line in two: a full stop, a semicolon, or "and" before another verb. */
function findSplit(text: string): { at: number; rest: string } | null {
  const middle = text.length / 2;
  const places = [
    ...[...text.matchAll(/[.;]\s+(?=\S)/g)].map((match) => ({ at: match.index + (match[0][0] === "." ? 1 : 0), next: match.index + match[0].length })),
    ...[...text.matchAll(/,?\s+(?:and|while also|also)\s+(?=([a-z-]+))/g)]
      .filter((match) => readVerb(match[1]).some((item) => item.form === "past"))
      .map((match) => ({ at: match.index, next: match.index + match[0].length })),
  ].filter(({ at, next }) => wordCount(text.slice(0, at)) >= 5 && wordCount(text.slice(next)) >= 5);
  const best = places.sort((a, b) => Math.abs(a.at - middle) - Math.abs(b.at - middle))[0];
  return best ? { at: best.at, rest: capitalise(text.slice(best.next).trim()) } : null;
}

function lengthMark(line: Line): Mark | null {
  const { block } = line;
  const words = wordCount(block.text);
  if (words > TOO_LONG) {
    const split = findSplit(block.text);
    const choices: Choice[] = split ? [{ label: "Split it here", edits: [{ type: "split", block: block.id, at: split.at, text: split.rest }], result: `${block.text.slice(0, split.at)} / ${split.rest}` }] : [];
    return mark({
      rule: "too-long", score: "writing", shape: "bracket", anchors: [wholeBlock(block)], key: "long", quote: `${block.text.slice(0, 60)}…`,
      note: split ? "Two ideas. Split it" : "Too long. Cut it", title: `${words} words in one line`,
      why: "People skim. A line of 12 to 25 words is read, a paragraph is jumped over.",
      question: split ? undefined : "Which half would you miss less?", choices, weight: 46 - line.rank * 4, tone: split ? "fix" : "ask",
    });
  }
  if (words <= 3 && !/\d/.test(block.text) && block.text.trim()) {
    return mark({
      rule: "too-short", score: "writing", shape: "underline", anchors: [wholeBlock(block)], key: "short", quote: block.text,
      note: "Tell me more", title: "Too short to mean anything",
      why: "Three words leave the reader guessing. Add what it was for and how often.", question: "For whom, how often, and what came out of it?", weight: 48 - line.rank * 4, tone: "ask",
    });
  }
  return null;
}

/** These say that something was made. Another word for it does not change what the person claims. */
const MADE = new Set(["Built", "Designed", "Wrote", "Build", "Design", "Write"]);
const MAKING = /^(?:develop|create|make|build|design|implement|code|program)$/;

function repeatMarks(lines: Line[]): Mark[] {
  const byVerb = new Map<string, { line: Line; word: string; at: number }[]>();
  for (const line of lines) {
    const first = firstVerb(line.block.text);
    // "Worked on" and "Used" have a note of their own.
    if (!first || weakOpening(line.block.text) || first.verb.base === "use") continue;
    const at = line.block.text.toLowerCase().indexOf(first.word.toLowerCase());
    const key = first.verb.base;
    byVerb.set(key, [...(byVerb.get(key) ?? []), { line, word: first.word, at }]);
  }
  return [...byVerb.entries()]
    .filter(([, uses]) => uses.length >= 3 && uses.length / lines.length > 0.18)
    .map(([base, uses]) => {
      const last = uses[uses.length - 1];
      const { block } = last.line;
      const after = last.at + last.word.length;
      const others = MAKING.test(base) ? verbChoices(block.text.slice(after).trim(), last.line.tense).filter(({ verb }) => MADE.has(verb) && verb !== capitalise(last.word)) : [];
      return mark({
        rule: "repeat", score: "writing", shape: "circle", anchors: uses.slice(0, 4).map(({ line, word, at }) => anchor(line.block, at, at + word.length)), quote: last.word,
        note: `“${capitalise(last.word.toLowerCase())}” ${uses.length} times`, title: `“${capitalise(last.word.toLowerCase())}” starts ${uses.length} lines`,
        why: "The same first word makes different work look the same. Change some of them to the word that fits best.",
        question: others.length ? "For the last one, would one of these be more exact?" : "Which exact verb fits each line? What did you do first, and what was hard?",
        choices: others.map(({ verb, line: result }) => ({ label: verb, edits: [{ type: "replace", block: block.id, from: 0, to: block.text.length, text: result }], result })),
        weight: 44 + uses.length * 2, tone: "ask",
      });
    });
}

export const shape: Rule = ({ lines, english }): Findings => {
  if (!lines.length) return { checks: [], marks: [] };
  const lengths = lines.map(lengthMark).filter((item) => item !== null);
  const long = lengths.filter((item) => item.rule === "too-long").length;
  const short = lengths.length - long;
  const checks = [
    check("writing", "length", "Lines are easy to read", 8, 1 - (lengths.length / lines.length) * 2, lengths.length ? [long ? `${count(long, "line")} too long` : "", short ? `${count(short, "line")} too short` : ""].filter(Boolean).join(", ") + "." : "No line is too long or too short."),
  ];
  if (!english) return { checks, marks: lengths };
  const repeats = repeatMarks(lines);
  return {
    checks: [...checks, check("writing", "variety", "Different verbs", 6, 1 - repeats.length * 0.5, repeats.length ? repeats.map((item) => item.title).join(". ") + "." : "No verb is used too often.")],
    marks: [...lengths, ...repeats],
  };
};
