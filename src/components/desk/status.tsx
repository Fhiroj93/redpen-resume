"use client";

import type { Dispatch } from "react";
import type { Desk, DeskAction } from "@/lib/desk/state";
import type { Mark, Profile } from "@/lib/review";
import { LEVEL_NAMES, REGION_NAMES } from "@/lib/review/profile";

interface Props {
  desk: Desk;
  marks: Mark[];
  later: number;
  dispatch: Dispatch<DeskAction>;
}

/** What is left to do, and for whom the page is judged. */
export function Status({ desk, marks, later, dispatch }: Props) {
  const open = marks.filter((mark) => mark.tone !== "good").length;
  const { profile, english, language } = desk.review;
  const judge = (next: Partial<Profile>) => dispatch({ type: "judge", profile: next, now: new Date() });

  return (
    <div className="status">
      <h1 aria-live="polite">{open ? `${open} ${open === 1 ? "note" : "notes"}` : later ? "First pass done" : "Nothing more to mark"}</h1>
      {open > 0 && <p>Open one to see why, or type anywhere on the page.{later > 0 && (later === 1 ? " 1 smaller one comes later." : ` ${later} smaller ones come later.`)}</p>}
      {!open && later > 0 && (
        <>
          <p>Well done. Now I look at the smaller things.</p>
          <button type="button" className="button" onClick={() => dispatch({ type: "nextPass" })}>
            Show {later} more {later === 1 ? "note" : "notes"}
          </button>
        </>
      )}
      {!open && !later && <p>Read it aloud once, then send it.</p>}
      {!english && <p>This page looks like it is in {language}. My rules for wording and spelling only know English, so I left them out. Everything else is checked.</p>}
      <p className="status-profile">
        I read this as{" "}
        <select aria-label="Whose résumé is this?" value={profile.level} onChange={(event) => judge({ level: event.target.value as Profile["level"] })}>
          {Object.entries(LEVEL_NAMES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>{" "}
        looking for work in{" "}
        <select aria-label="Where are you looking for work?" value={profile.region} onChange={(event) => judge({ region: event.target.value as Profile["region"] })}>
          {Object.entries(REGION_NAMES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        .
      </p>
    </div>
  );
}
