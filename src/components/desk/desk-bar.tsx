"use client";

import type { Dispatch } from "react";
import { Icon } from "@/components/icons";
import type { Desk, DeskAction } from "@/lib/desk/state";
import type { Block } from "@/lib/sheet/types";
import { LineTools } from "./line-tools";
import type { Assistant } from "./use-assistant";

export type View = "marked" | "clean" | "machine";
const VIEWS: { id: View; long: string; short: string }[] = [
  { id: "marked", long: "Marked up", short: "Marks" },
  { id: "clean", long: "Clean copy", short: "Clean" },
  { id: "machine", long: "As a machine reads it", short: "Machine" },
];

interface Props {
  desk: Desk;
  dispatch: Dispatch<DeskAction>;
  view: View;
  onView: (view: View) => void;
  line: Block | undefined;
  onLineDone: () => void;
  assistant: Assistant;
  /** The visitor wants to use the AI but has not connected one yet. */
  onConnect: () => void;
  onClose: () => void;
}

/** Stays at the top while the page scrolls: views, undo, download. While a line is being edited it shows the tools for that line. */
export function DeskBar({ desk, dispatch, view, onView, line, onLineDone, onClose, assistant, onConnect }: Props) {
  return (
    <div className="desk-bar">
      <div className="desk-bar-main">
        <p className="desk-file">
          <span>{desk.isSample ? "A sample. This person is invented." : desk.original.fileName}</span>
          <button type="button" className="text-button" onClick={onClose}>
            {desk.isSample ? "Use my résumé" : "Another file"}
          </button>
        </p>
        <div className="desk-views" role="group" aria-label="How to show the page">
          {VIEWS.map(({ id, long, short }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)}>
              <span className="is-long">{long}</span>
              <span className="is-short">{short}</span>
            </button>
          ))}
        </div>
        <div className="desk-steps">
          <button type="button" className="icon-button" onClick={() => dispatch({ type: "undo", now: new Date() })} disabled={!desk.past.length} aria-label="Undo">
            <Icon name="undo" />
          </button>
          <button type="button" className="icon-button is-redo" onClick={() => dispatch({ type: "redo", now: new Date() })} disabled={!desk.future.length} aria-label="Redo">
            <Icon name="redo" />
          </button>
          <button type="button" className="button is-small" onClick={() => onView("clean")}>
            Download
          </button>
        </div>
      </div>
      {line && view === "marked" && <LineTools line={line} desk={desk} dispatch={dispatch} onDone={onLineDone} assistant={assistant} onConnect={onConnect} />}
    </div>
  );
}
