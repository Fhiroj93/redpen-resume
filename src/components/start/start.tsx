"use client";

import { useEffect, useRef } from "react";
import type { ReadDocument } from "@/lib/documents/read-document";
import { Attention } from "@/lib/motion/attention";
import { Headline } from "@/lib/motion/headline";
import { BlankSheet } from "./blank-sheet";

interface Props {
  onOpen: (document: ReadDocument, isSample: boolean) => Promise<void>;
  /** The visitor is about to use the sheet, so it is a good moment to load the rest. */
  onSoon: () => void;
}

/** The first screen: a headline that is being edited, and a blank sheet that waits for a résumé. */
export function Start({ onOpen, onSoon }: Props) {
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!section.current || !title.current) return;
    const headline = new Headline(title.current);
    const attention = new Attention(section.current);
    return () => {
      headline.destroy();
      attention.destroy();
    };
  }, []);

  return (
    <section ref={section} className="start" id="content" tabIndex={-1} aria-labelledby="start-title">
      <div className="beam" aria-hidden="true" />
      <h1 ref={title} id="start-title" className="headline">
        <span aria-hidden="true">
          <span data-line>Responsible</span>
          <span data-line>for fixing</span>
        </span>
        <span className="sr-only">Fix </span>
        <span data-line>your</span> <span data-line>résumé</span>
      </h1>
      <p className="start-lede">A strict editor for your résumé. It marks the weak words, says why, and shows better ones. Free, and your file stays on this device.</p>
      <BlankSheet onOpen={onOpen} onSoon={onSoon} />
    </section>
  );
}
