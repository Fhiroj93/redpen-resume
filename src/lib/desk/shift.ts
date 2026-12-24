import type { Anchor, Mark } from "../review/types";

/** Keeps marks on their words while someone is typing, until the rules have looked at the page again. */

/** The part that differs between two versions of a line: everything before `from` and after the ends is the same. */
export function changedPart(before: string, after: string): { from: number; oldEnd: number; newEnd: number } {
  const shortest = Math.min(before.length, after.length);
  let from = 0;
  while (from < shortest && before[from] === after[from]) from++;
  let same = 0;
  while (same < shortest - from && before[before.length - 1 - same] === after[after.length - 1 - same]) same++;
  return { from, oldEnd: before.length - same, newEnd: after.length - same };
}

function shiftAnchor(anchor: Anchor, before: string, after: string): Anchor | null {
  const { from, oldEnd } = changedPart(before, after);
  const grown = after.length - before.length;
  if (anchor.to <= from) return anchor;
  if (anchor.from >= oldEnd) return { ...anchor, from: anchor.from + grown, to: anchor.to + grown };
  const next = { ...anchor, from: Math.min(anchor.from, from), to: Math.max(anchor.to, oldEnd) + grown };
  if (anchor.from > from) next.from = from;
  // The marked words are gone, so the mark goes too.
  return next.to > next.from ? next : null;
}

export function shiftMarks(marks: Mark[], block: string, before: string, after: string): Mark[] {
  if (before === after) return marks;
  return marks.flatMap((mark) => {
    if (!mark.anchors.some((anchor) => anchor.block === block)) return [mark];
    const anchors = mark.anchors.flatMap((anchor) => (anchor.block === block ? (shiftAnchor(anchor, before, after) ?? []) : [anchor]));
    return anchors.length ? [{ ...mark, anchors }] : [];
  });
}
