/** Makes a list of separate lines behave like one page of text: Enter splits, Backspace joins, arrows walk from line to line. */

export interface LineHandlers {
  onType: (text: string) => void;
  onSplit: (at: number) => void;
  onJoinUp: () => void;
  onJoinDown: () => void;
  onRemove: () => void;
  onPasteLines: (from: number, to: number, lines: string[]) => void;
  onMove: (direction: -1 | 1) => void;
  onWalk: (direction: -1 | 1, x: number) => void;
}

interface Place {
  from: number;
  to: number;
}

/** Where the caret is, counted in letters from the start of the line. */
export function caretIn(line: HTMLElement): Place | null {
  const selection = getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!line.contains(range.startContainer) || !line.contains(range.endContainer)) return null;
  const before = document.createRange();
  before.selectNodeContents(line);
  before.setEnd(range.startContainer, range.startOffset);
  const from = before.toString().length;
  return { from, to: from + range.toString().length };
}

export function putCaret(line: HTMLElement, from: number, to = from) {
  line.focus({ preventScroll: false });
  const node = line.firstChild;
  const selection = getSelection();
  if (!selection) return;
  const range = document.createRange();
  if (node) {
    const length = node.textContent?.length ?? 0;
    range.setStart(node, Math.min(from, length));
    range.setEnd(node, Math.min(to, length));
  } else range.selectNodeContents(line);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** True when the caret is on the first or last printed line of a text that may wrap. */
function isAtEdge(line: HTMLElement, direction: -1 | 1): { edge: boolean; x: number } {
  const range = getSelection()?.getRangeAt(0);
  const box = line.getBoundingClientRect();
  const caret = range?.getClientRects()[0] ?? range?.getBoundingClientRect();
  if (!caret?.height) return { edge: true, x: box.left };
  const reach = caret.height * 0.7;
  return { edge: direction === -1 ? caret.top - reach < box.top : caret.bottom + reach > box.bottom, x: caret.left };
}

export function listenToLine(line: HTMLElement, handlers: LineHandlers): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  const textOf = () => (line.textContent ?? "").replace(/[\r\n]+/g, " ");

  line.addEventListener("input", () => {
    // Browsers leave a line break behind when the last letter is deleted.
    if (!line.textContent) line.replaceChildren();
    else line.normalize();
    handlers.onType(textOf());
  }, { signal });

  line.addEventListener("beforeinput", (event) => {
    if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") {
      event.preventDefault();
      const caret = caretIn(line);
      if (caret) handlers.onSplit(caret.from);
    }
    // Bold and italic would add tags inside the line.
    if (event.inputType.startsWith("format")) event.preventDefault();
  }, { signal });

  line.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const caret = caretIn(line);
    if (!caret) return;
    const length = textOf().length;
    if (event.key === "Backspace" && caret.from === 0 && caret.to === 0) {
      event.preventDefault();
      if (length) handlers.onJoinUp();
      else handlers.onRemove();
    } else if (event.key === "Delete" && caret.from === length && caret.to === length) {
      event.preventDefault();
      handlers.onJoinDown();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const direction = event.key === "ArrowUp" ? -1 : 1;
      if (event.altKey) {
        event.preventDefault();
        handlers.onMove(direction);
        return;
      }
      if (event.shiftKey || event.ctrlKey || event.metaKey) return;
      const { edge, x } = isAtEdge(line, direction);
      if (!edge) return;
      event.preventDefault();
      handlers.onWalk(direction, x);
    }
  }, { signal });

  line.addEventListener("paste", (event) => {
    const lines = (event.clipboardData?.getData("text/plain") ?? "").split(/\r?\n/).map((text) => text.replace(/\s+/g, " ").trim()).filter(Boolean);
    const caret = caretIn(line);
    if (lines.length < 2 || !caret) return;
    event.preventDefault();
    handlers.onPasteLines(caret.from, caret.to, lines);
  }, { signal });

  return () => stop.abort();
}

/** Puts the caret into another line at the same horizontal place, the way it works in a word processor. */
export function walkTo(line: HTMLElement, direction: -1 | 1, x: number) {
  const box = line.getBoundingClientRect();
  const y = direction === 1 ? box.top + 12 : box.bottom - 12;
  line.focus({ preventScroll: true });
  const at = document.caretPositionFromPoint?.(Math.min(box.right - 2, Math.max(box.left + 2, x)), y);
  putCaret(line, at && line.contains(at.offsetNode) ? at.offset : direction === 1 ? 0 : (line.textContent?.length ?? 0));
  line.scrollIntoView({ block: "nearest" });
}
