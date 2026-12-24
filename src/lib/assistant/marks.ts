import { asDrawn, canBeDrawn, changesBetween } from "../review/diff";
import { mark, wholeBlock } from "../review/tools";
import type { Anchor, Mark } from "../review/types";
import type { Edit } from "../sheet/edit";
import type { Block } from "../sheet/types";
import type { LineChange, Version } from "./ask";

/** Turns answers of the AI into marks, so that they are drawn, read, accepted and undone like all others. */

const newLine = (block: Block, text: string): Edit[] => [{ type: "replace", block: block.id, from: 0, to: block.text.length, text }];
/** The margin only has room for a few words. */
const short = (note: string, instead: string) => (note && note.length <= 34 ? note.replace(/\.$/, "") : instead);

export function versionsMark(block: Block, versions: Version[], provider: string): Mark {
  return mark({
    rule: "ai-line",
    score: "writing",
    shape: "underline",
    anchors: [wholeBlock(block)],
    key: "versions",
    note: versions.length > 1 ? "Or like this" : "Another way",
    title: versions.length > 1 ? "Other ways to say it" : "Another way to say it",
    why: `Written by ${provider}. Use one only if every word of it is true. The [blanks] are for facts that only you know.`,
    choices: versions.map(({ idea, text }) => ({ label: idea, edits: newLine(block, text), result: text })),
    onlyFor: { block: block.id, text: block.text },
    weight: 100,
    tone: "ask",
  });
}

export function changeMark(block: Block, change: LineChange, provider: string): Mark {
  const changes = changesBetween(block.text, change.text);
  const isDrawn = canBeDrawn(changes) && asDrawn(block.text, changes) === change.text;
  const anchors: Anchor[] = isDrawn ? changes.map(({ from, to, text }) => ({ block: block.id, from, to, ...(text ? { insert: text } : {}) })) : [wholeBlock(block)];
  return mark({
    rule: "ai-page",
    score: "writing",
    shape: isDrawn ? "strike" : "underline",
    anchors,
    key: "edit",
    note: short(change.note, "Say it like this"),
    title: "A new version of this line",
    why: `${change.reason} Suggested by ${provider}, so check that every word is true.`,
    choices: [{ label: "Use this", edits: newLine(block, change.text), result: change.text }],
    onlyFor: { block: block.id, text: block.text },
    weight: 99,
    tone: "fix",
  });
}
