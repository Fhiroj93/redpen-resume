import type { Random } from "./random";
import { press, type Point, type Stroke } from "./stroke";

/**
 * The strokes of the headline: two cuts, the word "Fix" and a full stop.
 * Each entry of FIX is the middle line of one stroke, with the height of the capital letter as 1 and the baseline at 0.
 * `press` turns them into pencil lines.
 */
type Curve = [from: number[], one: number[], two: number[], to: number[]];

const FIX: { curves: Curve[]; end?: number }[] = [
  // F: down, then the two arms.
  { curves: [[[0.2, -1.0], [0.17, -0.7], [0.1, -0.32], [0.05, 0.05]]], end: 0.72 },
  { curves: [[[0.03, -0.93], [0.24, -1.02], [0.5, -1.03], [0.75, -1.09]]], end: 0.42 },
  { curves: [[[0.13, -0.49], [0.26, -0.55], [0.41, -0.56], [0.57, -0.6]]], end: 0.5 },
  // i: down with a small turn at the foot, then the dot.
  { curves: [[[0.87, -0.63], [0.85, -0.44], [0.79, -0.18], [0.8, -0.04]], [[0.8, -0.04], [0.81, 0.04], [0.87, 0.03], [0.92, -0.03]]], end: 0.5 },
  { curves: [[[0.93, -0.92], [0.94, -0.925], [0.955, -0.91], [0.96, -0.9]]], end: 0.95 },
  // x: two fast pulls.
  { curves: [[[1.13, -0.64], [1.24, -0.6], [1.36, -0.1], [1.63, 0.04]]], end: 0.45 },
  { curves: [[[1.66, -0.68], [1.48, -0.5], [1.24, -0.16], [1.03, 0.09]]], end: 0.3 },
];

/** Width of the word when the capital letter is 1 high. */
export const FIX_WIDTH = 1.72;

function sample([a, b, c, d]: Curve): Point[] {
  return Array.from({ length: 25 }, (_, step) => {
    const t = step / 24;
    const r = 1 - t;
    const at = (axis: number) => r ** 3 * a[axis] + 3 * r * r * t * b[axis] + 3 * r * t * t * c[axis] + t ** 3 * d[axis];
    return { x: at(0), y: at(1) };
  });
}

export function drawFix(origin: Point, height: number, random: Random): Stroke[] {
  return FIX.map(({ curves, end }) => {
    const points = curves.flatMap((curve, index) => sample(curve).slice(index ? 1 : 0));
    const place = ({ x, y }: Point) => ({ x: origin.x + x * height, y: origin.y + y * height });
    return press(points.map(place), random, { width: height * 0.118, start: 0.72, end, release: height * 0.3, sway: 0.07 });
  });
}

/** One long pull through a line of very large type. */
export function drawCut(from: Point, to: Point, width: number, random: Random): Stroke {
  const bow = random.between(0.6, 1) * width * 0.34;
  const points = Array.from({ length: 41 }, (_, step) => {
    const t = step / 40;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * bow - Math.sin(Math.PI * 2 * t) * bow * 0.3 };
  });
  return press(points, random, { width, start: 0.7, end: 0.24, release: width * 7, sway: 0.08 });
}

/** The red full stop: pressed hard and turned once, so its edge is not quite round. */
export function drawStop(center: Point, radius: number, random: Random): Stroke {
  const points: Point[] = [];
  const phase = random.between(0, Math.PI * 2);
  for (let step = 0; step <= 60; step++) {
    const t = step / 60;
    const turn = phase + t * Math.PI * 4.4;
    const reach = radius * 0.52 * Math.min(1, 0.12 + t * 1.25);
    points.push({ x: center.x + Math.cos(turn) * reach, y: center.y + Math.sin(turn) * reach * 0.96 });
  }
  return press(points, random, { width: radius * 0.98, start: 0.9, end: 0.9, release: radius * 0.3, sway: 0.05 });
}
