import type { Random } from "./random";
import { press, type Point, type Stroke } from "./stroke";

/** One line of marked text on the page. All positions are in pixels from the corner of the sheet. */
export interface TextRun {
  left: number;
  right: number;
  baseline: number;
  /** Height of a small letter such as x. */
  xHeight: number;
  /** Height of a capital letter. */
  capHeight: number;
  /** Depth of letters such as g and p. */
  descent: number;
}

export type ShapeName = "strike" | "underline" | "double" | "wave" | "circle" | "caret" | "bracket" | "tick" | "stet";

/** The marks are drawn for text of this size and grow with larger text. */
const BASE_X_HEIGHT = 7.6;
const scaleOf = (run: TextRun) => Math.max(0.85, run.xHeight / BASE_X_HEIGHT);

/** A straight pull of the hand: it rises a little to the right and bends once, because the arm turns around the elbow. */
function pull(from: Point, to: Point, bow: number, lean: number): Point[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const points: Point[] = [];
  for (let step = 0; step <= 40; step++) {
    const t = step / 40;
    const bend = Math.sin(Math.PI * t) * bow + Math.sin(Math.PI * 2 * t) * bow * lean;
    points.push({ x: from.x + dx * t + (dy / length) * bend, y: from.y + dy * t - (dx / length) * bend });
  }
  return points;
}

const width = (run: TextRun) => run.right - run.left;

function underlines(runs: TextRun[], random: Random, weight: number, lift = 0): Stroke[] {
  return runs.map((run) => {
    const k = scaleOf(run);
    const y = run.baseline + 4.2 * k + lift;
    const rise = Math.min(2.6, width(run) * 0.009) * random.between(0.4, 1);
    const from = { x: run.left - random.between(1, 3.5) * k, y: y + rise * 0.5 };
    const to = { x: run.right + random.between(4, 8) * k, y: y - rise * 0.5 };
    return press(pull(from, to, Math.min(2.4, width(run) * 0.007) * random.between(0.5, 1), random.between(-0.35, 0.35)), random, { width: weight * k, end: 0.3, release: 30 * k });
  });
}

/** Two quick lines, the second one shorter and closer to the end. */
function double(runs: TextRun[], random: Random): Stroke[] {
  return runs.flatMap((run) => {
    const k = scaleOf(run);
    const inset = Math.min(10 * k, width(run) * 0.08);
    const second = { ...run, left: run.left + inset, right: run.right - inset * random.between(0.1, 0.8) };
    return [...underlines([run], random, 2.2), ...underlines([second], random, 1.9, 3.8 * k)];
  });
}

/** The loop at the end of a cut, the sign for "delete" that printers have used for centuries. */
function deleteLoop(end: Point, k: number, random: Random): Point[] {
  const size = 6.4 * k * random.between(0.92, 1.12);
  const drift = 8.5 * k;
  const points: Point[] = [];
  for (let step = 1; step <= 44; step++) {
    const turn = (step / 44) * Math.PI * 2.32;
    const share = turn / (Math.PI * 2);
    points.push({
      x: end.x + Math.sin(turn) * size * 0.84 + drift * share,
      y: end.y - (1 - Math.cos(turn)) * size * 1.18 - share * 1.2 * k,
    });
  }
  return points;
}

function strike(runs: TextRun[], random: Random, loop: boolean): Stroke[] {
  // A long paragraph is cancelled with one Z, the way you cross out an empty form.
  if (runs.length > 3) return zigzag(runs, random);
  return runs.map((run, index) => {
    const k = scaleOf(run);
    const isLast = index === runs.length - 1;
    const y = run.baseline - run.xHeight * 0.52;
    const rise = Math.min(3.4 * k, width(run) * 0.016) * random.between(0.55, 1);
    const from = { x: run.left - random.between(4, 7) * k, y: y + rise * 0.5 };
    const to = { x: run.right + random.between(3, 6) * k, y: y - rise * 0.5 };
    const line = pull(from, to, Math.min(2, width(run) * 0.006) * random.between(0.4, 1), random.between(-0.4, 0.4));
    const hasLoop = loop && isLast;
    return press(hasLoop ? [...line, ...deleteLoop(to, k, random)] : line, random, { width: 2.5 * k, end: 0.32, release: (hasLoop ? 16 : 30) * k });
  });
}

function zigzag(runs: TextRun[], random: Random): Stroke[] {
  const left = Math.min(...runs.map((run) => run.left));
  const right = Math.max(...runs.map((run) => run.right));
  const first = runs[0];
  const last = runs[runs.length - 1];
  const top = first.baseline - first.xHeight * 0.5;
  const bottom = last.baseline - last.xHeight * 0.5;
  const end = Math.max(last.right, left + (right - left) * 0.4);
  const points = [
    ...pull({ x: left - 6, y: top + 2 }, { x: right + 5, y: top - 2 }, 1.6, 0.2),
    ...pull({ x: right + 5, y: top - 2 }, { x: left - 5, y: bottom + 1 }, 7, 0.1).slice(1),
    ...pull({ x: left - 5, y: bottom + 1 }, { x: end + 6, y: bottom - 2 }, 1.6, -0.2).slice(1),
  ];
  return [press(points, random, { width: 2.5 * scaleOf(first), end: 0.3, release: 30 })];
}

function wave(runs: TextRun[], random: Random): Stroke[] {
  return runs.map((run) => {
    const k = scaleOf(run);
    const from = run.left - 1.5 * k;
    const to = run.right + random.between(1, 4) * k;
    const count = Math.max(1.5, (to - from) / (random.between(14, 16) * k));
    const y = run.baseline + 6 * k;
    const points: Point[] = [];
    const steps = Math.ceil(count * 16);
    const drift = random.between(-0.8, 0.8);
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      // The waves get longer and flatter as the hand speeds up, and no two are quite the same.
      const phase = (Math.pow(t, 0.92) + 0.012 * Math.sin(t * 9 + drift * 3)) * count * Math.PI * 2;
      const height = 2.9 * k * (1.14 - 0.36 * t) * (0.88 + 0.14 * Math.sin(phase * 0.23 + drift * 5));
      points.push({ x: from + (to - from) * t, y: y - Math.sin(phase) * height + drift * t });
    }
    return press(points, random, { width: 2.2 * k, start: 0.7, end: 0.34, release: 22 * k });
  });
}

/** Goes round once and a bit, starting at the top left and ending just outside the beginning, like every circle drawn in a hurry. */
function ring(run: TextRun, random: Random): Stroke {
  const k = scaleOf(run);
  const top = run.baseline - run.capHeight - 5 * k;
  const bottom = run.baseline + run.descent + 2.4 * k;
  const cx = (run.left + run.right) / 2;
  const cy = (top + bottom) / 2;
  const rx = width(run) / 2 + random.between(6, 8) * k;
  const ry = (bottom - top) / 2 + 0.6 * k;
  // Short words get an oval. Long ones need flatter sides, or the circle would cut their first and last letters.
  const power = 2 / Math.min(3.6, 2.05 + Math.max(0, rx / ry - 1.4) * 0.26);
  const from = -Math.PI * random.between(0.6, 0.68);
  const total = Math.PI * 2 + random.between(0.42, 0.62);
  const tilt = random.between(-0.022, 0.006) * Math.min(1, 110 / rx);
  const points: Point[] = [];
  const steps = 110;
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    // Right-handed people draw circles against the clock.
    const angle = from - total * t;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const grow = 1 + 0.035 * t;
    const x = Math.sign(cos) * Math.pow(Math.abs(cos), power) * rx * (1 + 0.012 * t);
    const y = Math.sign(sin) * Math.pow(Math.abs(sin), power) * ry * (grow + 0.12 * Math.pow(Math.max(0, t - 0.82) / 0.18, 2));
    points.push({ x: cx + x - y * tilt, y: cy + y + x * tilt });
  }
  return press(points, random, { width: 2.15 * k, start: 0.55, end: 0.3, release: 42 * k, sway: 0.13 });
}

function circles(runs: TextRun[], random: Random): Stroke[] {
  return runs.map((run) => ring(run, random));
}

/** A little roof under the line, with its point where the new words belong. */
function caret([run]: TextRun[], random: Random): Stroke[] {
  const k = scaleOf(run);
  const x = run.right;
  const peak = { x: x + 0.5 * k, y: run.baseline - 1.5 * k };
  const left = { x: x - random.between(6, 7.5) * k, y: run.baseline + random.between(9, 10.5) * k };
  const right = { x: x + random.between(6.5, 8.5) * k, y: run.baseline + random.between(9.5, 11.5) * k };
  return [press([...pull(left, peak, -0.9 * k, 0.2), ...pull(peak, right, 0.8 * k, -0.2).slice(1)], random, { width: 2.4 * k, start: 0.55, end: 0.5, release: 9 * k })];
}

function bracket(runs: TextRun[], random: Random): Stroke[] {
  const first = runs[0];
  const last = runs[runs.length - 1];
  const k = scaleOf(first);
  const x = Math.min(...runs.map((run) => run.left)) - 9 * k;
  const top = first.baseline - first.capHeight - 4 * k;
  const bottom = last.baseline + last.descent + 2 * k;
  const height = bottom - top;
  const bow = Math.min(4 * k, 1.4 * k + height * 0.02);
  const hook = random.between(6.5, 8.5) * k;
  const points: Point[] = [];
  for (let step = 0; step <= 8; step++) {
    const t = step / 8;
    points.push({ x: x + hook * (1 - t), y: top + (1 - Math.cos((t * Math.PI) / 2)) * 1.6 * k });
  }
  for (let step = 1; step <= 40; step++) {
    const t = step / 40;
    points.push({ x: x - Math.sin(Math.PI * t) * bow, y: top + 1.6 * k + (height - 3.2 * k) * t });
  }
  for (let step = 1; step <= 8; step++) {
    const t = step / 8;
    points.push({ x: x + (hook + 1.5 * k) * t, y: bottom - 1.6 * k + Math.sin((t * Math.PI) / 2) * 1.6 * k });
  }
  return [press(points, random, { width: 2.3 * k, end: 0.4, release: 12 * k })];
}

/** A short push down and a long flick up. */
function tick(runs: TextRun[], random: Random): Stroke[] {
  const run = runs[runs.length - 1];
  const k = scaleOf(run);
  const x = run.right + 13 * k;
  const y = run.baseline + 2 * k;
  const start = { x: x - 6.5 * k, y: y - 8.5 * k };
  const low = { x: x, y };
  const end = { x: x + random.between(15, 18) * k, y: y - random.between(23, 27) * k };
  return [press([...pull(start, low, 0.5, 0), ...pull(low, end, 1.9 * k, 0.15).slice(1)], random, { width: 3 * k, start: 0.7, end: 0.22, release: 20 * k })];
}

/** "Stet": dots under the words mean let it stand. */
function stet(runs: TextRun[], random: Random): Stroke[] {
  return runs.slice(0, 3).flatMap((run) => {
    const k = scaleOf(run);
    const count = Math.min(5, Math.max(3, Math.round(width(run) / (34 * k))));
    const gap = Math.min(13 * k, width(run) / count);
    const start = (run.left + run.right) / 2 - (gap * (count - 1)) / 2;
    return Array.from({ length: runs.length > 1 ? 3 : count }, (_, index) => {
      const x = start + index * gap;
      const y = run.baseline + 7 * k + random.between(-0.7, 0.7);
      return press([{ x, y }, { x: x + 1.1 * k, y: y + 0.5 }], random, { width: 3 * k, start: 1, end: 0.9 });
    });
  });
}

/** Strokes for one mark. `loop` ends a cut with the delete sign, for words that go without a replacement. */
export function drawShape(shape: ShapeName, runs: TextRun[], random: Random, loop = false): Stroke[] {
  if (!runs.length) return [];
  switch (shape) {
    case "strike":
      return strike(runs, random, loop);
    case "underline":
      return underlines(runs, random, 2.3);
    case "double":
      return double(runs, random);
    case "wave":
      return wave(runs, random);
    case "circle":
      return circles(runs, random);
    case "caret":
      return caret(runs, random);
    case "bracket":
      return bracket(runs, random);
    case "tick":
      return tick(runs, random);
    case "stet":
      return stet(runs, random);
  }
}

/** The thin line that ties a note in the margin to its line of text. */
export function drawLeader(from: Point, to: Point, random: Random): Stroke {
  const middle = (from.x + to.x) / 2;
  const points: Point[] = [];
  for (let step = 0; step <= 30; step++) {
    const t = step / 30;
    const rest = 1 - t;
    points.push({
      x: rest ** 3 * from.x + 3 * rest * rest * t * middle + 3 * rest * t * t * middle + t ** 3 * to.x,
      y: rest ** 3 * from.y + 3 * rest * rest * t * from.y + 3 * rest * t * t * to.y + t ** 3 * to.y,
    });
  }
  return press(points, random, { width: 1.5, start: 0.6, end: 0.5, release: 8 });
}
