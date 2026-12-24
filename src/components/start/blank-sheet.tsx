"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ReadDocument } from "@/lib/documents/read-document";
import { watchDrops } from "@/lib/motion/drop";
import { openFile, openSample, openText, type Trouble } from "@/lib/start/open";

type Mode = "idle" | "dragging" | "reading" | "pasting";

interface Props {
  onOpen: (document: ReadDocument, isSample: boolean) => Promise<void>;
  onSoon: () => void;
}

/** A blank sheet of paper. It is the drop zone, the file button and the place to paste text. */
export function BlankSheet({ onOpen, onSoon }: Props) {
  const [mode, setMode] = useState<Mode>("idle");
  const [fileName, setFileName] = useState("");
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function read(name: string, work: () => Promise<ReadDocument>, isSample = false) {
    setTrouble(null);
    setFileName(name);
    setMode("reading");
    try {
      await onOpen(await work(), isSample);
    } catch (caught) {
      const { explain } = await import("@/lib/start/open");
      setTrouble(explain(caught, name));
      setMode("idle");
    }
  }

  const readFile = (file: File) => void read(file.name, () => openFile(file));

  // The window listens for files all the time, so the newest version of this function must be reachable.
  const latest = useRef(readFile);
  useEffect(() => {
    latest.current = readFile;
  });
  useEffect(
    () =>
      watchDrops({
        onOver: () => setMode((now) => (now === "reading" ? now : "dragging")),
        onOut: () => setMode((now) => (now === "dragging" ? "idle" : now)),
        onFile: (file) => latest.current(file),
      }),
    [],
  );

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can be chosen again after a mistake.
    event.target.value = "";
    if (file) readFile(file);
  }

  function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text") ?? "");
    void read("Pasted text", async () => openText(text));
  }

  return (
    <div className="blank-sheet on-sheet" data-mode={mode} data-tilt={mode === "idle" ? -3 : 0} onPointerEnter={onSoon} onFocus={onSoon}>
      <input ref={input} type="file" hidden accept=".pdf,.docx,.txt,.md,application/pdf,text/plain" onChange={choose} aria-label="Your résumé file" tabIndex={-1} />
      {mode === "pasting" ? (
        <form className="blank-paste" onSubmit={paste}>
          <label htmlFor="paste-text">Paste your résumé</label>
          <textarea id="paste-text" name="text" required autoFocus spellCheck={false} placeholder="Copy everything from your document and paste it here. Line breaks can stay as they are." />
          <div className="blank-row">
            <button type="submit" className="button">
              Mark it up
            </button>
            <button type="button" className="text-button" onClick={() => setMode("idle")}>
              Back
            </button>
          </div>
        </form>
      ) : (
        <>
          <h2 aria-live="polite">{mode === "dragging" ? "Let go. I will read it." : mode === "reading" ? `Reading ${fileName}` : "Put your résumé here"}</h2>
          {trouble ? (
            <div className="blank-trouble" role="alert">
              <p>
                <strong>{trouble.title}</strong> {trouble.what}
              </p>
              <p>{trouble.next}</p>
            </div>
          ) : (
            <p>PDF, Word or plain text. It is read on this device and sent nowhere.</p>
          )}
          <button type="button" className="button" disabled={mode === "reading"} onClick={() => input.current?.click()} data-attend="-8">
            Choose a file
          </button>
          <div className="blank-row">
            <button type="button" className="text-button" disabled={mode === "reading"} onClick={() => { setTrouble(null); setMode("pasting"); }} data-attend="6">
              Paste the text
            </button>
            <button type="button" className="text-button" disabled={mode === "reading"} onClick={() => void read("a sample", openSample, true)} data-attend="6">
              Try a sample résumé
            </button>
          </div>
          <span className="blank-rest" data-rest aria-hidden="true" />
        </>
      )}
    </div>
  );
}
