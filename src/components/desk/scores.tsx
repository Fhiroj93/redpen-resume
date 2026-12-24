"use client";

import { useEffect, useRef, type Dispatch } from "react";
import type { Desk, DeskAction } from "@/lib/desk/state";
import { countTo } from "@/lib/motion/ink";
import { SCORE_IDS, SCORE_NAMES, type Review, type Score, type ScoreId } from "@/lib/review";
import { seeded } from "@/lib/marks/random";
import { outline, press } from "@/lib/marks/stroke";
import { AdvertForm } from "./advert-form";

const SHORT_NAMES: Record<ScoreId, string> = { machine: "Machine", writing: "Writing", skills: "Skills", experience: "Work", fit: "Job" };
const LENGTH = 320;

/** A line pulled along a ruler. The same score always gets the same line. */
function ruled(name: string, width: number): string {
  const points = Array.from({ length: 33 }, (_, step) => ({ x: 3 + (step / 32) * (LENGTH - 6), y: 8 + Math.sin((step / 32) * Math.PI) * -0.8 }));
  return outline(press(points, seeded(name), { width, start: 0.8, end: 0.7, release: 14, sway: 0.12 }));
}

/** Graphite is what the page has. Red is what the editor still wants. */
function ScoreLine({ id, value }: { id: ScoreId; value: number }) {
  return (
    <svg className="score-line" viewBox={`0 0 ${LENGTH} 16`} preserveAspectRatio="none" aria-hidden="true" style={{ "--share": `${value}%` } as React.CSSProperties}>
      <path className="score-lost" d={ruled(`${id}-lost`, 2.6)} />
      <path className="score-have" d={ruled(`${id}-have`, 7)} />
    </svg>
  );
}

function Counted({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  useEffect(() => (element.current ? countTo(element.current, value) : undefined), [value]);
  return <span ref={element} className="score-number" />;
}

function ScoreRow({ score }: { score: Score }) {
  const { id, value, checks, later } = score;
  if (value === null) return null;
  return (
    <details className="score" name="score" id={`score-${id}`}>
      <summary>
        <span className="score-name">{SCORE_NAMES[id]}</span>
        <Counted value={value} />
        <ScoreLine id={id} value={value} />
        <span className="sr-only">of 100. Open to see the checks.</span>
      </summary>
      {later !== undefined && <p className="score-later">It will be {later} in the copy you download here, because that has one column and no tables.</p>}
      <ul className="checks">
        {checks.map((check) => (
          <li key={check.id} data-full={check.got === check.max || undefined}>
            <span className="check-points">
              {check.got}
              <span> / {check.max}</span>
            </span>
            <span>
              <strong>{check.title}</strong> {check.detail}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Scores({ desk, dispatch }: { desk: Desk; dispatch: Dispatch<DeskAction> }) {
  const { scores, english } = desk.review;
  return (
    <div className="scores">
      <h2 className="sr-only">Five scores</h2>
      <p className="score-honest">Our estimates. Every employer’s software works differently, and most résumés are read by a person.</p>
      {SCORE_IDS.map((id) => (scores[id].value === null ? null : <ScoreRow key={id} score={scores[id]} />))}
      {!english && <p className="score-later">There is no score for the writing, because I only know the rules of English.</p>}
      <AdvertForm desk={desk} dispatch={dispatch} />
    </div>
  );
}

/** The five numbers in one row, for screens without room for a second column. */
export function ScoreStrip({ review }: { review: Review }) {
  return (
    <ul className="score-strip" aria-label="Scores">
      {SCORE_IDS.map((id) => {
        const { value } = review.scores[id];
        return (
          <li key={id}>
            <a href={value === null && id === "fit" ? "#advert" : `#score-${id}`}>
              {value === null ? <span className="score-number">{id === "fit" ? "+" : "-"}</span> : <Counted value={value} />}
              {value !== null && <ScoreLine id={id} value={value} />}
              <span>{SHORT_NAMES[id]}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
