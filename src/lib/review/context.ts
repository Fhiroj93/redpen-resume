import type { ReadDocument } from "../documents/read-document";
import { sheetText } from "../sheet/edit";
import { readOutline } from "../sheet/outline";
import type { Sheet } from "../sheet/types";
import { detectLanguage } from "./language";
import { detectProfile } from "./profile";
import type { Context, Line, Profile, Source } from "./types";

/** "Technologies: React, Node" describes a project but is not a sentence about work. */
export const LABEL_LINE = /^(?:(?:key |main |major )?(?:roles?|responsibilities|duties|roles? (?:and|&) responsibilities|achievements|highlights)|technolog(?:y|ies)(?: used)?|tools?(?: used)?|tech(?:nology)? stack|environment|skills used|platforms?|team size|duration|client|domain|description|link|github|demo|url|project|title|guide|company|location)\s*[:\-–]/i;

export function sourceOf(document: ReadDocument): Source {
  const { kind, fileName, pages, links, signals, text } = document;
  const headerOnly = signals.headerFooterText.split("\n").map((line) => line.trim()).filter((line) => line && !text.includes(line));
  return { kind, fileName, pages, links, signals, headerOnly };
}

export function buildContext(sheet: Sheet, source: Source, chosen: Partial<Profile>, now: Date): Context & { language: string } {
  const outline = readOutline(sheet, now);
  const text = sheetText(sheet);
  const language = detectLanguage(text);
  const lines: Line[] = [];
  for (const section of outline.sections) {
    if (!["experience", "projects", "volunteering"].includes(section.kind)) continue;
    section.entries.forEach((entry, rank) => {
      const tense = section.kind === "experience" && entry.current ? "present" : "past";
      for (const block of entry.lines) {
        if (block.text.trim() && !LABEL_LINE.test(block.text)) lines.push({ block, entry, section, tense, rank });
      }
    });
  }
  return { sheet, outline, source, profile: { ...detectProfile(outline, text, now), ...chosen }, lines, english: language === "English", language, now };
}
