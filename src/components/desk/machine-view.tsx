"use client";

import { useMemo, useState } from "react";
import { columnByColumn, mapPages, readingPath, straightAcross } from "@/lib/desk/machine";
import type { ReadDocument } from "@/lib/documents/read-document";

const REASON: Record<ReadDocument["kind"], string> = {
  pdf: "",
  docx: "A Word file has no fixed page. Programs read it from the first paragraph to the last.",
  text: "This is plain text, so there is no layout that could get in the way.",
};

/** The uploaded file as software sees it: text in some order. In a design with columns, that order is often wrong. */
export function MachineView({ document, headerOnly }: { document: ReadDocument; headerOnly: string[] }) {
  const { multiColumn } = document.signals;
  const [across, setAcross] = useState(multiColumn);
  const [round, setRound] = useState(0);
  const pages = useMemo(() => mapPages(document), [document]);
  const rows = useMemo(() => (across ? straightAcross(document) : columnByColumn(document)), [across, document]);

  return (
    <div className="machine">
      <header className="machine-head">
        <h2>{across && multiColumn ? "Read straight across, this is what is left" : "This is the order it is read in"}</h2>
        <p>
          {multiColumn
            ? "Your page has two columns. Careful programs read one after the other. Simple ones go straight across both, and mix the lines."
            : document.kind === "pdf"
              ? "One column, top to bottom. That is the easiest page to read, for people too."
              : REASON[document.kind]}
        </p>
        <div className="machine-choices">
          {multiColumn && document.kind === "pdf" && (
            <>
              <button type="button" aria-pressed={across} onClick={() => setAcross(true)}>
                Straight across
              </button>
              <button type="button" aria-pressed={!across} onClick={() => setAcross(false)}>
                Column by column
              </button>
            </>
          )}
          {pages.length > 0 && (
            <button type="button" onClick={() => setRound(round + 1)}>
              Read it again
            </button>
          )}
        </div>
      </header>

      <div className="machine-body" data-map={pages.length > 0 || undefined}>
        {pages.length > 0 && (
          <div className="machine-map" aria-hidden="true">
            {pages.map((page, index) => (
              <svg key={page.number} viewBox={`0 0 ${page.width} ${page.height}`}>
                <path key={`${across}-${round}`} d={readingPath(rows, page.number)} pathLength={1} style={{ animationDelay: `${0.3 + index * 3.6}s` }} />
                {page.lines.map((line, place) => (
                  <text key={place} x={line.x} y={line.y} fontSize={line.size} fontWeight={line.bold ? 700 : 400} textLength={Math.max(1, line.right - line.x)} lengthAdjust="spacingAndGlyphs">
                    {line.text}
                  </text>
                ))}
              </svg>
            ))}
          </div>
        )}
        <ol className="machine-text" aria-label="The text in the order it is read">
          {headerOnly.map((line) => (
            <li key={`header-${line}`} className="is-hidden-text">
              {line} <em>only in the Word header, where many programs do not look</em>
            </li>
          ))}
          {rows.map(({ parts }, index) => (
            <li key={index} data-mixed={parts.length > 1 || undefined}>
              {parts.map((part, place) => (
                <span key={place}>{part.text}</span>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
