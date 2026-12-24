"use client";

import type { Dispatch } from "react";
import { Icon } from "@/components/icons";
import type { DeskAction } from "@/lib/desk/state";
import type { Mark } from "@/lib/review";

interface Props {
  marks: Mark[];
  open: string | null;
  later: number;
  dispatch: Dispatch<DeskAction>;
}

/** On a phone the notes are far apart, so a bar at the bottom walks from one to the next. */
export function NextNote({ marks, open, later, dispatch }: Props) {
  if (open) return null;
  const todo = marks.filter((mark) => mark.tone !== "good");
  if (!todo.length && !later) return null;
  return (
    <div className="next-note">
      <button type="button" onClick={() => (todo.length ? dispatch({ type: "open", mark: todo[0].id }) : dispatch({ type: "nextPass" }))}>
        <span>{todo.length ? `${todo.length} ${todo.length === 1 ? "note" : "notes"} to look at` : `${later} smaller ${later === 1 ? "note" : "notes"}`}</span>
        <strong>
          {todo.length ? "First note" : "Show them"} <Icon name="right" />
        </strong>
      </button>
    </div>
  );
}
