"use client";

import { useState, type ComponentType } from "react";
import type { Desk as DeskState } from "@/lib/desk/state";
import type { ReadDocument } from "@/lib/documents/read-document";
import { carry } from "@/lib/motion/carry";
import type { DeskProps } from "./desk/desk";
import { Start } from "./start/start";

/** The rules and the desk are the heavy part of this site. They load when someone is about to need them. */
const loadDesk = () => Promise.all([import("@/lib/desk/state"), import("./desk/desk")]);

/** Holds the page the visitor works on. Until there is one, it shows the first screen. */
export function Workspace() {
  const [desk, setDesk] = useState<{ state: DeskState; View: ComponentType<DeskProps> } | null>(null);

  async function open(document: ReadDocument, isSample: boolean) {
    const [{ openDesk }, { Desk }] = await loadDesk();
    const state = openDesk(document, new Date(), { isSample });
    carry("open", () => setDesk({ state, View: Desk }));
  }

  if (!desk) return <Start onOpen={open} onSoon={() => void loadDesk().catch(() => {})} />;
  return <desk.View key={desk.state.original.fileName} initial={desk.state} onClose={() => carry("close", () => setDesk(null))} />;
}
