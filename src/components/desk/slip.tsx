"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import type { Mark } from "@/lib/review";

interface Props {
  mark: Mark;
  onUse: (choice: number) => void;
  onFill: (text: string) => void;
  onLeave: () => void;
  onClose: () => void;
  onStep: (direction: -1 | 1) => void;
  place: { index: number; total: number };
}

/** The open note: which words, why, and what to write instead. */
export function Slip({ mark, onUse, onFill, onLeave, onClose, onStep, place }: Props) {
  const title = useId();
  const isBlank = mark.rule === "blank";
  return (
    <section className="slip" tabIndex={-1} aria-labelledby={title} onKeyDown={(event) => event.key === "Escape" && onClose()}>
      <header className="slip-head">
        <h3 id={title}>{mark.title}</h3>
        <button type="button" className="slip-close" onClick={onClose} aria-label="Close this note">
          <Icon name="close" />
        </button>
      </header>
      {mark.quote && !isBlank && <p className="slip-quote">“{shorten(mark.quote)}”</p>}
      <p>{mark.why}</p>
      {mark.question && <p className="slip-question">{mark.question}</p>}
      {isBlank && <Fill key={mark.id} blank={mark.quote} onFill={onFill} />}
      {mark.choices.length > 0 && (
        <ul className="slip-choices">
          {mark.choices.map((choice, index) => (
            <li key={`${choice.label}-${index}`}>
              <button type="button" onClick={() => onUse(index)} disabled={!choice.edits.length}>
                {showsLabel(choice.label, choice.result) && <strong>{choice.label}</strong>}
                {choice.result && <span>{choice.result}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <footer className="slip-foot">
        {mark.tone !== "good" && !isBlank && (
          <button type="button" className="text-button" onClick={onLeave}>
            Leave it as it is
          </button>
        )}
        {place.total > 1 && place.index >= 0 && (
          <span className="slip-steps">
            <button type="button" onClick={() => onStep(-1)} aria-label="Note before this one">
              <Icon name="left" />
            </button>
            <span>
              {place.index + 1} of {place.total}
            </span>
            <button type="button" onClick={() => onStep(1)} aria-label="Next note">
              <Icon name="right" />
            </button>
          </span>
        )}
      </footer>
    </section>
  );
}

const shorten = (text: string) => (text.length > 110 ? `${text.slice(0, 100).trimEnd()}…` : text);

/** "Use this" says nothing next to the new line itself. "Remove 5 lines" does. */
const showsLabel = (label: string, result?: string) => !result || (label !== "Use this" && !result.startsWith(label));

/** The visitor types what only they can know. */
function Fill({ blank, onFill }: { blank: string; onFill: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.current?.value.trim();
    if (text) onFill(text);
  }
  return (
    <form className="slip-fill" onSubmit={submit}>
      <input ref={input} aria-label={`Your answer for ${blank}`} autoComplete="off" enterKeyHint="done" maxLength={120} />
      <button type="submit">Write it in</button>
    </form>
  );
}
