"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent } from "react";
import { marksOnPage, type Desk, type DeskAction } from "@/lib/desk/state";
import { putCaret, walkTo, type LineHandlers } from "@/lib/desk/typing";
import { changedPart } from "@/lib/desk/shift";
import { handText } from "@/lib/marks/hand-text";
import { Proof, type ProofMark } from "@/lib/motion/proof";
import type { Mark } from "@/lib/review";
import type { Block } from "@/lib/sheet/types";
import { Line } from "./line";
import { Slip } from "./slip";

interface Props {
  desk: Desk;
  dispatch: Dispatch<DeskAction>;
  onActive: (block: string) => void;
}

type CaretWish = { block: string; step: 0 | 1; at: number };

const toProof = (mark: Mark): ProofMark => ({ id: mark.id, shape: mark.shape, anchors: mark.anchors, loop: mark.shape === "strike" && !mark.anchors.some((anchor) => anchor.insert) });
/** Editors write dots under words that stay after all. */
const toStet = (mark: Mark): ProofMark => ({ id: `stet ${mark.id}`, shape: "stet", anchors: mark.anchors.slice(0, 1), loop: false });

/** The résumé on paper, with the editor's marks on it. Every line can be typed in. */
export function PageSheet({ desk, dispatch, onActive }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const proof = useRef<Proof | null>(null);
  const caret = useRef<CaretWish | null>(null);
  const shown = useRef(desk.sheet);
  const lastOpen = useRef<{ id: string; index: number } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const { marks, left } = useMemo(() => marksOnPage(desk), [desk]);
  const { blocks } = desk.sheet;

  useLayoutEffect(() => {
    if (!root.current) return;
    const created = new Proof(root.current, { covered: 72, onBusy: setDrawing });
    proof.current = created;
    return () => {
      created.destroy();
      proof.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    proof.current?.setMarks([...marks.map(toProof), ...left.map(toStet)]);
    proof.current?.setOpen(desk.open);
  }, [marks, left, desk.open]);

  // New words from a suggestion are shown in wet ink. What the visitor types is already theirs.
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = desk.sheet;
    if (before === desk.sheet || desk.typing) return;
    const old = new Map(before.blocks.map((block) => [block.id, block.text]));
    for (const { id, text } of desk.sheet.blocks) {
      const was = old.get(id) ?? "";
      if (was === text) continue;
      const { from, newEnd } = changedPart(was, text);
      proof.current?.ink(id, from, newEnd);
    }
  }, [desk.sheet, desk.typing]);

  // After a line was split or joined, the caret goes where a word processor would put it.
  useLayoutEffect(() => {
    const wish = caret.current;
    caret.current = null;
    if (!wish) return;
    const line = lineAt(wish.block, wish.step);
    if (line) putCaret(line, wish.at);
  }, [desk.sheet]);

  // The open note must be in view, also when it was opened with "next note".
  useEffect(() => {
    if (!desk.open) return;
    const note = root.current?.querySelector(`[data-note="${CSS.escape(desk.open)}"]`);
    note?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [desk.open]);

  // The button that had the focus may be gone now. Then the keyboard goes on with the open note, or with the next one.
  useEffect(() => {
    const before = lastOpen.current;
    lastOpen.current = desk.open ? { id: desk.open, index: marks.findIndex((mark) => mark.id === desk.open) } : null;
    if (document.activeElement !== document.body) return;
    const part = (id: string | undefined, selector: string) => (id ? root.current?.querySelector<HTMLElement>(`[data-note="${CSS.escape(id)}"] ${selector}`) : null);
    const next = desk.open ? part(desk.open, ".slip") : before && (part(before.id, ".note-hand") ?? part(marks[Math.min(before.index, marks.length - 1)]?.id, ".note-hand"));
    next?.focus({ preventScroll: true });
  }, [desk.open, marks]);

  function lineAt(id: string, step: -1 | 0 | 1): HTMLElement | null {
    const lines = [...(root.current?.querySelectorAll<HTMLElement>("[data-block]") ?? [])];
    return lines[lines.findIndex((line) => line.dataset.block === id) + step] ?? null;
  }

  function handlersFor(block: Block, index: number): LineHandlers {
    const now = () => new Date();
    const join = (target: Block | undefined, above: Block | undefined) => {
      if (!target || !above || above.role === "heading") return;
      caret.current = { block: above.id, step: 0, at: above.text.trimEnd().length + (above.text ? 1 : 0) };
      dispatch({ type: "join", block: target.id, now: now() });
    };
    return {
      onType: (text) => dispatch({ type: "type", block: block.id, text }),
      onSplit: (at) => {
        caret.current = { block: block.id, step: 1, at: 0 };
        dispatch({ type: "change", edits: [{ type: "split", block: block.id, at }], now: now() });
      },
      onJoinUp: () => join(block, blocks[index - 1]),
      onJoinDown: () => join(blocks[index + 1], block),
      onRemove: () => {
        if (index > 0) caret.current = { block: blocks[index - 1].id, step: 0, at: blocks[index - 1].text.length };
        dispatch({ type: "change", edits: [{ type: "remove", block: block.id }], now: now() });
      },
      onPasteLines: (from, to, lines) => {
        const [first, ...rest] = lines;
        const texts = [block.text.slice(0, from) + first, ...rest];
        texts[texts.length - 1] += block.text.slice(to);
        const role = block.role === "bullet" ? "bullet" : "text";
        dispatch({
          type: "change",
          edits: [
            { type: "replace", block: block.id, from: 0, to: block.text.length, text: texts[0] },
            ...texts.slice(1).reverse().map((text) => ({ type: "insert" as const, after: block.id, block: { role, text: text.replace(/^[•*–-]\s*/, "") } as Omit<Block, "id"> })),
          ],
          now: now(),
        });
      },
      onMove: (direction) => {
        caret.current = { block: block.id, step: 0, at: 0 };
        dispatch({ type: "nudge", block: block.id, direction, now: now() });
      },
      onWalk: (direction, x) => {
        const next = lineAt(block.id, direction);
        if (next) walkTo(next, direction, x);
      },
    };
  }

  function openAt(event: MouseEvent) {
    // Notes are buttons and handle their own clicks.
    if ((event.target as Element).closest(".note")) return;
    const found = proof.current?.markAt(event.clientX, event.clientY) ?? null;
    if (found?.startsWith("stet ")) dispatch({ type: "restore", mark: found.slice(5) });
    else dispatch({ type: "open", mark: found });
  }

  // Praise is not something to work through, so it is not counted.
  const toDo = marks.filter((mark) => mark.tone !== "good");

  function step(from: Mark, direction: -1 | 1) {
    const next = toDo[(toDo.indexOf(from) + direction + toDo.length) % toDo.length];
    dispatch({ type: "open", mark: next.id });
  }

  const notesAfter = new Map<string, Mark[]>();
  for (const mark of marks) {
    const last = mark.anchors.at(-1)?.block ?? "";
    notesAfter.set(last, [...(notesAfter.get(last) ?? []), mark]);
  }
  const inserts = marks.flatMap((mark) => mark.anchors.flatMap(({ block, insert }, part) => (insert ? [{ mark: mark.id, block, part, words: handText(insert) }] : [])));
  const roomy = new Set(inserts.map(({ block }) => block));

  const note = (mark: Mark) => (
    <div key={mark.id} className="note" data-note={mark.id} data-open={mark.id === desk.open || undefined} data-tone={mark.tone}>
      <button type="button" className="note-hand" aria-expanded={mark.id === desk.open} onClick={() => dispatch({ type: "open", mark: mark.id === desk.open ? null : mark.id })}>
        <span data-written>{handText(mark.note)}</span>
      </button>
      {mark.id === desk.open && (
        <Slip
          mark={mark}
          place={{ index: toDo.indexOf(mark), total: toDo.length }}
          onUse={(choice) => dispatch({ type: "accept", mark: mark.id, choice, now: new Date() })}
          onFill={(text) => dispatch({ type: "fill", mark: mark.id, text, now: new Date() })}
          onLeave={() => dispatch({ type: "leave", mark: mark.id })}
          onClose={() => dispatch({ type: "open", mark: null })}
          onStep={(direction) => step(mark, direction)}
        />
      )}
    </div>
  );

  return (
    <div ref={root} className="page" onClick={openAt}>
      {drawing && (
        <button type="button" className="text-button page-hurry" onClick={() => proof.current?.finish()}>
          Show every mark now
        </button>
      )}
      {notesAfter.get("")?.map(note)}
      {blocks.map((block, index) => (
        <Fragment key={block.id}>
          <Line block={block} hasInsert={roomy.has(block.id)} handlers={handlersFor(block, index)} onFocus={() => onActive(block.id)} />
          {notesAfter.get(block.id)?.map(note)}
        </Fragment>
      ))}
      {inserts.map(({ mark, part, words }) => (
        <span key={`${mark} ${part}`} className="insert" data-insert={mark} data-part={part} aria-hidden="true">
          {words}
        </span>
      ))}
    </div>
  );
}
