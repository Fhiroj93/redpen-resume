import type { Sheet } from "../sheet/types";
import type { Mark } from "./types";

/**
 * A page full of red helps nobody. A good editor gives you the notes that matter most, waits, and then looks again.
 * This chooses the notes for one pass.
 */

export const PASS_SIZE = 9;
const TICKS = 2;
/** First the way a line starts, then its number. The question makes no sense while the line may still change. */
const STARTS = new Set(["weak-opening", "verb-form", "first-person", "tense", "tools-first", "passive"]);
const SMALL = new Set(["spelling", "name-capitals", "blank", "dialect", "weak-skill", "unlisted", "fit-spelling", "fit-missing"]);

const overlap = (a: Mark, b: Mark) => a.anchors.some((one) => b.anchors.some((two) => one.block === two.block && one.from <= two.to && two.from <= one.to));

function fits(candidate: Mark, chosen: Mark[], perRule: number): boolean {
  if (chosen.filter((mark) => mark.rule === candidate.rule).length >= perRule) return false;
  if (!candidate.anchors.length) return chosen.filter((mark) => !mark.anchors.length).length < 2;
  if (chosen.some((mark) => overlap(mark, candidate))) return false;
  // One thing to think about for each line. Small corrections of a word may stand next to it.
  const shares = (mark: Mark) => mark.anchors.some((one) => candidate.anchors.some((two) => one.block === two.block));
  const neighbours = chosen.filter(shares);
  return neighbours.length === 0 || (neighbours.length === 1 && (SMALL.has(candidate.rule) || SMALL.has(neighbours[0].rule)));
}

/** Sorts marks the way people read: from the top, then from the left. Notes about the whole page come first. */
export function inReadingOrder(marks: Mark[], sheet: Sheet): Mark[] {
  const place = new Map(sheet.blocks.map((block, index) => [block.id, index]));
  const at = (mark: Mark) => (mark.anchors[0] ? (place.get(mark.anchors[0].block) ?? 0) : -1);
  return [...marks].sort((a, b) => at(a) - at(b) || (a.anchors[0]?.from ?? 0) - (b.anchors[0]?.from ?? 0));
}

export function pickMarks(marks: Mark[], sheet: Sheet, dismissed: ReadonlySet<string> = new Set(), size = PASS_SIZE): Mark[] {
  const open = marks.filter((mark) => !dismissed.has(mark.id));
  const starting = new Set(open.filter((mark) => STARTS.has(mark.rule)).map((mark) => mark.anchors[0]?.block));
  const weigh = (mark: Mark) => mark.weight - (mark.rule === "no-number" && starting.has(mark.anchors[0]?.block) ? 40 : 0);
  const candidates = open.filter((mark) => mark.tone !== "good").sort((a, b) => weigh(b) - weigh(a));
  const chosen: Mark[] = [];
  for (const perRule of [2, 3]) {
    for (const candidate of candidates) {
      if (chosen.length >= size) break;
      if (!chosen.includes(candidate) && fits(candidate, chosen, perRule)) chosen.push(candidate);
    }
  }
  const good = open.filter((mark) => mark.tone === "good" && !chosen.some((other) => overlap(other, mark))).slice(0, TICKS);
  return inReadingOrder([...chosen, ...good], sheet);
}
