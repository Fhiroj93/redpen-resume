"use client";

import type { Dispatch, MouseEvent } from "react";
import { Icon } from "@/components/icons";
import type { Desk, DeskAction } from "@/lib/desk/state";
import { KIND_NAMES, ROLE_NAMES, type Block, type BlockRole } from "@/lib/sheet/types";
import type { SectionKind } from "@/lib/resume/headings";
import { report, type Assistant } from "./use-assistant";

interface Props {
  line: Block;
  desk: Desk;
  dispatch: Dispatch<DeskAction>;
  onDone: () => void;
  assistant: Assistant;
  onConnect: () => void;
}

const ROLES = Object.entries(ROLE_NAMES) as [BlockRole, string][];
/** Names, dates and places are facts. There is nothing to rewrite. */
const WRITTEN = new Set<BlockRole>(["bullet", "text", "title"]);
const KINDS = Object.entries(KIND_NAMES) as [SectionKind, string][];

/** The reader sometimes takes a line for something else. Here people can say what it is, move it, join it or cut it. */
export function LineTools({ line, desk, dispatch, onDone, assistant, onConnect }: Props) {
  const index = desk.sheet.blocks.findIndex((block) => block.id === line.id);
  const change = (action: DeskAction) => dispatch(action);
  const { work, provider } = assistant;
  const isWriting = work.state === "busy" && work.what === "line";
  // The caret stays in the line while its buttons are used.
  const keepCaret = (event: MouseEvent) => event.preventDefault();

  return (
    <div className="line-tools" role="toolbar" aria-label="Tools for the line you are editing">
      <label>
        <span>This line is</span>
        <select value={line.role} onChange={(event) => change({ type: "change", edits: [{ type: "role", block: line.id, role: event.target.value as BlockRole }], now: new Date() })}>
          {ROLES.map(([role, name]) => (
            <option key={role} value={role}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {line.role === "heading" && (
        <label>
          <span>about</span>
          <select value={line.kind ?? "other"} onChange={(event) => change({ type: "change", edits: [{ type: "role", block: line.id, role: "heading", kind: event.target.value as SectionKind }], now: new Date() })}>
            {KINDS.map(([kind, name]) => (
              <option key={kind} value={kind}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <span className="line-tools-buttons" onMouseDown={keepCaret}>
        <button type="button" onClick={() => change({ type: "nudge", block: line.id, direction: -1, now: new Date() })} disabled={index <= 0} aria-label="Move the line up">
          <Icon name="up" />
        </button>
        <button type="button" onClick={() => change({ type: "nudge", block: line.id, direction: 1, now: new Date() })} disabled={index === desk.sheet.blocks.length - 1} aria-label="Move the line down">
          <Icon name="down" />
        </button>
        <button type="button" onClick={() => change({ type: "join", block: line.id, now: new Date() })} disabled={index <= 0 || desk.sheet.blocks[index - 1]?.role === "heading"}>
          Join to the line above
        </button>
        <button
          type="button"
          onClick={() => {
            change({ type: "change", edits: [{ type: "remove", block: line.id }], now: new Date() });
            onDone();
          }}
        >
          {line.role === "heading" ? "Cut this section" : "Cut this line"}
        </button>
        {WRITTEN.has(line.role) && line.text.trim().length > 12 && !isWriting && (
          <button type="button" onClick={() => (provider ? assistant.rewrite(line) : onConnect())} disabled={work.state === "busy"}>
            Rewrite this line {provider ? `with ${provider}` : "with AI"}
          </button>
        )}
        {isWriting && (
          <button type="button" onClick={assistant.stop}>
            Writing. Stop?
          </button>
        )}
        {/* On a phone the panel with the full report is far below this line. */}
        {(work.state === "failed" || (work.state === "done" && work.what === "line" && !work.found)) && <span className="line-tools-report">{report(work)}</span>}
      </span>
      <button type="button" className="line-tools-close" onClick={onDone} aria-label="Close the line tools">
        <Icon name="close" />
      </button>
    </div>
  );
}
