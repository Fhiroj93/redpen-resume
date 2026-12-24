import { onFrame, prefersCalm, reach } from "./ticker";

/**
 * The red page shrinks to one small cursor. Then the cursor reads a page with two columns the way some programs do,
 * straight across, and the words land in the wrong order. Everything follows the scroll position, forwards and backwards.
 * Without a script, or when the visitor prefers less motion, the result is simply there.
 */

interface Word {
  copy: HTMLElement;
  row: number;
  /** The moment the cursor has read it, as a share of the time for its row. */
  at: number;
  dx: number;
  dy: number;
}

interface Row {
  element: HTMLElement;
  left: number;
  right: number;
  top: number;
  height: number;
}

/** The part of a row's time in which the cursor runs across. In the rest it goes to the start of the next row. */
const ACROSS = 0.72;
/** How long a word flies, in rows. */
const FLIGHT = 0.62;
const CURSOR = 5;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export class Reading {
  private readonly stage: HTMLElement | null;
  private readonly cursor: HTMLElement | null;
  private readonly sizeWatcher = new ResizeObserver(() => this.refresh());
  private readonly stop = new AbortController();
  private rows: Row[] = [];
  private words: Word[] = [];
  private width = 0;
  private height = 0;
  /** 0: the section is still red. 1: the red has become the cursor. */
  private squeeze = 0;
  /** How many rows have been read. */
  private read = 0;
  private endFrames: (() => void) | null = null;

  constructor(private readonly root: HTMLElement) {
    this.stage = root.querySelector("[data-stage]");
    this.cursor = root.querySelector("[data-cursor]");
    if (prefersCalm() || !this.stage || !this.cursor) return;
    root.dataset.live = "";
    this.refresh();
    this.sizeWatcher.observe(this.stage);
    void document.fonts.ready.then(() => this.refresh());
    addEventListener("scroll", this.wake, { passive: true, signal: this.stop.signal });
  }

  private refresh() {
    if (this.stop.signal.aborted || !this.stage) return;
    const copies = [...this.root.querySelectorAll<HTMLElement>("[data-copy]")];
    for (const copy of copies) copy.style.transform = "";
    const origin = this.stage.getBoundingClientRect();
    this.width = origin.width;
    this.height = origin.height;
    this.rows = [...this.root.querySelectorAll<HTMLElement>("[data-row]")].map((element) => {
      const box = element.getBoundingClientRect();
      return { element, left: box.left - origin.left, right: box.right - origin.left, top: box.top - origin.top, height: box.height };
    });
    this.words = [...this.root.querySelectorAll<HTMLElement>("[data-cell]")].map((cell, index) => {
      const row = this.rows[Math.floor(index / 2)];
      const from = cell.getBoundingClientRect();
      const to = copies[index].getBoundingClientRect();
      return { copy: copies[index], row: Math.floor(index / 2), at: (from.right - origin.left - row.left) / (row.right - row.left), dx: from.left - to.left, dy: from.top + from.height / 2 - to.top - to.height / 2 };
    });
    Object.assign(this, this.goal());
    this.draw();
  }

  private goal(): { squeeze: number; read: number } {
    const track = this.root.querySelector("[data-track]")?.getBoundingClientRect();
    if (!track) return { squeeze: 1, read: this.rows.length };
    const height = innerHeight;
    return { squeeze: clamp((height * 0.88 - track.top) / (height * 0.76)), read: clamp(-track.top / Math.max(1, track.height - height)) * this.rows.length };
  }

  private readonly wake = () => {
    this.endFrames ??= onFrame((ms) => {
      const goal = this.goal();
      // The cursor runs after the wheel instead of jumping with it.
      const follow = 1 - Math.exp(-ms / 85);
      this.squeeze += (goal.squeeze - this.squeeze) * follow;
      this.read += (goal.read - this.read) * follow;
      const isThere = Math.abs(goal.squeeze - this.squeeze) < 0.0008 && Math.abs(goal.read - this.read) < 0.002;
      if (isThere) {
        Object.assign(this, goal);
        this.endFrames = null;
      }
      this.draw();
      return !isThere;
    });
  };

  private draw() {
    const { rows, read, cursor, width, height } = this;
    if (!cursor || !rows.length) return;
    const index = Math.min(rows.length - 1, Math.floor(read));
    const share = read - index;
    const row = rows[index];
    const next = rows[index + 1];
    const across = clamp(share / ACROSS);
    const back = next && share > ACROSS ? reach((share - ACROSS) / (1 - ACROSS)) : 0;
    const x = mix(mix(row.left, row.right, across), next?.left ?? 0, back);
    const y = mix(row.top, next?.top ?? row.top, back);

    // First the red closes from above and below to a band, then the band runs back to where reading starts.
    const flat = reach(clamp(this.squeeze / 0.72));
    const short = reach(clamp((this.squeeze - 0.42) / 0.58));
    const left = mix(0, x, short);
    const right = mix(width, x + CURSOR, short);
    const top = mix(0, y, flat);
    const bottom = mix(height, y + row.height, flat);
    cursor.style.transform = `translate(${left}px, ${top}px) scale(${(right - left) / width}, ${(bottom - top) / height})`;

    rows.forEach(({ element }, place) => element.style.setProperty("--read", String(clamp((read - place) / ACROSS))));
    for (const { copy, row: place, at, dx, dy } of this.words) {
      const flight = clamp((read - place - at * ACROSS) / FLIGHT);
      const t = reach(flight);
      copy.style.transform = `translate(${dx * (1 - t)}px, ${dy * (1 - t) - Math.sin(Math.PI * flight) * 22}px)`;
      copy.dataset.state = flight === 0 ? "waiting" : flight < 1 ? "flying" : "landed";
    }
  }

  destroy() {
    this.stop.abort();
    this.sizeWatcher.disconnect();
    this.endFrames?.();
    delete this.root.dataset.live;
  }
}
