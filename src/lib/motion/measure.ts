import type { TextRun } from "../marks/shapes";

/** Finds out where words really are on the screen, line by line. */

interface Metrics {
  /** Share of the line box above the baseline. */
  ascent: number;
  xHeight: number;
  capHeight: number;
  descent: number;
}

const known = new Map<string, Metrics>();
let context: CanvasRenderingContext2D | null = null;

function metricsOf(element: Element): Metrics {
  const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(element);
  const font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
  const found = known.get(font);
  if (found) return found;
  context ??= document.createElement("canvas").getContext("2d");
  const size = parseFloat(fontSize);
  if (!context) return { ascent: 0.75, xHeight: size * 0.45, capHeight: size * 0.65, descent: size * 0.25 };
  context.font = font;
  const small = context.measureText("x");
  const metrics = {
    ascent: small.fontBoundingBoxAscent / (small.fontBoundingBoxAscent + small.fontBoundingBoxDescent),
    xHeight: small.actualBoundingBoxAscent,
    capHeight: context.measureText("H").actualBoundingBoxAscent,
    descent: context.measureText("p").actualBoundingBoxDescent,
  };
  known.set(font, metrics);
  return metrics;
}

/** Sizes measured before the web fonts arrived are wrong. */
export const forgetFonts = () => known.clear();

export function textNode(element: Element): Text | null {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  return walker.nextNode() as Text | null;
}

export function rangeOf(element: Element, from: number, to: number): Range | null {
  const node = textNode(element);
  if (!node) return null;
  const range = document.createRange();
  range.setStart(node, Math.min(from, node.length));
  range.setEnd(node, Math.min(Math.max(from, to), node.length));
  return range;
}

/** The lines a piece of text covers. A position without letters gives one run without width, for the caret. */
export function runsOf(element: Element, from: number, to: number, origin: DOMRect): TextRun[] {
  const isPoint = to <= from;
  const range = isPoint ? (rangeOf(element, Math.max(0, from - 1), from) ?? null) : rangeOf(element, from, to);
  if (!range) return [];
  const atStart = isPoint && from === 0;
  if (atStart) range.setEnd(range.endContainer, Math.min(1, range.endContainer.textContent?.length ?? 0));
  const { ascent, xHeight, capHeight, descent } = metricsOf(element);
  const runs: TextRun[] = [];
  for (const rect of range.getClientRects()) {
    if (rect.width < 0.5) continue;
    const baseline = rect.top + rect.height * ascent - origin.top;
    const last = runs.at(-1);
    if (last && Math.abs(last.baseline - baseline) < xHeight * 0.6) {
      last.left = Math.min(last.left, rect.left - origin.left);
      last.right = Math.max(last.right, rect.right - origin.left);
    } else runs.push({ left: rect.left - origin.left, right: rect.right - origin.left, baseline, xHeight, capHeight, descent });
  }
  if (!isPoint) return runs;
  const run = atStart ? runs[0] : runs.at(-1);
  return run ? [{ ...run, ...(atStart ? { right: run.left } : { left: run.right }) }] : [];
}
