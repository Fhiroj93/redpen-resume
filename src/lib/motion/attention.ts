import { drawGrain, GRAIN_SIZE } from "../marks/grain";
import { seeded } from "../marks/random";
import { drawShape } from "../marks/shapes";
import { outline, without, type Point, type Stroke } from "../marks/stroke";
import { theHand } from "./hand";
import { pause, prefersCalm, run } from "./ticker";

/**
 * The pencil follows what you look at. Point at a control or reach it with the keyboard,
 * and the pencil flies over and underlines it. It never interrupts the editor at work.
 * When there is nothing to look at, it lies on the empty spot marked with data-rest, where it covers no words.
 */
const SVG = "http://www.w3.org/2000/svg";

export class Attention {
  private readonly layer = document.createElementNS(SVG, "svg");
  private current: { element: Element; path: SVGPathElement; stroke: Stroke } | null = null;
  private readonly stop = new AbortController();
  private readonly sizeWatcher = new ResizeObserver(() => this.lyingAt && theHand().idle && theHand().pencil.place(this.spot() ?? {}));
  private timer = 0;
  private lyingAt = false;

  constructor(private readonly root: HTMLElement) {
    if (prefersCalm()) return;
    this.layer.setAttribute("class", "attention");
    this.layer.setAttribute("aria-hidden", "true");
    this.layer.innerHTML = `<defs><pattern id="attention-grain" patternUnits="userSpaceOnUse" width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"><image width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"/></pattern></defs>`;
    document.body.append(this.layer);
    const { signal } = this.stop;
    const find = (target: EventTarget | null) => (target instanceof Element ? target.closest("[data-attend]") : null);
    root.addEventListener("pointerover", (event) => event.pointerType === "mouse" && this.look(find(event.target)), { signal });
    root.addEventListener("pointerleave", () => this.look(null), { signal });
    root.addEventListener("focusin", (event) => (event.target as Element).matches(":focus-visible") && this.look(find(event.target)), { signal });
    root.addEventListener("focusout", () => this.look(null), { signal });
    // The headline says when it is finished. Then the pencil is free.
    root.addEventListener("edited", () => this.lieDown(260), { signal });
    this.sizeWatcher.observe(root);
  }

  private spot(): Point | null {
    const box = this.root.querySelector("[data-rest]")?.getBoundingClientRect();
    return box ? { x: box.left + scrollX, y: box.top + scrollY } : null;
  }

  private lieDown(wait: number) {
    const hand = theHand();
    if (!hand.pencil.visible) return;
    void hand.gesture(async (signal) => {
      if (!(await pause(wait, signal))) return;
      const spot = this.spot();
      if (spot) this.lyingAt = await hand.rest(spot, signal, 9);
    });
  }

  private look(element: Element | null) {
    if (element === (this.current?.element ?? null)) return;
    clearTimeout(this.timer);
    this.wipe();
    if (!element) return this.lieDown(520);
    this.lyingAt = false;
    // A short wait, so that a mouse on its way to somewhere else does not call the pencil.
    this.timer = window.setTimeout(() => this.underline(element), 70);
  }

  private underline(element: Element) {
    const hand = theHand();
    if (!hand.idle || !element.isConnected) return;
    const color = getComputedStyle(element).getPropertyValue("--mark-ink").trim();
    this.layer.querySelector("image")?.setAttribute("href", drawGrain(color, Math.min(2, devicePixelRatio || 1)));
    const box = element.getBoundingClientRect();
    const tilt = Math.tan((Number(element.closest<HTMLElement>("[data-tilt]")?.dataset.tilt ?? 0) * Math.PI) / 180) * box.width;
    const base = box.bottom + scrollY - Number((element as HTMLElement).dataset.attend || 6);
    const line = { left: box.left + scrollX, right: box.right + scrollX, baseline: base - 4, xHeight: 9, capHeight: 13, descent: 4 };
    const [flat] = drawShape("underline", [line], seeded(element.textContent ?? ""));
    const stroke: Stroke = { ...flat, nibs: flat.nibs.map((nib) => ({ ...nib, y: nib.y + tilt * ((nib.x - line.left) / Math.max(1, box.width) - 0.5) })) };
    const path = this.layer.appendChild(document.createElementNS(SVG, "path"));
    path.setAttribute("fill", "url(#attention-grain)");
    this.current = { element, path, stroke };
    void hand.gesture(async (signal) => {
      const same = (point: Point) => point;
      hand.speed = 1.5;
      if (await hand.travel(stroke.nibs[0], signal)) await hand.draw(stroke, path, same, signal);
      hand.speed = 1;
    });
  }

  private wipe() {
    const old = this.current;
    this.current = null;
    if (!old) return;
    void run(170, (t) => old.path.setAttribute("d", outline(without(old.stroke, old.stroke.length * t)))).then(() => old.path.remove());
  }

  destroy() {
    clearTimeout(this.timer);
    this.stop.abort();
    this.sizeWatcher.disconnect();
    this.current = null;
    this.layer.remove();
  }
}
