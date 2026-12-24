import { outline, tipAt, type Point, type Stroke } from "../marks/stroke";
import { HOLD, Pencil, type Ink } from "./pencil";
import { flick, onFrame, pause, reach, run } from "./ticker";

/** Moves the pencil the way a hand does: lift, travel in an arc, land, draw. There is one hand for the whole page. */

export interface WrittenLine {
  left: number;
  right: number;
  baseline: number;
  xHeight: number;
}

type Job = (signal: AbortSignal) => Promise<unknown>;

export class Hand {
  readonly pencil = new Pencil();
  /** 1 is an unhurried editor. It goes up when there is a lot to do. */
  speed = 1;
  private jobs = 0;
  private queue: Promise<void> = Promise.resolve();
  private gestureStop: AbortController | null = null;
  private lean = 0;
  private stopLean: (() => void) | null = null;
  private last: Point = { x: 0, y: 0 };
  private angle = HOLD;
  private readonly pace = () => this.speed;

  /** Several parts of the page want to draw. Each piece of work waits for the one before, so the pencil never tears between two places. */
  async work(job: Job, cancel?: AbortSignal): Promise<void> {
    this.gestureStop?.abort();
    this.jobs++;
    const before = this.queue;
    let free = () => {};
    this.queue = new Promise((resolve) => {
      free = resolve;
    });
    await before;
    const own = new AbortController();
    const stop = () => own.abort();
    if (cancel?.aborted) stop();
    cancel?.addEventListener("abort", stop, { once: true });
    try {
      if (!own.signal.aborted) await job(own.signal);
    } finally {
      cancel?.removeEventListener("abort", stop);
      this.jobs--;
      free();
    }
  }

  /** A small movement such as following the mouse. It only happens when there is no work, and stops as soon as there is. */
  async gesture(job: Job): Promise<void> {
    if (this.jobs) return;
    this.gestureStop?.abort();
    this.gestureStop = new AbortController();
    await job(this.gestureStop.signal);
  }

  get idle() {
    return this.jobs === 0;
  }

  /** Changes to a pencil of another colour. The first one leaves before the second one comes in. */
  async takeUp(ink: Ink, signal: AbortSignal): Promise<void> {
    if (this.pencil.ink === ink) return;
    if (this.pencil.visible) {
      this.pencil.show(false);
      await pause(220, signal);
    }
    this.pencil.setInk(ink);
  }

  /** The pencil leans into its movement and swings back when it slows down. */
  private followLean() {
    if (this.stopLean) return;
    let still = 0;
    this.last = { x: this.pencil.pose.x, y: this.pencil.pose.y };
    this.stopLean = onFrame((ms) => {
      const { x, y } = this.pencil.pose;
      const velocity = (x - this.last.x) / Math.max(1, ms);
      this.last = { x, y };
      const wanted = Math.max(-1, Math.min(1, velocity * 0.55)) * 13;
      this.lean += (wanted - this.lean) * (1 - Math.exp(-ms / 70));
      still = Math.abs(velocity) < 0.002 && Math.abs(this.lean) < 0.05 ? still + 1 : 0;
      if (still > 20) {
        this.stopLean = null;
        return false;
      }
      this.pencil.place({ angle: this.angle + this.lean });
    });
  }

  /** Flies to a point and lands on it, or hovers above it. */
  async travel(to: Point, signal: AbortSignal, { lift = 0, angle = HOLD }: { lift?: number; angle?: number } = {}): Promise<boolean> {
    // The first time, it comes in from the side of a right hand.
    if (!this.pencil.visible) this.pencil.place({ x: to.x + 190, y: to.y + 60, lift: 1 });
    const from = { ...this.pencil.pose };
    const fromAngle = this.angle;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    this.pencil.show(true);
    this.followLean();
    if (distance < 1 && Math.abs(from.lift - lift) < 0.05) return !signal.aborted;
    const height = Math.min(1, 0.22 + distance / 260);
    const arc = Math.min(54, distance * 0.14);
    return run(
      Math.min(560, 130 + distance * 0.42),
      (t) => {
        const share = reach(t);
        const up = Math.sin(Math.PI * Math.min(1, share));
        this.angle = fromAngle + (angle - fromAngle) * share;
        this.pencil.place({
          x: from.x + (to.x - from.x) * share,
          y: from.y + (to.y - from.y) * share - up * arc,
          lift: from.lift * (1 - share) + lift * share + up * height * (1 - Math.max(lift, from.lift)),
        });
      },
      signal,
      this.pace,
    );
  }

  /** Draws one stroke. `toPage` turns positions on the sheet into positions on the page. */
  async draw(stroke: Stroke, path: SVGPathElement, toPage: (point: Point) => Point, signal: AbortSignal, ms = 95 + Math.min(1100, stroke.length * 0.62)): Promise<boolean> {
    const ease = stroke.flick ? flick : reach;
    const done = await run(
      ms,
      (t) => {
        const length = ease(t) * stroke.length;
        path.setAttribute("d", outline(stroke, length));
        this.pencil.place({ ...toPage(tipAt(stroke, length)), lift: 0 });
      },
      signal,
      this.pace,
    );
    if (done) path.setAttribute("d", outline(stroke));
    return done;
  }

  /** Writes text letter by letter. `reveal` gets the line and how far along it the tip is. */
  async write(lines: WrittenLine[], letters: number, toPage: (point: Point) => Point, reveal: (line: number, x: number) => void, signal: AbortSignal): Promise<boolean> {
    const total = lines.reduce((sum, line) => sum + (line.right - line.left), 0);
    let start = 0;
    for (const [index, line] of lines.entries()) {
      const width = line.right - line.left;
      const share = width / (total || 1);
      if (!(await this.travel(toPage({ x: line.left, y: line.baseline - line.xHeight / 2 }), signal))) return false;
      const phase = start;
      const done = await run(
        Math.max(60, letters * share * 27),
        (t) => {
          const x = line.left + width * t;
          reveal(index, x);
          // The tip goes up and down with the letters.
          const beat = (phase + t * letters * share) * 2.1;
          const y = line.baseline - line.xHeight * (0.5 + 0.55 * Math.sin(beat) + 0.25 * Math.sin(beat * 2.7));
          this.pencil.place({ ...toPage({ x, y }), lift: 0 });
        },
        signal,
        this.pace,
      );
      if (!done) return false;
      start += letters * share;
    }
    return true;
  }

  /** Lays the pencil down so that it points at something. */
  rest(at: Point, signal: AbortSignal, angle = -24): Promise<boolean> {
    return this.travel(at, signal, { angle });
  }
}

let shared: Hand | null = null;
/** The one hand of the page. Created the first time something wants to draw. */
export function theHand(): Hand {
  shared ??= new Hand();
  return shared;
}
