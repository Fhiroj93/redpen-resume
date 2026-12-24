import { ANY_QUESTION, NUMBER_QUESTIONS } from "../data/questions";
import { changesBetween } from "../diff";
import { placeForNumber } from "../rewrite/numbers";
import { anchor, check, hasNumber, mark, wholeBlock, wordCount } from "../tools";
import type { Findings, Line, Mark, Rule } from "../types";
import { firstVerb } from "../verbs";
import { firstWordsMark, weakOpening } from "./openings";
import { isPassive } from "./wording";

/** Finds lines without a result and asks the question that helps to find one. Also ticks the lines that are already good. */

/** How much a number would help here. New jobs and countable work come first. */
function weigh(line: Line, isAnything: boolean): number {
  const recent = Math.max(0, 16 - line.rank * 8);
  return 52 + recent + (isAnything ? -14 : 6) + (line.section.kind === "experience" ? 4 : 0);
}

/** A number would not help here. The line has another problem, or none. */
const NOT_A_RESULT = /^(?:use|used|using|utili[sz]ed|utili[sz]ing|worked|working|report(?:s|ed|ing)? to)\b/i;

/** The place is written above the line as a question. The new line, with its [number], stands in the note. */
function numberMark(line: Line): Mark | null {
  const { block } = line;
  const { text } = block;
  const place = placeForNumber(text);
  const work = text.slice(firstVerb(text)?.end ?? 0);
  const question = place ?? NUMBER_QUESTIONS.find(({ when }, index) => when.test(index ? work : text)) ?? ANY_QUESTION;
  // A long line that says something exact can be good without a number, and a very short one has another problem.
  if (question === ANY_QUESTION && (wordCount(text) > 9 || wordCount(text) < 5)) return null;
  const at = place ? (changesBetween(text, place.line)[0]?.from ?? text.length) : text.replace(/[.;,\s]+$/, "").length;
  return mark({
    rule: "no-number", score: "writing", shape: "caret", anchors: [anchor(block, at, at)], key: "number", quote: text,
    insert: question.hand, note: question.hand.charAt(0).toUpperCase() + question.hand.slice(1),
    title: "No result yet",
    why: "A number lets the reader see the size of your work. An honest estimate is fine: “about 30 a day”.",
    question: question.ask, choices: place ? [{ label: "Use this", edits: [{ type: "replace", block: block.id, from: 0, to: text.length, text: place.line }], result: place.line }] : [],
    weight: weigh(line, question === ANY_QUESTION), tone: "ask",
  });
}

const isStrong = (line: Line) => {
  const { text } = line.block;
  const words = wordCount(text);
  const verb = firstVerb(text);
  return hasNumber(text) && words >= 8 && words <= 32 && Boolean(verb) && !verb?.forms.every((form) => form === "ing") && /\d/.test(text) && !weakOpening(text);
};

export const results: Rule = ({ lines, english, profile }): Findings => {
  if (!english || !lines.length) return { checks: [], marks: [] };
  const marks: Mark[] = [];
  const counted = lines.filter((line) => hasNumber(line.block.text));
  for (const line of lines) {
    const { text } = line.block;
    // First the way a line starts, then its number. "Involved in fixing bugs" gets its question once it says "Fixed bugs".
    if (hasNumber(text) || wordCount(text) < 3 || isPassive(text) || !firstVerb(text) || NOT_A_RESULT.test(text) || firstWordsMark(line)) continue;
    const found = numberMark(line);
    if (found) marks.push(found);
  }

  // Ask for a few numbers, not for one in every line. The best places are the newest jobs.
  const target = profile.level === "student" ? 0.35 : 0.5;
  const share = counted.length / lines.length;
  const missing = Math.max(0, Math.ceil(target * lines.length) - counted.length);
  // Two questions about the same project feel like an exam, so each job or project gets one before any gets two.
  const byEntry = new Map<string, number>();
  const wanted = marks
    .sort((a, b) => b.weight - a.weight)
    .map((item) => {
      const entry = lines.find((line) => line.block.id === item.anchors[0].block)?.entry.id ?? "";
      const turn = byEntry.get(entry) ?? 0;
      byEntry.set(entry, turn + 1);
      return { item, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .slice(0, missing)
    .map(({ item, turn }) => ({ ...item, weight: item.weight - turn * 12 }));

  const strong = lines
    .filter(isStrong)
    .sort((a, b) => a.rank - b.rank || (b.block.text.match(/\d+/g)?.length ?? 0) - (a.block.text.match(/\d+/g)?.length ?? 0))
    .slice(0, 2)
    .map((line) =>
      mark({
        rule: "good-line", score: "writing", shape: "tick", anchors: [wholeBlock(line.block)], key: "good", quote: line.block.text,
        note: "Good. Keep this", title: "This is a strong line",
        why: "It starts with a verb, says what you did and gives a number the reader can picture. Use it as the model for the others.",
        weight: 40, tone: "good",
      }),
    );

  return {
    checks: [
      check("writing", "results", "Lines with a number or result", 22, share / target, `${counted.length} of ${lines.length} lines have one. ${missing ? `${missing} more would be enough.` : "That is enough."}`),
    ],
    marks: [...wanted, ...strong],
  };
};
