import type { Random } from "./random";

export interface Point {
  x: number;
  y: number;
}

/** One sample on the middle line of a stroke: where the tip is and how wide the line is there. */
export interface Nib extends Point {
  w: number;
  /** Distance from the start of the stroke. */
  at: number;
}

/** One movement of the pencil without lifting it. */
export interface Stroke {
  nibs: Nib[];
  length: number;
  /** A flick leaves the paper while the hand is still moving. Everything else comes to rest. */
  flick: boolean;
}

export interface Pressure {
  width: number;
  /** How much of the width is left where the pencil lands and where it leaves. */
  start?: number;
  end?: number;
  /** Over how many pixels the line gets thin before it ends. */
  release?: number;
  /** Slow, small changes of weight along the line. */
  sway?: number;
}

const STEP = 2.4;

/** Distances between samples are kept even, so the speed and the weight of the line do not depend on the formula of the curve. */
function resample(points: Point[]): { points: Point[]; length: number } {
  const lengths = [0];
  for (let index = 1; index < points.length; index++) lengths.push(lengths[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  const length = lengths[lengths.length - 1];
  const count = Math.max(2, Math.ceil(length / STEP));
  const result: Point[] = [];
  let index = 1;
  for (let step = 0; step <= count; step++) {
    const target = (length * step) / count;
    while (index < points.length - 1 && lengths[index] < target) index++;
    const span = lengths[index] - lengths[index - 1] || 1;
    const share = Math.min(1, Math.max(0, (target - lengths[index - 1]) / span));
    const [a, b] = [points[index - 1], points[index]];
    result.push({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  }
  return { points: result, length };
}

/**
 * Gives a line the weight of a hand. The pencil lands, presses in, keeps an even weight with one or two slow changes,
 * and gets lighter as it leaves. There is no noise in the position: a sure hand does not shake.
 */
export function press(path: Point[], random: Random, { width, start = 0.62, end = 0.34, release = 24, sway = 0.09 }: Pressure): Stroke {
  const { points, length } = resample(path);
  const phase = random.between(0, Math.PI * 2);
  const waves = Math.max(0.6, length / random.between(150, 230));
  const landing = Math.min(width * 3.6, length * 0.2);
  const leaving = Math.min(release, length * 0.42);
  const nibs = points.map((point, index) => {
    const at = (length * index) / (points.length - 1);
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    // The lead is worn on one side, so strokes along one diagonal are a little wider.
    const angle = Math.atan2(after.y - before.y, after.x - before.x);
    const side = 1 + 0.1 * Math.cos(2 * (angle - 0.7));
    const pressIn = at < landing ? start + (1.06 - start) * Math.sin(((at / landing) * Math.PI) / 2) : 1 + 0.06 * Math.exp(-(at - landing) / (width * 5.6));
    const left = length - at;
    const pressOut = left < leaving ? end + (1 - end) * Math.sin(((left / leaving) * Math.PI) / 2) : 1;
    const slow = 1 + sway * Math.sin(phase + (at / Math.max(1, length)) * waves * Math.PI * 2);
    return { ...point, at, w: width * side * pressIn * pressOut * slow };
  });
  return { nibs, length, flick: end < 0.5 };
}

const round = (value: number) => Math.round(value * 10) / 10;

/** A full circle, drawn in the same direction as the outline so that overlaps never cut a hole. */
function dot({ x, y, w }: Pick<Nib, "x" | "y" | "w">): string {
  const r = Math.max(0.3, w / 2);
  return `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(2 * r)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-2 * r)} 0`;
}

/** The outline of a stroke up to a given length, as the d attribute of an SVG path. */
export function outline(stroke: Stroke, drawn = stroke.length): string {
  const nibs = drawn >= stroke.length ? stroke.nibs : stroke.nibs.filter((nib) => nib.at < drawn);
  if (drawn < stroke.length) nibs.push(tipAt(stroke, drawn));
  if (nibs.length < 2) return dot(nibs[0] ?? stroke.nibs[0]);
  const lower: string[] = [];
  const upper: string[] = [];
  const corners: string[] = [];
  let last = 0;
  nibs.forEach((nib, index) => {
    const before = nibs[Math.max(0, index - 1)];
    const after = nibs[Math.min(nibs.length - 1, index + 1)];
    const angle = Math.atan2(after.y - before.y, after.x - before.x);
    const dx = (-Math.sin(angle) * nib.w) / 2;
    const dy = (Math.cos(angle) * nib.w) / 2;
    lower.push(`${round(nib.x + dx)} ${round(nib.y + dy)}`);
    upper.push(`${round(nib.x - dx)} ${round(nib.y - dy)}`);
    // Round off sharp turns such as the point of a caret.
    if (index > 0 && Math.abs(Math.atan2(Math.sin(angle - last), Math.cos(angle - last))) > 0.5) corners.push(dot(nib));
    last = angle;
  });
  return `M${lower.join("L")}L${upper.reverse().join("L")}Z${dot(nibs[0])}${dot(nibs[nibs.length - 1])}${corners.join("")}`;
}

/** The last part of a stroke, used when a mark is wiped away from its beginning. */
export function without(stroke: Stroke, removed: number): Stroke {
  const nibs = stroke.nibs.filter((nib) => nib.at >= removed).map((nib) => ({ ...nib, at: nib.at - removed }));
  return { ...stroke, nibs: nibs.length ? nibs : stroke.nibs.slice(-1), length: Math.max(0.1, stroke.length - removed) };
}

/** Where the tip is after a given length. */
export function tipAt(stroke: Stroke, length: number): Nib {
  const { nibs } = stroke;
  if (length >= stroke.length) return nibs[nibs.length - 1];
  const index = Math.max(1, Math.min(nibs.length - 1, Math.ceil((length / stroke.length) * (nibs.length - 1))));
  const [a, b] = [nibs[index - 1], nibs[index]];
  const share = Math.min(1, Math.max(0, (length - a.at) / (b.at - a.at || 1)));
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, w: a.w + (b.w - a.w) * share, at: length };
}
