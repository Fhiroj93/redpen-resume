import { flushSync } from "react-dom";
import { prefersCalm } from "./ticker";

/** Resolves when no big change of the page is running. The pencil waits for this before it draws. */
let settled: Promise<unknown> = Promise.resolve();
export const pageSettled = () => settled;

/**
 * Changes the page while the sheet of paper stays in view: the blank sheet of the first screen becomes the résumé.
 * The names in `data-carry` tell the stylesheet which elements belong together during this one change.
 */
export function carry(name: string, update: () => void) {
  if (prefersCalm() || !document.startViewTransition) return update();
  const root = document.documentElement;
  root.dataset.carry = name;
  const transition = document.startViewTransition(() => flushSync(update));
  // Turning a phone in the middle of it stops the animation. The new page is there all the same.
  transition.ready.catch(() => {});
  settled = transition.finished.catch(() => {}).finally(() => delete root.dataset.carry);
}
