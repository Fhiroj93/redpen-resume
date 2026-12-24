"use client";

import { useEffect, useRef, useState, type Dispatch } from "react";
import { PROVIDERS } from "@/lib/ai/providers";
import { useAiSession } from "@/lib/ai/session";
import { toAiError, type AiConfig } from "@/lib/ai/types";
import type { Desk, DeskAction } from "@/lib/desk/state";
import { count } from "@/lib/review/tools";
import type { Block } from "@/lib/sheet/types";

export type Work =
  | { state: "idle" }
  | { state: "busy"; what: "line" | "page"; found: number }
  | { state: "failed"; message: string }
  | { state: "done"; what: "line" | "page"; found: number; invented: number };

export interface Assistant {
  provider: string | null;
  work: Work;
  rewrite: (line: Block) => void;
  editPage: () => void;
  stop: () => void;
}

/** The name people know. For an address of their own, that is the address. */
export function providerName(session: AiConfig): string {
  if (session.provider !== "custom") return PROVIDERS[session.provider].label;
  try {
    return new URL(session.baseUrl ?? "").host;
  } catch {
    return "your own server";
  }
}

/** What happens right now, or what came out, in a sentence. */
export function report(work: Work): string {
  if (work.state === "busy") {
    if (work.what === "line") return work.found ? `${count(work.found, "version")} so far.` : "Writing three versions of your line.";
    return work.found ? `${count(work.found, "edit")} so far.` : "Reading your page.";
  }
  if (work.state === "failed") return `${work.message} Your text has not changed.`;
  if (work.state !== "done") return "";
  const left = work.invented ? ` ${count(work.invented, "suggestion")} added facts that are not on your page, so I threw ${work.invented === 1 ? "it" : "them"} away.` : "";
  if (!work.found) return `Nothing to change.${left}`;
  return (work.what === "line" ? `${count(work.found, "version")} ready. Pick one in the note.` : `${count(work.found, "edit")} on your page. Open each one and decide.`) + left;
}

/** Runs one request at a time and puts the answer on the page as marks. */
export function useAssistant(desk: Desk, dispatch: Dispatch<DeskAction>): Assistant {
  const session = useAiSession();
  const [work, setWork] = useState<Work>({ state: "idle" });
  const request = useRef<AbortController | null>(null);
  const provider = session && providerName(session);
  const { sheet } = desk;

  useEffect(() => () => request.current?.abort(), []);

  async function run(what: "line" | "page", line?: Block) {
    if (!session || !provider) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const isCurrent = () => request.current === controller && !controller.signal.aborted;
    setWork({ state: "busy", what, found: 0 });
    const options = { signal: controller.signal, onFound: (found: number) => isCurrent() && setWork({ state: "busy", what, found }) };
    try {
      // Loaded on demand, so visitors who never use AI do not download it.
      const [{ rewriteLine, editPage }, { versionsMark, changeMark }] = await Promise.all([import("@/lib/assistant/ask"), import("@/lib/assistant/marks")]);
      if (line) {
        const { found, invented } = await rewriteLine(session, sheet, line, options);
        if (!isCurrent()) return;
        if (found.length) {
          const mark = versionsMark(line, found, provider);
          dispatch({ type: "suggest", marks: [mark], open: mark.id });
        }
        setWork({ state: "done", what, found: found.length, invented });
      } else {
        const { found, invented } = await editPage(session, sheet, options);
        if (!isCurrent()) return;
        const blocks = new Map(sheet.blocks.map((block) => [block.id, block]));
        dispatch({ type: "suggest", marks: found.flatMap((change) => (blocks.has(change.block) ? [changeMark(blocks.get(change.block) as Block, change, provider)] : [])) });
        setWork({ state: "done", what, found: found.length, invented });
      }
    } catch (caught) {
      const error = toAiError(caught);
      if (request.current === controller) setWork(error.kind === "cancelled" ? { state: "idle" } : { state: "failed", message: error.message });
    }
  }

  return {
    provider,
    work,
    rewrite: (line) => void run("line", line),
    editPage: () => void run("page"),
    stop: () => {
      request.current?.abort();
      setWork({ state: "idle" });
    },
  };
}
