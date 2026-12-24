"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { listenToLine, type LineHandlers } from "@/lib/desk/typing";
import { ROLE_NAMES, type Block } from "@/lib/sheet/types";

interface Props {
  block: Block;
  hasInsert: boolean;
  handlers: LineHandlers;
  onFocus: () => void;
}

/** One line of the résumé. The browser owns its text while someone types, so the caret never jumps. */
export function Line({ block, hasInsert, handlers, onFocus }: Props) {
  const element = useRef<HTMLParagraphElement>(null);
  const latest = useRef(handlers);

  useLayoutEffect(() => {
    latest.current = handlers;
    const line = element.current;
    // Only changes that come from somewhere else are written into the page.
    if (line && line.textContent !== block.text) line.textContent = block.text;
  });

  useEffect(() => {
    if (!element.current) return;
    return listenToLine(element.current, {
      onType: (text) => latest.current.onType(text),
      onSplit: (at) => latest.current.onSplit(at),
      onJoinUp: () => latest.current.onJoinUp(),
      onJoinDown: () => latest.current.onJoinDown(),
      onRemove: () => latest.current.onRemove(),
      onPasteLines: (from, to, lines) => latest.current.onPasteLines(from, to, lines),
      onMove: (direction) => latest.current.onMove(direction),
      onWalk: (direction, x) => latest.current.onWalk(direction, x),
    });
  }, []);

  return (
    <p
      ref={element}
      className="line"
      data-block={block.id}
      data-role={block.role}
      data-roomy={hasInsert || undefined}
      role="textbox"
      aria-label={ROLE_NAMES[block.role]}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      onFocus={onFocus}
    />
  );
}
