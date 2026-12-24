import type { Point } from "../marks/stroke";
import type { Hand, WrittenLine } from "./hand";
import { runsOf, textNode } from "./measure";

/** Uncovers handwritten text under the tip of the pencil. The text itself is always there for screen readers. */

function linesOf(element: HTMLElement): WrittenLine[] {
  const node = textNode(element);
  return node ? runsOf(element, 0, node.length, element.getBoundingClientRect()) : [];
}

export function hideText(element: HTMLElement) {
  element.style.clipPath = "inset(-4px 100% -4px -4px)";
}

export function showText(element: HTMLElement) {
  element.style.clipPath = "";
}

export async function writeText(hand: Hand, element: HTMLElement, signal: AbortSignal): Promise<boolean> {
  const lines = linesOf(element);
  if (!lines.length) {
    showText(element);
    return true;
  }
  const box = element.getBoundingClientRect();
  const origin = { x: box.left + scrollX, y: box.top + scrollY };
  const toPage = ({ x, y }: Point) => ({ x: x + origin.x, y: y + origin.y });
  const done = await hand.write(
    lines,
    element.textContent?.length ?? 0,
    toPage,
    (index, x) => {
      const { baseline, xHeight } = lines[index];
      const next = lines[index + 1];
      const top = index ? baseline - xHeight * 2.3 : -8;
      const bottom = next ? next.baseline - next.xHeight * 2.3 : box.height + 12;
      element.style.clipPath = `polygon(-6px -8px, ${box.width + 12}px -8px, ${box.width + 12}px ${top}px, ${x + 2}px ${top}px, ${x + 2}px ${bottom}px, -6px ${bottom}px)`;
    },
    signal,
  );
  showText(element);
  return done;
}
