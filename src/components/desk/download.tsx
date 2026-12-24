"use client";

import { useState, type Dispatch } from "react";
import { Icon } from "@/components/icons";
import { marksOnPage, type Desk, type DeskAction } from "@/lib/desk/state";
import { STYLE_IDS, STYLES, type StyleId } from "@/lib/export/styles";
import type { FileKind } from "@/lib/export/save";

interface Props {
  desk: Desk;
  dispatch: Dispatch<DeskAction>;
  pages: number;
  styleId: StyleId;
  onStyle: (style: StyleId) => void;
  onShowMarks: () => void;
}

type State = { kind: FileKind | "copy"; at: "working" | "done" } | { kind: FileKind | "copy"; at: "failed"; message: string } | null;

const FILES: { kind: FileKind; name: string; about: string }[] = [
  { kind: "docx", name: "Word file", about: "To change later, or when a form asks for .docx" },
  { kind: "marked", name: "Marked-up copy", about: "A PDF with my notes, for a friend or a mentor" },
  { kind: "markdown", name: "Markdown", about: "Plain text for forms and profiles" },
];

/** Pick a look, take the file. */
export function Download({ desk, dispatch, pages, styleId, onStyle, onShowMarks }: Props) {
  const [state, setState] = useState<State>(null);
  const { marks } = marksOnPage(desk);
  const blanks = marks.filter((mark) => mark.rule === "blank");

  async function take(kind: FileKind | "copy") {
    setState({ kind, at: "working" });
    try {
      const { fileNameFor, handOver, makeFile } = await import("@/lib/export/save");
      if (kind === "copy") await navigator.clipboard.writeText(await (await makeFile("markdown", desk.sheet, STYLES[styleId], [])).text());
      else handOver(await makeFile(kind, desk.sheet, STYLES[styleId], marks), fileNameFor(desk.sheet, kind));
      setState({ kind, at: "done" });
    } catch (caught) {
      const letters = caught instanceof Error && "letters" in caught ? String(caught.letters) : null;
      setState({
        kind,
        at: "failed",
        message: letters
          ? `The PDF fonts do not have these letters: ${letters}. Take the Word file, it can show every script.`
          : kind === "copy"
            ? "The browser did not allow copying. Download the Markdown file instead."
            : "The file could not be made. Check your connection and try again.",
      });
    }
  }

  const label = (kind: FileKind | "copy", text: string) => (state?.kind !== kind || state.at === "failed" ? text : state.at === "working" ? "One moment" : kind === "copy" ? "Copied" : "Saved");

  return (
    <div className="download">
      <h1>{pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : "Clean copy"}</h1>
      {blanks.length > 0 ? (
        <p className="download-warning" role="status">
          {blanks.length === 1 ? "One blank is" : `${blanks.length} blanks are`} still open: {[...new Set(blanks.map((mark) => mark.quote))].slice(0, 3).join(", ")}.{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              onShowMarks();
              dispatch({ type: "open", mark: blanks[0].id });
            }}
          >
            Fill {blanks.length === 1 ? "it" : "them"} in first
          </button>
        </p>
      ) : (
        <p>One column, real text and headings that machines know. The PDF looks exactly like this.</p>
      )}

      <fieldset className="styles">
        <legend>How it looks</legend>
        {STYLE_IDS.map((id) => (
          <label key={id} data-style={id}>
            <input type="radio" name="style" value={id} checked={styleId === id} onChange={() => onStyle(id)} />
            <strong>{STYLES[id].name}</strong>
            <span>{STYLES[id].about}</span>
          </label>
        ))}
      </fieldset>

      <button type="button" className="button is-wide" onClick={() => void take("pdf")} disabled={state?.at === "working"}>
        <Icon name={state?.kind === "pdf" && state.at === "done" ? "tick" : "download"} /> {label("pdf", "Download the PDF")}
      </button>
      <ul className="files">
        {FILES.map(({ kind, name, about }) => (
          <li key={kind}>
            <button type="button" className="text-button" onClick={() => void take(kind)} disabled={state?.at === "working"}>
              {label(kind, name)}
            </button>
            <span>{about}</span>
          </li>
        ))}
        <li>
          <button type="button" className="text-button" onClick={() => void take("copy")} disabled={state?.at === "working"}>
            {label("copy", "Copy as Markdown")}
          </button>
          <span>Straight to the clipboard</span>
        </li>
      </ul>
      <p role="status" className="download-state">
        {state?.at === "failed" ? state.message : ""}
      </p>
    </div>
  );
}
