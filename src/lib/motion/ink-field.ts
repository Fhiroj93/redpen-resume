import { seeded } from "../marks/random";

/**
 * Works out how ink spreads through paper. The paper is a grid. Between the fibres ink runs fast, across them it is slow.
 * Starting at one wet spot, we compute when the ink arrives in every cell. Showing all cells below a certain time
 * then gives the stain at that moment, so scrolling can move time forwards and backwards.
 */

export interface InkField {
  columns: number;
  rows: number;
  /** Arrival time of each cell, where 1 means that the lowest row is completely wet. */
  times: Float32Array;
  /** Time the ink needs for one cell near the source, on average. */
  pace: number;
}

/** Smooth random values on a coarse grid, stretched in the direction of the fibres. */
function smoothNoise(name: string, columns: number, rows: number, cellX: number, cellY: number): Float32Array {
  const random = seeded(name);
  const across = Math.ceil(columns / cellX) + 2;
  const down = Math.ceil(rows / cellY) + 2;
  const grid = Float32Array.from({ length: across * down }, () => random.next());
  const ease = (t: number) => t * t * (3 - 2 * t);
  const result = new Float32Array(columns * rows);
  for (let y = 0; y < rows; y++) {
    const gy = y / cellY;
    const y0 = Math.floor(gy);
    const fy = ease(gy - y0);
    for (let x = 0; x < columns; x++) {
      const gx = x / cellX;
      const x0 = Math.floor(gx);
      const fx = ease(gx - x0);
      const at = y0 * across + x0;
      result[y * columns + x] = (grid[at] * (1 - fx) + grid[at + 1] * fx) * (1 - fy) + (grid[at + across] * (1 - fx) + grid[at + across + 1] * fx) * fy;
    }
  }
  return result;
}

/** A queue that always gives back the cell with the smallest time. */
class Front {
  private readonly cells: number[] = [];
  constructor(private readonly times: Float32Array) {}

  get size() {
    return this.cells.length;
  }

  push(cell: number) {
    const { cells, times } = this;
    let at = cells.push(cell) - 1;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (times[cells[parent]] <= times[cell]) break;
      cells[at] = cells[parent];
      at = parent;
    }
    cells[at] = cell;
  }

  pop(): number {
    const { cells, times } = this;
    const first = cells[0];
    const last = cells.pop() as number;
    if (cells.length) {
      let at = 0;
      for (;;) {
        let child = at * 2 + 1;
        if (child >= cells.length) break;
        if (child + 1 < cells.length && times[cells[child + 1]] < times[cells[child]]) child++;
        if (times[cells[child]] >= times[last]) break;
        cells[at] = cells[child];
        at = child;
      }
      cells[at] = last;
    }
    return first;
  }
}

export function spreadInk(columns: number, rows: number, source: { x: number; y: number }): InkField {
  const large = smoothNoise("pools", columns, rows, 26, 22);
  const middle = smoothNoise("threads", columns, rows, 9, 6);
  const fine = smoothNoise("fibres", columns, rows, 3.2, 1.7);
  const slowness = Float32Array.from({ length: columns * rows }, (_, cell) => 0.42 + 1.5 * large[cell] ** 2 + 0.9 * middle[cell] ** 2 + 0.75 * fine[cell] ** 3);

  const times = new Float32Array(columns * rows).fill(Infinity);
  const front = new Front(times);
  const start = Math.min(rows - 1, Math.max(0, Math.round(source.y))) * columns + Math.min(columns - 1, Math.max(0, Math.round(source.x)));
  times[start] = 0;
  front.push(start);
  while (front.size) {
    const cell = front.pop();
    const x = cell % columns;
    const y = (cell - x) / columns;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= columns || y + dy < 0 || y + dy >= rows) continue;
        const next = cell + dy * columns + dx;
        // Ink is heavy, so it runs down a little faster than it climbs.
        const step = (dx && dy ? 1.4142 : 1) * (dy > 0 ? 0.86 : dy < 0 ? 1.16 : 1);
        const time = times[cell] + (step * (slowness[cell] + slowness[next])) / 2;
        if (time < times[next] - 1e-6) {
          times[next] = time;
          front.push(next);
        }
      }
    }
  }
  // The red page begins where the paper ends, so time 1 is when the whole lower edge is wet.
  let latest = 0;
  for (let x = 0; x < columns; x++) latest = Math.max(latest, times[(rows - 1) * columns + x]);
  for (let cell = 0; cell < times.length; cell++) times[cell] /= latest || 1;
  let sum = 0;
  let near = 0;
  for (let cell = 0; cell < times.length; cell++) {
    const away = Math.hypot((cell % columns) - source.x, Math.floor(cell / columns) - source.y);
    if (away < 3 || away > 6) continue;
    sum += times[cell] / away;
    near++;
  }
  return { columns, rows, times, pace: near ? sum / near : 0 };
}
