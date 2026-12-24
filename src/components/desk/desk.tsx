"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { deskReducer, marksOnPage, type Desk as DeskState } from "@/lib/desk/state";
import type { StyleId } from "@/lib/export/styles";
import { AiPanel } from "./ai-panel";
import { CleanCopy } from "./clean-copy";
import { DeskBar, type View } from "./desk-bar";
import { Download } from "./download";
import { MachineSide } from "./machine-side";
import { MachineView } from "./machine-view";
import { NextNote } from "./next-note";
import { PageSheet } from "./page-sheet";
import { Scores, ScoreStrip } from "./scores";
import { Status } from "./status";
import { useAssistant } from "./use-assistant";

export interface DeskProps {
  initial: DeskState;
  onClose: () => void;
}

/** How long after the last letter the rules look at the page again. */
const RECHECK = 320;

/** The workspace: the page with its marks on the left, what the editor thinks of it on the right. */
export function Desk({ initial, onClose }: DeskProps) {
  const [desk, dispatch] = useReducer(deskReducer, initial);
  const [view, setView] = useState<View>("marked");
  const [active, setActive] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<StyleId>("book");
  const [pages, setPages] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const assistant = useAssistant(desk, dispatch);
  const root = useRef<HTMLElement>(null);
  const { marks, later } = marksOnPage(desk);
  const line = desk.sheet.blocks.find((block) => block.id === active);

  useEffect(() => {
    if (!desk.stale) return;
    const timer = setTimeout(() => dispatch({ type: "recheck", now: new Date() }), RECHECK);
    return () => clearTimeout(timer);
  }, [desk.stale, desk.sheet]);

  // The first thing after opening a file is the page itself, not the footer of the start screen.
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dispatch({ type: "open", mark: null });
      const isUndo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z";
      if (!isUndo || (event.target as Element).matches("input, textarea")) return;
      event.preventDefault();
      dispatch({ type: event.shiftKey ? "redo" : "undo", now: new Date() });
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // Nothing is stored, so a slip of the hand on "reload" would cost all the work.
  const hasWork = desk.past.length > 0 && !desk.isSample;
  useEffect(() => {
    if (!hasWork) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [hasWork]);

  return (
    <section ref={root} className="desk" id="content" tabIndex={-1} aria-label="Your résumé">
      <DeskBar desk={desk} dispatch={dispatch} view={view} onView={setView} line={line} onLineDone={() => setActive(null)} onClose={onClose} assistant={assistant} onConnect={() => setConnecting(true)} />
      {view === "marked" && <ScoreStrip review={desk.review} />}
      <div className="desk-body">
        <div className="paper on-sheet" data-view={view}>
          {view === "marked" && <PageSheet desk={desk} dispatch={dispatch} onActive={setActive} />}
          {view === "clean" && <CleanCopy sheet={desk.sheet} styleId={styleId} onPages={setPages} />}
          {view === "machine" && <MachineView document={desk.original} headerOnly={desk.source.headerOnly} />}
        </div>
        <aside className="desk-side" key={view} tabIndex={0} aria-label="What the editor thinks">
          {view === "marked" && (
            <>
              <Status desk={desk} marks={marks} later={later} dispatch={dispatch} />
              <Scores desk={desk} dispatch={dispatch} />
              <AiPanel assistant={assistant} isOpen={connecting} onOpen={setConnecting} />
            </>
          )}
          {view === "clean" && <Download desk={desk} dispatch={dispatch} pages={pages} styleId={styleId} onStyle={setStyleId} onShowMarks={() => setView("marked")} />}
          {view === "machine" && <MachineSide desk={desk} />}
        </aside>
      </div>
      {view === "marked" && <NextNote marks={marks} open={desk.open} later={later} dispatch={dispatch} />}
    </section>
  );
}
