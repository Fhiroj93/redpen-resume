import { rangeOf } from "./measure";
import { settle } from "./ticker";

/**
 * New words on the page: they are written in wet red ink from left to right and dry to the colour of the text.
 * A copy of the line lies on top for a second. The real text is there from the start, for screen readers and for the caret.
 */
const WRITE = 280;
const DRY = 1000;

export function wetInk(root: HTMLElement, line: HTMLElement, from: number, to: number) {
  const text = line.textContent ?? "";
  if (to <= from) return;
  const copy = document.createElement("div");
  copy.className = "wet";
  copy.setAttribute("aria-hidden", "true");
  copy.style.cssText = getTextStyle(line);
  const fresh = document.createElement("b");
  fresh.textContent = text.slice(from, to);
  copy.append(text.slice(0, from), fresh, text.slice(to));
  const home = root.getBoundingClientRect();
  const box = line.getBoundingClientRect();
  Object.assign(copy.style, { left: `${box.left - home.left}px`, top: `${box.top - home.top}px`, width: `${box.width}px` });
  root.append(copy);

  const hidden = hide(line, from, to);
  const writing = copy.animate({ clipPath: ["inset(-8px 100% -8px -8px)", "inset(-8px -8px -8px -8px)"] }, { duration: WRITE, easing: "ease-in-out" });
  writing.onfinish = () => {
    hidden?.();
    copy.animate({ opacity: [1, 0] }, { duration: DRY, delay: 420, easing: "ease-in", fill: "forwards" }).onfinish = () => copy.remove();
  };
  writing.oncancel = () => {
    hidden?.();
    copy.remove();
  };
}

const COPIED = ["font", "letterSpacing", "textIndent", "padding", "textAlign", "whiteSpace", "wordBreak", "overflowWrap", "boxSizing"] as const;

function getTextStyle(line: HTMLElement): string {
  const style = getComputedStyle(line);
  return COPIED.map((name) => `${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${style[name]}`).join(";");
}

/** Makes the new words of the real line invisible while the copy is being written. Browsers without highlights simply show both. */
function hide(line: HTMLElement, from: number, to: number): (() => void) | null {
  if (!("highlights" in CSS)) return null;
  const range = rangeOf(line, from, to);
  if (!range) return null;
  const group = CSS.highlights.get("unwritten") ?? new Highlight();
  group.add(range);
  CSS.highlights.set("unwritten", group);
  return () => void group.delete(range);
}

/** Moves a number to its new value, so that a score is seen to change. */
export function countTo(element: HTMLElement, to: number, ms = 520): () => void {
  const from = Number(element.textContent) || 0;
  if (from === to) return () => {};
  let request = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    element.textContent = String(Math.round(from + (to - from) * settle(t)));
    if (t < 1) request = requestAnimationFrame(step);
  };
  request = requestAnimationFrame(step);
  return () => cancelAnimationFrame(request);
}
