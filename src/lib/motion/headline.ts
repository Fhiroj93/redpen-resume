import { drawGrain, GRAIN_SIZE } from "../marks/grain";
import { drawCut, drawFix, drawStop, FIX_WIDTH } from "../marks/letters";
import { seeded } from "../marks/random";
import type { TextRun } from "../marks/shapes";
import { outline, type Point, type Stroke } from "../marks/stroke";
import { theHand } from "./hand";
import { forgetFonts, runsOf } from "./measure";
import { prefersCalm } from "./ticker";

/**
 * Edits the headline of the first screen. "Responsible for fixing" is cut in two pulls, a huge "Fix" is written next to it,
 * and a hard red full stop ends the sentence. What is left reads "Fix your résumé."
 */
const SVG = "http://www.w3.org/2000/svg";
/** How long each stroke takes, in the order they are drawn: two cuts, the seven strokes of "Fix", the full stop. */
const TIMES = [420, 360, 190, 130, 110, 170, 60, 150, 150, 220];

export class Headline {
  private readonly layer = document.createElementNS(SVG, "svg");
  private readonly lines: HTMLElement[];
  private readonly sizeWatcher = new ResizeObserver(() => this.refresh());
  private readonly themeWatcher = new MutationObserver(() => this.paintGrain());
  private readonly stop = new AbortController();
  private strokes: Stroke[] = [];
  private drawn = 0;
  private pending = 0;

  constructor(private readonly root: HTMLElement) {
    this.lines = [...root.querySelectorAll<HTMLElement>("[data-line]")];
    this.layer.setAttribute("class", "marks");
    this.layer.setAttribute("aria-hidden", "true");
    this.layer.innerHTML = `<defs><pattern id="headline-grain" patternUnits="userSpaceOnUse" width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"><image width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"/></pattern></defs><circle data-ink-source r="1" fill="none"/><g fill="url(#headline-grain)"></g>`;
    root.append(this.layer);
    this.paintGrain();
    this.sizeWatcher.observe(root);
    this.themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (root.dataset.edited === "true" || prefersCalm()) this.showAll();
    else void this.work();
  }

  private paintGrain() {
    const color = getComputedStyle(this.root).getPropertyValue("--mark-ink").trim();
    this.layer.querySelector("image")?.setAttribute("href", drawGrain(color, Math.min(2, devicePixelRatio || 1), 0.42));
  }

  private refresh() {
    cancelAnimationFrame(this.pending);
    this.pending = requestAnimationFrame(() => {
      this.measure();
      this.paint();
    });
  }

  private measure() {
    const origin = this.layer.getBoundingClientRect();
    const runs = this.lines.map((line) => runsOf(line, 0, line.textContent?.length ?? 0, origin)[0]);
    if (runs.length < 4 || runs.some((run) => !run)) return;
    const size = parseFloat(getComputedStyle(this.root).fontSize);
    const cut = (run: TextRun, index: number) => {
      const y = run.baseline - run.xHeight * 0.53;
      return drawCut({ x: run.left - size * 0.05, y: y + size * 0.016 }, { x: run.right + size * (index ? 0.03 : 0.07), y: y - size * 0.02 }, size * 0.092, seeded(`cut-${index}`));
    };
    const [, second, , last] = runs;
    // On a phone there is less room beside the second line, so the word gets smaller and may touch the cut letters.
    const room = Math.max(origin.width, this.root.clientWidth) - second.right - 10;
    const height = Math.min(size * 0.98, Math.max(size * 0.8, (room - size * 0.12) / FIX_WIDTH));
    const x = Math.min(second.right + size * 0.24, second.right + room - height * FIX_WIDTH);
    const stop = { x: last.right + size * 0.13, y: last.baseline - size * 0.1 };
    const source = this.layer.querySelector("[data-ink-source]");
    source?.setAttribute("cx", String(stop.x));
    source?.setAttribute("cy", String(stop.y));
    dispatchEvent(new Event("ink-source"));
    this.strokes = [
      cut(runs[0], 0),
      cut(second, 1),
      ...drawFix({ x, y: second.baseline + size * 0.03 }, height, seeded("fix")),
      drawStop(stop, size * 0.105, seeded("stop")),
    ];
  }

  private paint() {
    const group = this.layer.lastElementChild as SVGGElement;
    this.strokes.slice(0, this.drawn).forEach((stroke, index) => {
      const path = (group.children[index] as SVGPathElement | undefined) ?? group.appendChild(document.createElementNS(SVG, "path"));
      path.setAttribute("d", outline(stroke));
    });
  }

  private showAll() {
    this.measure();
    this.drawn = this.strokes.length;
    this.paint();
    this.lines.slice(0, 2).forEach((line) => (line.dataset.cut = ""));
    this.root.dataset.edited = "true";
  }

  private readonly toPage = (point: Point): Point => {
    const box = this.layer.getBoundingClientRect();
    return { x: point.x + box.left + scrollX, y: point.y + box.top + scrollY };
  };

  private async work() {
    await document.fonts.ready;
    forgetFonts();
    this.measure();
    const hand = theHand();
    await hand.work(async (signal) => {
      await hand.takeUp("red", signal);
      const group = this.layer.lastElementChild as SVGGElement;
      for (let index = 0; index < this.strokes.length && !signal.aborted; index++) {
        const path = group.appendChild(document.createElementNS(SVG, "path"));
        const going = (await hand.travel(this.toPage(this.strokes[index].nibs[0]), signal)) && (await hand.draw(this.strokes[index], path, this.toPage, signal, TIMES[index]));
        if (!going) break;
        this.drawn = index + 1;
        if (index < 2) this.lines[index].dataset.cut = "";
      }
    }, this.stop.signal);
    if (!this.stop.signal.aborted) {
      this.showAll();
      this.root.dispatchEvent(new CustomEvent("edited", { bubbles: true }));
    }
  }

  destroy() {
    this.stop.abort();
    this.sizeWatcher.disconnect();
    this.themeWatcher.disconnect();
    cancelAnimationFrame(this.pending);
    this.layer.remove();
  }
}
