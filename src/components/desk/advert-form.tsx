"use client";

import { useState, type Dispatch, type FormEvent } from "react";
import type { Desk, DeskAction } from "@/lib/desk/state";
import { isAdvert } from "@/lib/review/advert";
import { FitReport } from "./fit-report";

/** The fifth score only exists for one job at a time, so it needs the advert of that job. */
export function AdvertForm({ desk, dispatch }: { desk: Desk; dispatch: Dispatch<DeskAction> }) {
  const [open, setOpen] = useState(false);
  const [short, setShort] = useState(false);
  const { fit } = desk.review;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const advert = String(new FormData(event.currentTarget).get("advert") ?? "");
    if (!isAdvert(advert)) return setShort(true);
    setShort(false);
    setOpen(false);
    dispatch({ type: "judge", advert, now: new Date() });
  }

  return (
    <div className="advert" id="advert">
      {fit && !open && <FitReport report={fit} />}
      {!open && (
        <button type="button" className="text-button" onClick={() => setOpen(true)}>
          {fit ? "Change the advert" : "Compare it with a job advert"}
        </button>
      )}
      {!open && fit && (
        <button type="button" className="text-button" onClick={() => dispatch({ type: "judge", advert: "", now: new Date() })}>
          Remove it
        </button>
      )}
      {!open && !fit && <p>The fifth score, fit to the job, needs the text of the advert.</p>}
      {open && (
        <form onSubmit={submit}>
          <label htmlFor="advert-text">Paste the job advert</label>
          <textarea id="advert-text" name="advert" defaultValue={desk.advert} autoFocus rows={8} aria-describedby={short ? "advert-short" : undefined} />
          {short && (
            <p id="advert-short" role="alert">
              That is too short to compare. Paste the whole advert, with the list of what they ask for.
            </p>
          )}
          <button type="submit" className="button">
            Compare
          </button>{" "}
          <button type="button" className="text-button" onClick={() => setOpen(false)}>
            Not now
          </button>
        </form>
      )}
    </div>
  );
}
