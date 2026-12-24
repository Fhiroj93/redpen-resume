import { placeNotes } from "../marks/layout";
import { seeded } from "../marks/random";
import { drawLeader, type TextRun } from "../marks/shapes";
import { outline } from "../marks/stroke";

/** Puts the handwritten parts of a page where they belong: words between the lines, notes in the margin. */

export interface Placed {
  id: string;
  /** The lines of marked words. */
  runs: TextRun[];
  note: HTMLElement | null;
}

/** Words between the lines. */
export interface Above {
  element: HTMLElement;
  run: TextRun;
  /** They stand over a caret, not over struck words. */
  isPoint: boolean;
}

/** Words between the lines stand above the marked words, and move left when they would run off the page. */
export function placeInserts(items: Above[], width: number) {
  const taken: { right: number; baseline: number }[] = [];
  for (const { element, run, isPoint } of [...items].sort((a, b) => a.run.baseline - b.run.baseline || a.run.left - b.run.left)) {
    const size = element.offsetWidth;
    const start = isPoint ? run.left - size * 0.32 : run.left + 1;
    const neighbour = taken.findLast((item) => Math.abs(item.baseline - run.baseline) < 4);
    const left = Math.max(0, Math.min(neighbour && neighbour.right > start - 12 ? neighbour.right + 12 : start, Number(element.dataset.limit ?? width) - size));
    element.style.left = `${Math.round(left)}px`;
    element.style.top = `${Math.round(run.baseline - run.xHeight * 1.82 - element.offsetHeight * 0.76)}px`;
    taken.push({ right: left + size, baseline: run.baseline });
  }
}

export interface MarginLayout {
  /** How tall the page must be so that no note hangs over its end. */
  height: number;
  /** Short lines from the margin rule to notes that had to move away from their words. */
  leaders: { id: string; d: string }[];
}

/**
 * On wide screens the notes float in the margin and are placed here.
 * On phones they stand under their line, and the stylesheet does the work.
 */
export function placeInMargin(items: Placed[], open: string | null, layer: DOMRect): MarginLayout | null {
  const list = items.flatMap((item) => (item.note ? [{ ...item, note: item.note }] : []));
  if (!list.length) return null;
  if (getComputedStyle(list[0].note).position !== "absolute") {
    // The window may have been wide a moment ago.
    for (const { note } of list) note.style.transform = "";
    return null;
  }
  const boxes = list.map(({ note, runs: [first] }) => {
    const parent = note.offsetParent?.getBoundingClientRect() ?? layer;
    return { wanted: first ? first.baseline - first.xHeight * 0.5 - 17 : 0, height: note.offsetHeight, left: parent.left - layer.left + note.offsetLeft, shift: layer.top - parent.top };
  });
  const order = list.map((_, index) => index).sort((a, b) => boxes[a].wanted - boxes[b].wanted);
  const tops = placeNotes(order.map((index) => boxes[index]), order.findIndex((index) => list[index].id === open));
  const leaders: MarginLayout["leaders"] = [];
  let height = 0;
  order.forEach((index, place) => {
    const { note, id, runs } = list[index];
    const box = boxes[index];
    note.style.transform = `translateY(${Math.round(tops[place] + box.shift)}px)`;
    height = Math.max(height, tops[place] + box.height);
    if (runs[0] && id !== open && Math.abs(tops[place] - box.wanted) > 13) {
      const from = { x: box.left - 19, y: box.wanted + 17 };
      const to = { x: box.left - 5, y: tops[place] + 17 };
      leaders.push({ id, d: outline(drawLeader(from, to, seeded(id))) });
    }
  });
  return { height: Math.ceil(height), leaders };
}
