import { drawGrain, GRAIN_SIZE } from "../marks/grain";
import { seeded } from "../marks/random";
import { drawShape, type ShapeName, type TextRun } from "../marks/shapes";
import { outline, without, type Point, type Stroke } from "../marks/stroke";
import { pageSettled } from "./carry";
import { theHand, type Hand } from "./hand";
import { hideText, showText, writeText } from "./handwriting";
import { wetInk } from "./ink";
import { forgetFonts, rangeOf, runsOf } from "./measure";
import type { Ink } from "./pencil";
import { placeInMargin, placeInserts, type Above, type Placed } from "./placing";
import { pause, prefersCalm, run } from "./ticker";

/**
 * Draws the editor's marks on a page of real text and keeps them there.
 *
 * It looks for elements by data attributes inside `root`:
 *   data-block="id"   one line of text, made of a single text node
 *   data-note="id"    the note that belongs to a mark, with its handwriting in data-written
 *   data-insert="id"  words written above the line, with data-part for the number of the anchor they belong to
 * React owns those elements. This class owns the SVG layer on top of them,
 * and sets data-done on notes and inserts once they are written.
 */

export interface ProofMark {
  id: string;
  shape: ShapeName;
  /** A cut without new words ends in the printers' delete loop. */
  loop: boolean;
  /** A place without words (`from` equals `to`) gets a caret. */
  anchors: { block: string; from: number; to: number }[];
}

interface Drawing {
  mark: ProofMark;
  group: SVGGElement;
  /** All strokes, in the order of the anchors. */
  strokes: Stroke[];
  /** How many of them belong to each anchor. */
  counts: number[];
  runs: TextRun[];
  state: "waiting" | "drawing" | "done";
}

interface Options {
  /** The CSS variable with the colour of the pencil. */
  ink?: string;
  pencil?: Ink;
  /** Height at the top of the window that is covered by a bar. */
  covered?: number;
  /** True while there are marks to draw, also while the pencil waits for the next one to be scrolled into view. */
  onBusy?: (busy: boolean) => void;
}

const SVG = "http://www.w3.org/2000/svg";
let created = 0;

export class Proof {
  private readonly name = `proof-${++created}`;
  private readonly layer = document.createElementNS(SVG, "svg");
  private readonly leaders = document.createElementNS(SVG, "g");
  private readonly drawings = new Map<string, Drawing>();
  private readonly sizeWatcher = new ResizeObserver(() => this.refresh());
  private readonly themeWatcher = new MutationObserver(() => this.paintGrain());
  private readonly hand: Hand = theHand();
  private readonly calm = prefersCalm();
  private open: string | null = null;
  private stop = new AbortController();
  private busy = false;
  private told = false;
  private pending = 0;
  private gone = false;
  private wakeUp: (() => void) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly options: Options = {},
  ) {
    this.layer.setAttribute("class", "marks");
    this.layer.setAttribute("aria-hidden", "true");
    this.layer.innerHTML = `<defs><pattern id="${this.name}" patternUnits="userSpaceOnUse" width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"><image width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"/></pattern></defs>`;
    this.leaders.setAttribute("fill", `url(#${this.name})`);
    this.layer.append(this.leaders);
    root.append(this.layer);
    this.paintGrain();
    this.sizeWatcher.observe(root);
    this.themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.fonts.ready.then(() => {
      forgetFonts();
      this.refresh();
    });
    addEventListener("scroll", this.wake, { passive: true });
  }

  private readonly wake = () => this.wakeUp?.();

  private paintGrain() {
    const color = getComputedStyle(this.root).getPropertyValue(this.options.ink ?? "--mark-ink").trim();
    this.layer.querySelector("image")?.setAttribute("href", drawGrain(color, Math.min(2, devicePixelRatio || 1)));
  }

  private find(kind: "block" | "note", id: string): HTMLElement | null {
    return this.root.querySelector<HTMLElement>(`[data-${kind}="${CSS.escape(id)}"]`);
  }

  private inserts(id: string): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(`[data-insert="${CSS.escape(id)}"]`)];
  }

  /** The handwritten words of a mark, in the order they are written. */
  private writing(id: string): { element: HTMLElement; words: HTMLElement }[] {
    const note = this.find("note", id);
    return [...this.inserts(id), ...(note ? [note] : [])].map((element) => ({ element, words: element.querySelector<HTMLElement>("[data-written]") ?? element }));
  }

  /** Give it the marks that should be on the page now. New ones are drawn, missing ones are wiped away. */
  setMarks(marks: ProofMark[], { instant = false } = {}) {
    const ids = new Set(marks.map((mark) => mark.id));
    for (const [id, drawing] of this.drawings) if (!ids.has(id)) this.wipe(drawing);
    for (const mark of marks) {
      const known = this.drawings.get(mark.id);
      if (known) {
        known.mark = mark;
        // React may have replaced the note. It has been written already, so it stays readable.
        if (known.state === "done") this.showWriting(mark.id);
        continue;
      }
      const group = document.createElementNS(SVG, "g");
      group.setAttribute("fill", `url(#${this.name})`);
      group.dataset.shape = mark.shape;
      this.layer.append(group);
      this.drawings.set(mark.id, { mark, group, strokes: [], counts: [], runs: [], state: "waiting" });
      for (const { words } of this.writing(mark.id)) hideText(words);
    }
    this.measure();
    if (instant || this.calm) return this.finish();
    void this.work();
  }

  setOpen(id: string | null) {
    this.open = id;
    for (const [key, { group }] of this.drawings) group.classList.toggle("is-open", key === id);
    if (id) this.reveal(id);
    this.measure();
  }

  /** Measures again after the text, the window or the notes changed. Several calls in one frame count as one. */
  refresh() {
    if (this.pending || this.gone) return;
    this.pending = requestAnimationFrame(() => {
      this.pending = 0;
      this.measure();
    });
  }

  measure() {
    if (this.gone) return;
    const origin = this.layer.getBoundingClientRect();
    if (!origin.width) return;
    const placed: Placed[] = [];
    const above: Above[] = [];
    for (const [id, drawing] of this.drawings) {
      const { mark, group } = drawing;
      const parts = mark.anchors.map(({ block, from, to }) => {
        const element = this.find("block", block);
        return { runs: element ? runsOf(element, from, to, origin) : [], isPoint: from === to };
      });
      drawing.runs = parts.flatMap(({ runs }) => runs);
      const random = seeded(mark.id);
      // One bracket holds everything together. All other marks are drawn for each group of words, but a cut ends only once.
      const pieces =
        mark.shape === "bracket"
          ? [drawShape("bracket", drawing.runs, random)]
          : parts.map(({ runs, isPoint }, index) => drawShape(isPoint && mark.shape === "strike" ? "caret" : mark.shape, runs, random, mark.loop && index === parts.length - 1));
      drawing.strokes = pieces.flat();
      drawing.counts = pieces.map((strokes) => strokes.length);
      if (drawing.state === "done") this.paint(drawing);
      else if (drawing.state === "waiting") group.replaceChildren();
      placed.push({ id, runs: drawing.runs, note: this.find("note", id) });
      for (const element of this.inserts(id)) {
        const part = parts[Number(element.dataset.part ?? 0)];
        if (part?.runs.length) above.push({ element, run: part.runs[0], isPoint: part.isPoint });
      }
    }
    placeInserts(above, this.root.clientWidth);
    const margin = placeInMargin(placed, this.open, origin);
    this.root.style.minHeight = margin ? `${margin.height}px` : "";
    this.leaders.innerHTML = (margin?.leaders ?? []).filter(({ id }) => this.drawings.get(id)?.state === "done").map(({ d }) => `<path d="${d}"/>`).join("");
    this.paintWords();
  }

  private paint({ group, strokes }: Drawing) {
    while (group.childElementCount > strokes.length) group.lastElementChild?.remove();
    strokes.forEach((stroke, index) => {
      const path = (group.children[index] as SVGPathElement | undefined) ?? group.appendChild(document.createElementNS(SVG, "path"));
      path.setAttribute("d", outline(stroke));
    });
  }

  /** Struck words turn grey and the words of the open note get a tint, without touching the text itself. */
  private paintWords() {
    if (!("highlights" in CSS)) return;
    const struck = CSS.highlights.get("struck") ?? new Highlight();
    const opened = CSS.highlights.get("opened") ?? new Highlight();
    for (const highlight of [struck, opened]) for (const range of highlight) if (this.root.contains(range.startContainer) || !range.startContainer.isConnected) highlight.delete(range);
    for (const [id, { mark, state }] of this.drawings) {
      for (const { block, from, to } of mark.anchors) {
        const element = this.find("block", block);
        const range = element && to > from ? rangeOf(element, from, to) : null;
        if (range && mark.shape === "strike" && state === "done") struck.add(range);
        if (range && id === this.open) opened.add(range);
      }
    }
    CSS.highlights.set("struck", struck);
    CSS.highlights.set("opened", opened);
  }

  private readonly toPage = (point: Point): Point => {
    const box = this.layer.getBoundingClientRect();
    return { x: point.x + box.left + scrollX, y: point.y + box.top + scrollY };
  };

  private isVisible({ runs }: Drawing): boolean {
    const top = this.layer.getBoundingClientRect().top;
    const y = top + (runs[0]?.baseline ?? 0);
    return y > (this.options.covered ?? 0) + 34 && y < innerHeight - 40;
  }

  /** The editor at work: takes the next mark that can be seen, draws it, writes the note, goes on. */
  private async work() {
    if (this.busy) return this.wakeUp?.();
    this.busy = true;
    await pageSettled();
    let count = 0;
    while (!this.gone) {
      const waiting = [...this.drawings.values()].filter((item) => item.state === "waiting").sort((a, b) => (a.runs[0]?.baseline ?? -1) - (b.runs[0]?.baseline ?? -1));
      if (!waiting.length) break;
      this.tell(true);
      const visible = waiting.filter((item) => this.isVisible(item));
      if (!visible.length) {
        this.layPencilDown();
        await new Promise<void>((resolve) => {
          this.wakeUp = resolve;
        });
        this.wakeUp = null;
        continue;
      }
      await this.hand.work(async (signal) => {
        const next = visible[0];
        if (next.state !== "waiting" || !this.drawings.has(next.mark.id) || !this.isVisible(next)) return;
        await this.hand.takeUp(this.options.pencil ?? "red", signal);
        // The first marks are drawn slowly enough to follow. After that the editor is in a hurry.
        this.hand.speed = Math.min(2.8, 0.85 + count++ * 0.24 + Math.max(0, visible.length - 6) * 0.1);
        await this.drawOne(next, signal);
        this.hand.speed = 1;
      }, this.stop.signal);
    }
    this.busy = false;
    this.tell(false);
    if (!this.gone && count) this.layPencilDown();
  }

  private tell(busy: boolean) {
    if (this.gone || this.told === busy) return;
    this.told = busy;
    this.options.onBusy?.(busy);
  }

  /** Between two jobs the pencil lies in the margin, below the last note. Without a margin it leaves, or it would cover the text. */
  private layPencilDown() {
    const { hand } = this;
    if (!hand.pencil.visible) return;
    void hand.gesture(async (signal) => {
      await pause(420, signal);
      const last = [...this.drawings.values()].filter((item) => item.state === "done" && item.runs.length).at(-1);
      const note = last && this.find("note", last.mark.id);
      if (!note || getComputedStyle(note).position !== "absolute") {
        await pause(500, signal);
        if (!signal.aborted) hand.pencil.show(false);
        return;
      }
      const box = note.getBoundingClientRect();
      await hand.rest({ x: box.left + scrollX + 26, y: box.bottom + scrollY + 34 }, signal);
    });
  }

  /** Cuts the words, writes the new ones above them, goes on to the next cut, and writes the note in the margin last. */
  private async drawOne(drawing: Drawing, signal: AbortSignal) {
    const { group, mark, strokes, counts } = drawing;
    const inserts = this.inserts(mark.id);
    drawing.state = "drawing";
    let drawn = 0;
    for (const [part, count] of counts.entries()) {
      for (const stroke of strokes.slice(drawn, drawn + count)) {
        const path = group.appendChild(document.createElementNS(SVG, "path"));
        const going = (await this.hand.travel(this.toPage(stroke.nibs[0]), signal)) && (await this.hand.draw(stroke, path, this.toPage, signal));
        // The page moved under the pencil. What is left is painted at its new place below.
        if (!going || drawing.strokes !== strokes) break;
      }
      drawn += count;
      if (drawing.strokes !== strokes) break;
      for (const element of inserts.filter((item) => Number(item.dataset.part ?? 0) === part)) await this.write(element, signal);
    }
    drawing.state = "done";
    this.paint(drawing);
    this.paintWords();
    for (const { element } of this.writing(mark.id)) await this.write(element, signal);
    this.measure();
  }

  private async write(element: HTMLElement, signal: AbortSignal) {
    if ("done" in element.dataset) return;
    const words = element.querySelector<HTMLElement>("[data-written]") ?? element;
    if (signal.aborted) showText(words);
    else await writeText(this.hand, words, signal);
    element.dataset.done = "";
  }

  private showWriting(id: string) {
    for (const { element, words } of this.writing(id)) {
      showText(words);
      element.dataset.done = "";
    }
  }

  /** Shows one mark at once, for example when its note is opened before the pencil arrives. */
  private reveal(id: string) {
    const drawing = this.drawings.get(id);
    if (!drawing) return;
    if (drawing.state === "waiting") drawing.state = "done";
    this.paint(drawing);
    this.showWriting(id);
  }

  /** Draws everything that is left without the pencil. */
  finish() {
    this.stop.abort();
    this.stop = new AbortController();
    for (const id of this.drawings.keys()) this.reveal(id);
    this.measure();
    this.wakeUp?.();
  }

  private wipe(drawing: Drawing) {
    this.drawings.delete(drawing.mark.id);
    const { group, strokes } = drawing;
    if (this.calm || !group.childElementCount) return group.remove();
    void run(210, (t) => {
      strokes.forEach((stroke, index) => group.children[index]?.setAttribute("d", outline(without(stroke, stroke.length * t))));
      group.style.opacity = String(1 - t * t);
    }).then(() => group.remove());
  }

  /** Shows new words in fresh red that dries to the colour of the text. */
  ink(block: string, from: number, to: number) {
    const element = this.find("block", block);
    if (element && !this.calm) wetInk(this.root, element, from, to);
  }

  /** The mark under a point of the screen, if there is one. */
  markAt(x: number, y: number): string | null {
    const box = this.layer.getBoundingClientRect();
    const [px, py] = [x - box.left, y - box.top];
    for (const [id, { runs, state, mark }] of this.drawings) {
      if (state === "waiting") continue;
      const hit = runs.some((item) => px > item.left - 8 && px < item.right + (mark.shape === "tick" ? 34 : 10) && py > item.baseline - item.capHeight - 9 && py < item.baseline + item.descent + 8);
      if (hit) return id;
    }
    return null;
  }

  destroy() {
    this.gone = true;
    this.stop.abort();
    this.wakeUp?.();
    this.sizeWatcher.disconnect();
    this.themeWatcher.disconnect();
    removeEventListener("scroll", this.wake);
    cancelAnimationFrame(this.pending);
    this.drawings.clear();
    this.paintWords();
    this.layer.remove();
  }
}
