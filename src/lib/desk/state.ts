import type { ReadDocument } from "../documents/read-document";
import { review, type Profile, type Review } from "../review";
import { sourceOf } from "../review/context";
import { inReadingOrder, pickMarks } from "../review/pick";
import type { Mark, Source } from "../review/types";
import { buildSheet } from "../sheet/build";
import { applyEdits, mergeUp, nudge, setText, type Edit } from "../sheet/edit";
import type { Sheet } from "../sheet/types";
import { shiftMarks } from "./shift";

/** Everything that is on the desk. All changes go through `deskReducer`, so each of them can be undone and tested. */

interface Step {
  sheet: Sheet;
  left: string[];
  pass: string[];
}

export interface Desk {
  /** The file as it was read. The "As a machine reads it" view shows this. */
  original: ReadDocument;
  source: Source;
  isSample: boolean;
  sheet: Sheet;
  review: Review;
  /** True while someone is typing and the rules have not looked at the page yet. */
  stale: boolean;
  profile: Partial<Profile>;
  advert: string;
  /** The notes of this pass. A good editor does not show everything at once. */
  pass: string[];
  passes: number;
  /** Notes the visitor decided to leave as they are. */
  left: string[];
  /** Suggestions from the visitor's own AI. They behave like every other mark. */
  extra: Mark[];
  open: string | null;
  past: Step[];
  future: Step[];
  /** The block that is being typed in. Letters typed one after another are undone together. */
  typing: string | null;
}

export type DeskAction =
  | { type: "type"; block: string; text: string }
  | { type: "recheck"; now: Date }
  | { type: "accept"; mark: string; choice: number; now: Date }
  /** Puts the visitor's own words in the place of a [blank]. */
  | { type: "fill"; mark: string; text: string; now: Date }
  | { type: "leave"; mark: string }
  | { type: "restore"; mark: string }
  | { type: "change"; edits: Edit[]; now: Date }
  | { type: "join"; block: string; now: Date }
  | { type: "nudge"; block: string; direction: -1 | 1; now: Date }
  | { type: "undo"; now: Date }
  | { type: "redo"; now: Date }
  | { type: "judge"; profile?: Partial<Profile>; advert?: string; now: Date }
  /** Adds suggestions from the AI. A line only keeps the newest one. */
  | { type: "suggest"; marks: Mark[]; open?: string }
  | { type: "nextPass" }
  | { type: "open"; mark: string | null };

const HISTORY = 100;

/** Blanks such as [number] are always marked, because nobody wants to send them out. */
const isAlwaysShown = (mark: Mark) => mark.rule === "blank";

export function openDesk(original: ReadDocument, now: Date, saved: Partial<Pick<Desk, "sheet" | "profile" | "advert" | "left" | "isSample">> = {}): Desk {
  const source = sourceOf(original);
  const sheet = saved.sheet ?? buildSheet(original);
  const { profile = {}, advert = "", left = [], isSample = false } = saved;
  const result = review(sheet, source, { profile, advert, now });
  const pass = pickMarks(result.marks, sheet, new Set(left)).map((mark) => mark.id);
  return { original, source, isSample, sheet, review: result, stale: false, profile, advert, pass, passes: 1, left, extra: [], open: null, past: [], future: [], typing: null };
}

const remember = (desk: Desk): Pick<Desk, "past" | "future" | "typing"> => ({
  past: [...desk.past, { sheet: desk.sheet, left: desk.left, pass: desk.pass }].slice(-HISTORY),
  future: [],
  typing: null,
});

const judge = (desk: Desk, now: Date): Desk => ({ ...desk, stale: false, review: review(desk.sheet, desk.source, { profile: desk.profile, advert: desk.advert, now }) });

const allMarks = (desk: Desk) => [...desk.extra, ...desk.review.marks];
export const findMark = (desk: Desk, id: string | null) => allMarks(desk).find((mark) => mark.id === id);

/** After a change, the notes for text that no longer exists are dropped. */
function dropLost(desk: Desk): Desk {
  const blocks = new Map(desk.sheet.blocks.map((block) => [block.id, block.text]));
  const extra = desk.extra.filter(({ onlyFor, anchors }) => (onlyFor ? blocks.get(onlyFor.block) === onlyFor.text : anchors.every(({ block }) => blocks.has(block))));
  const open = desk.open && [...extra, ...desk.review.marks].some((mark) => mark.id === desk.open) ? desk.open : null;
  return { ...desk, extra, open };
}

function change(desk: Desk, sheet: Sheet, now: Date): Desk {
  return dropLost(judge({ ...desk, ...remember(desk), sheet }, now));
}

function accept(desk: Desk, id: string, index: number, now: Date): Desk {
  // Someone may accept a note right after typing. Then the positions must be read again first.
  const current = desk.stale ? judge(desk, now) : desk;
  const mark = findMark(current, id);
  const choice = mark?.choices[index];
  if (!mark || !choice?.edits.length) return { ...current, open: null };
  const next = change({ ...current, extra: current.extra.filter((item) => item !== mark) }, applyEdits(current.sheet, choice.edits), now);
  const touched = choice.edits.flatMap((edit) => ("block" in edit && typeof edit.block === "string" ? [edit.block] : []));
  if (mark.stays && findMark(next, id)) return { ...next, open: id };
  return { ...next, open: blankIn(next, touched), pass: next.pass.filter((item) => item !== id) };
}

/** A new line with a [blank] needs one more thing from the visitor, so that note opens at once. */
function blankIn(desk: Desk, blocks: string[]): string | null {
  return desk.review.marks.find((mark) => isAlwaysShown(mark) && blocks.includes(mark.anchors[0]?.block))?.id ?? null;
}

function fill(desk: Desk, id: string, text: string, now: Date): Desk {
  const current = desk.stale ? judge(desk, now) : desk;
  const place = findMark(current, id)?.anchors[0];
  if (!place) return { ...current, open: null };
  const next = change(current, applyEdits(current.sheet, [{ type: "replace", ...place, text: text.trim() }]), now);
  return { ...next, open: blankIn(next, [place.block]) };
}

/** The answer of an AI can take a while. `dropLost` removes what no longer fits because the line has changed since. */
function suggest(desk: Desk, marks: Mark[], open: string | null): Desk {
  const lines = new Set(marks.map((mark) => mark.onlyFor?.block));
  const ids = marks.map((mark) => mark.id);
  const extra = [...desk.extra.filter((mark) => !lines.has(mark.onlyFor?.block)), ...marks];
  return dropLost({ ...desk, extra, pass: [...new Set([...desk.pass, ...ids])], left: desk.left.filter((id) => !ids.includes(id)), open });
}

function travelInTime(desk: Desk, from: "past" | "future", now: Date): Desk {
  const step = desk[from].at(-1);
  if (!step) return desk;
  const other = from === "past" ? "future" : "past";
  const here: Step = { sheet: desk.sheet, left: desk.left, pass: desk.pass };
  return dropLost(judge({ ...desk, ...step, [from]: desk[from].slice(0, -1), [other]: [...desk[other], here], typing: null, open: null }, now));
}

export function deskReducer(desk: Desk, action: DeskAction): Desk {
  switch (action.type) {
    case "type": {
      const before = desk.sheet.blocks.find((block) => block.id === action.block)?.text;
      if (before === undefined || before === action.text) return desk;
      const history = desk.typing === action.block ? {} : remember(desk);
      const marks = shiftMarks(desk.review.marks, action.block, before, action.text);
      const next = { ...desk, ...history, typing: action.block, stale: true, sheet: setText(desk.sheet, action.block, action.text), review: { ...desk.review, marks }, extra: shiftMarks(desk.extra, action.block, before, action.text) };
      return next.open && !findMark(next, next.open) ? { ...next, open: null } : next;
    }
    case "recheck":
      return desk.stale ? dropLost(judge({ ...desk, typing: null }, action.now)) : desk;
    case "accept":
      return accept(desk, action.mark, action.choice, action.now);
    case "fill":
      return fill(desk, action.mark, action.text, action.now);
    case "leave":
      return { ...desk, ...remember(desk), left: [...desk.left.filter((id) => id !== action.mark), action.mark], open: null };
    case "restore":
      return { ...desk, ...remember(desk), left: desk.left.filter((id) => id !== action.mark), pass: desk.pass.includes(action.mark) ? desk.pass : [...desk.pass, action.mark], open: action.mark };
    case "change":
      return change(desk, applyEdits(desk.sheet, action.edits), action.now);
    case "join":
      return change(desk, mergeUp(desk.sheet, action.block), action.now);
    case "nudge": {
      const sheet = nudge(desk.sheet, action.block, action.direction);
      return sheet === desk.sheet ? desk : change(desk, sheet, action.now);
    }
    case "undo":
      return travelInTime(desk, "past", action.now);
    case "redo":
      return travelInTime(desk, "future", action.now);
    case "judge": {
      const next = judge({ ...desk, profile: { ...desk.profile, ...action.profile }, advert: action.advert ?? desk.advert, open: null }, action.now);
      // Advice for another kind of person is other advice, so the notes are chosen again.
      return { ...next, pass: pickMarks(next.review.marks, next.sheet, new Set(next.left)).map((mark) => mark.id) };
    }
    case "suggest":
      return suggest(desk, action.marks, action.open ?? null);
    case "nextPass": {
      const picked = pickMarks(desk.review.marks, desk.sheet, new Set(desk.left)).map((mark) => mark.id);
      return { ...desk, pass: picked, passes: desk.passes + 1, open: null };
    }
    case "open":
      return desk.open === action.mark ? desk : { ...desk, open: action.mark };
  }
}

export interface MarksOnPage {
  /** Notes to show now, in reading order. */
  marks: Mark[];
  /** Notes that were left as they are. They stay as faint dots and can come back. */
  left: Mark[];
  /** Notes that wait for the next pass. */
  later: number;
}

export function marksOnPage(desk: Desk): MarksOnPage {
  const pass = new Set(desk.pass);
  const left = new Set(desk.left);
  const all = allMarks(desk);
  // Two editors must not write on the same line. While a suggestion of the AI is open, the notes of the rules wait.
  const taken = new Set(desk.extra.filter((mark) => !left.has(mark.id)).map((mark) => mark.onlyFor?.block));
  const isHidden = (mark: Mark) => !mark.onlyFor && !isAlwaysShown(mark) && mark.anchors.length > 0 && mark.anchors.every(({ block }) => taken.has(block));
  const isHere = (mark: Mark) => pass.has(mark.id) || isAlwaysShown(mark);
  return {
    marks: inReadingOrder(all.filter((mark) => !left.has(mark.id) && isHere(mark) && !isHidden(mark)), desk.sheet),
    left: all.filter((mark) => left.has(mark.id) && mark.anchors.length > 0),
    later: all.filter((mark) => mark.tone !== "good" && !left.has(mark.id) && !isHere(mark)).length,
  };
}
