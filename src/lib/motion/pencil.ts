import type { Point } from "../marks/stroke";

/**
 * The pencil itself: a hexagonal red pencil seen from the side, with its shadow on the paper.
 * It only knows how to be somewhere. `Hand` decides where it goes.
 *
 * Measured from a real one: 7 mm thick, a cone of 21 mm, 4 mm of lead. One millimetre is 2.1 pixels here.
 */
const LENGTH = 196;
const HALF = 7.4;
const CONE = 45;
const LEAD = 11;

/** The paint ends in one curve on each side, where the round cone of the sharpener cuts a flat side. */
const EDGE = `L${CONE + 5} ${-HALF}Q${CONE - 4} ${-HALF * 0.78} ${CONE + 2.5} ${-HALF * 0.5}Q${CONE - 9} 0 ${CONE + 2.5} ${HALF * 0.5}Q${CONE - 4} ${HALF * 0.78} ${CONE + 5} ${HALF}`;

const PENCIL = `
<svg viewBox="-4 -12 ${LENGTH + 10} 24" width="${LENGTH + 10}" height="24" aria-hidden="true">
  <path fill="var(--pencil-wood)" d="M${LEAD - 1} -1.9L${CONE + 6} ${-HALF}V${HALF}L${LEAD - 1} 1.9Z"/>
  <path fill="var(--pencil-wood-dark)" d="M${LEAD - 1} .5L${CONE + 6} ${HALF * 0.35}V${HALF}L${LEAD - 1} 1.9Z"/>
  <path fill="var(--pencil-lead)" d="M0 0Q1 -.9 2.6 -1L${LEAD + 1.5} -2.3Q${LEAD - 0.5} 0 ${LEAD + 1.5} 2.3L2.6 1Q1 .9 0 0Z"/>
  <path fill="var(--pencil-body)" d="M${LENGTH - 16} ${-HALF}${EDGE}H${LENGTH - 16}Z"/>
  <path fill="var(--pencil-light)" d="M${CONE + 5} ${-HALF}Q${CONE - 4} ${-HALF * 0.78} ${CONE + 2.5} ${-HALF * 0.5}H${LENGTH - 16}V${-HALF}Z"/>
  <path fill="var(--pencil-dark)" d="M${CONE + 5} ${HALF}Q${CONE - 4} ${HALF * 0.78} ${CONE + 2.5} ${HALF * 0.5}H${LENGTH - 16}V${HALF}Z"/>
  <path fill="var(--pencil-shine)" d="M${CONE + 8} ${-HALF * 0.72}H${LENGTH - 22}v1.1H${CONE + 7}Z"/>
  <text class="pencil-print" x="${LENGTH - 92}" y="2.2">REDPEN 2B</text>
  <path fill="var(--pencil-band)" d="M${LENGTH - 16} ${-HALF}h2.6v${HALF * 2}h-2.6Z"/>
  <path fill="var(--pencil-end)" d="M${LENGTH - 13.4} ${-HALF}h12q2.4 ${HALF} 0 ${HALF * 2}h-12Z"/>
</svg>`;
const SHADOW = `
<svg viewBox="-4 -12 ${LENGTH + 10} 24" width="${LENGTH + 10}" height="24" aria-hidden="true">
  <path fill="var(--pencil-shadow)" d="M0 0L${CONE} ${-HALF * 0.8}H${LENGTH - 2}q2 ${HALF * 0.8} 0 ${HALF * 1.6}H${CONE}Z"/>
</svg>`;

export type Ink = "red" | "white";

/** The angle at which a right-handed person holds it, seen from above. */
export const HOLD = -50;

export interface Pose extends Point {
  /** 0 on the paper, 1 well above it. */
  lift: number;
  angle: number;
}

export class Pencil {
  readonly layer: HTMLDivElement;
  readonly pose: Pose = { x: 0, y: 0, lift: 1, angle: HOLD };
  private readonly body: HTMLDivElement;
  private readonly shadow: HTMLDivElement;
  private shown = false;
  ink: Ink = "red";

  constructor() {
    this.layer = document.createElement("div");
    this.layer.className = "pencil";
    this.layer.setAttribute("aria-hidden", "true");
    this.shadow = this.part(SHADOW, "pencil-shadow");
    this.body = this.part(PENCIL, "pencil-body");
    document.body.append(this.layer);
  }

  private part(svg: string, name: string): HTMLDivElement {
    const element = document.createElement("div");
    element.className = name;
    element.innerHTML = svg;
    this.layer.append(element);
    return element;
  }

  get visible() {
    return this.shown;
  }

  show(visible: boolean) {
    this.shown = visible;
    this.layer.classList.toggle("is-visible", visible);
  }

  /** The colour of the pencil and its line: red on paper, white on the red page. */
  setInk(ink: Ink) {
    this.ink = ink;
    this.layer.dataset.ink = ink;
  }

  place(next: Partial<Pose>) {
    const pose = Object.assign(this.pose, next);
    const { x, y, lift, angle } = pose;
    // Higher means closer to the eye: a little larger, and the shadow falls further away.
    this.body.style.transform = `translate3d(${x + lift * 5}px, ${y - lift * 16}px, 0) rotate(${angle}deg) scale(${1 + lift * 0.06})`;
    const flat = Math.min(1, Math.max(0, (angle - HOLD) / -HOLD));
    this.shadow.style.transform = `translate3d(${x + 1 + lift * 16}px, ${y + 1.5 + lift * 12}px, 0) rotate(${angle + 21 * (1 - flat)}deg) scale(${1 - lift * 0.02}, ${1 - lift * 0.1})`;
    this.shadow.style.opacity = String(1 - lift * 0.45);
  }

  remove() {
    this.layer.remove();
  }
}
