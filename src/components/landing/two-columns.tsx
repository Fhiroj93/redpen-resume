"use client";

import { useEffect, useRef } from "react";
import { Reading } from "@/lib/motion/reading";

const ROWS = [
  ["Skills", "Experience"],
  ["Java, Python", "Intern, Kaveri Software"],
  ["SQL, Excel", "Tested the billing screens"],
  ["Languages", "Education"],
  ["Telugu, Hindi", "B.Tech, 2025"],
  ["English", "CGPA 8.1"],
] as const;
const HEADINGS = new Set([0, 3]);

/** The graphite section: what can happen to two columns when a program reads straight across them. */
export function TwoColumns() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!root.current) return;
    const reading = new Reading(root.current);
    return () => reading.destroy();
  }, []);

  return (
    <section ref={root} className="reading" aria-labelledby="reading-title">
      <div className="reading-track" data-track>
        <div className="reading-stage" data-stage>
          <div className="reading-cursor" data-cursor aria-hidden="true" />
          <h2 id="reading-title">
            <span>A machine reads it first.</span> <span>Then a person.</span>
          </h2>
          <div className="reading-sheet" role="img" aria-label="A résumé in two columns: skills and languages on the left, experience and education on the right.">
            {ROWS.map(([left, right], index) => (
              <p key={left} data-row data-heading={HEADINGS.has(index) ? "" : undefined}>
                <span data-cell>{left}</span>
                <span data-cell>{right}</span>
              </p>
            ))}
          </div>
          <div className="reading-result">
            <h3>What can come out</h3>
            <ul>
              {ROWS.map(([left, right]) => (
                <li key={left}>
                  <span data-copy>{left}</span> <span data-copy>{right}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="reading-text">
        <p>Programs that sort applications turn your file into plain text first. Some of them read straight across the page, so two columns come out mixed. Others cope well. Nobody outside the company knows which one you will meet, so one column is the safe choice.</p>
        <p>Redpen shows you the text that comes out of your own file. Every copy you download here has one column.</p>
      </div>
    </section>
  );
}
