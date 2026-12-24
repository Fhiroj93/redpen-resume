"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Ink } from "@/lib/motion/pencil";
import { Proof, type ProofMark } from "@/lib/motion/proof";

interface Props {
  marks: ProofMark[];
  /** The CSS variable with the colour of the pencil. */
  ink?: string;
  pencil?: Ink;
  className?: string;
  id?: string;
  labelledBy?: string;
  children: ReactNode;
}

/**
 * A part of a page that the pencil corrects when it comes into view.
 * The children mark their lines with data-block, their handwriting with data-note and data-insert. See lib/motion/proof.ts
 */
export function Pencilled({ marks, ink, pencil, className, id, labelledBy, children }: Props) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    let proof: Proof | null = null;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        proof = new Proof(section, { ink, pencil });
        proof.setMarks(marks);
      },
      { rootMargin: "30% 0px" },
    );
    watcher.observe(section);
    return () => {
      watcher.disconnect();
      proof?.destroy();
    };
  }, [marks, ink, pencil]);

  return (
    <section ref={root} className={className} id={id} aria-labelledby={labelledBy}>
      {children}
    </section>
  );
}
