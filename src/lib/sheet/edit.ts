import type { SectionKind } from "../resume/headings";
import type { Block, BlockRole, Sheet } from "./types";

/** Small, pure editing steps. Each returns a new sheet and never drops text by accident. */

export type Edit =
  | { type: "replace"; block: string; from: number; to: number; text: string }
  | { type: "remove"; block: string }
  | { type: "insert"; after: string; block: Omit<Block, "id"> }
  | { type: "split"; block: string; at: number; text?: string }
  | { type: "move"; block: string; before: string | null }
  | { type: "moveSection"; heading: string; before: string | null }
  | { type: "role"; block: string; role: BlockRole; kind?: SectionKind };

function nextId(sheet: Sheet, taken = 0): string {
  const highest = Math.max(0, ...sheet.blocks.map((block) => Number(block.id.slice(1)) || 0));
  return `b${highest + 1 + taken}`;
}

const at = (sheet: Sheet, id: string) => sheet.blocks.findIndex((block) => block.id === id);

/** After words are cut, the line may start in lower case or keep a double space. This puts that right. */
function tidy(before: string, inserted: string, after: string): string {
  let text = before + inserted + after;
  if (!inserted) text = `${before.trimEnd()}${before.trim() && after.trim() && !/^[\s]*[,.;:!?)]/.test(after) ? " " : ""}${after.trimStart()}`;
  text = text.replace(/ {2,}/g, " ").trim();
  return before.trim() ? text : text.replace(/^[a-z]/, (letter) => (/^[a-z]+[A-Z]/.test(text) ? letter : letter.toUpperCase()));
}

export function setText(sheet: Sheet, id: string, text: string): Sheet {
  return { blocks: sheet.blocks.map((block) => (block.id === id ? { ...block, text } : block)) };
}

export function mergeUp(sheet: Sheet, id: string): Sheet {
  const index = at(sheet, id);
  if (index < 1) return sheet;
  const above = sheet.blocks[index - 1];
  const text = [above.text.trimEnd(), sheet.blocks[index].text.trimStart()].filter(Boolean).join(" ");
  return { blocks: sheet.blocks.flatMap((block, i) => (i === index ? [] : i === index - 1 ? [{ ...above, text }] : [block])) };
}

/** Where a section ends: the index after its last block. */
function sectionEnd(blocks: Block[], start: number): number {
  const next = blocks.findIndex((block, index) => index > start && block.role === "heading");
  return next === -1 ? blocks.length : next;
}

export function applyEdit(sheet: Sheet, edit: Edit): Sheet {
  const { blocks } = sheet;
  switch (edit.type) {
    case "replace":
      return {
        blocks: blocks.map((block) =>
          block.id === edit.block ? { ...block, text: tidy(block.text.slice(0, edit.from), edit.text, block.text.slice(edit.to)) } : block,
        ),
      };
    case "remove": {
      const index = at(sheet, edit.block);
      if (index === -1) return sheet;
      // Removing a heading removes its section. Removing anything else removes one line.
      const end = blocks[index].role === "heading" ? sectionEnd(blocks, index) : index + 1;
      return { blocks: [...blocks.slice(0, index), ...blocks.slice(end)] };
    }
    case "insert": {
      const index = at(sheet, edit.after);
      return { blocks: [...blocks.slice(0, index + 1), { id: nextId(sheet), ...edit.block }, ...blocks.slice(index + 1)] };
    }
    case "split": {
      const index = at(sheet, edit.block);
      if (index === -1) return sheet;
      const block = blocks[index];
      const role: BlockRole = block.role === "entry" || block.role === "heading" ? "text" : block.role;
      const rest = edit.text ?? block.text.slice(edit.at).trimStart();
      return {
        blocks: [...blocks.slice(0, index), { ...block, text: block.text.slice(0, edit.at).trimEnd() }, { id: nextId(sheet), role, text: rest }, ...blocks.slice(index + 1)],
      };
    }
    case "move": {
      const block = blocks.find((item) => item.id === edit.block);
      if (!block || edit.before === edit.block) return sheet;
      const others = blocks.filter((item) => item !== block);
      const target = edit.before === null ? others.length : others.findIndex((item) => item.id === edit.before);
      return target === -1 ? sheet : { blocks: [...others.slice(0, target), block, ...others.slice(target)] };
    }
    case "moveSection": {
      const start = at(sheet, edit.heading);
      if (start === -1 || edit.before === edit.heading) return sheet;
      const end = sectionEnd(blocks, start);
      const moved = blocks.slice(start, end);
      const others = [...blocks.slice(0, start), ...blocks.slice(end)];
      const target = edit.before === null ? others.length : others.findIndex((item) => item.id === edit.before);
      return target === -1 ? sheet : { blocks: [...others.slice(0, target), ...moved, ...others.slice(target)] };
    }
    case "role":
      return {
        blocks: blocks.map((block) =>
          block.id === edit.block
            ? { id: block.id, role: edit.role, text: block.text, ...(edit.role === "heading" ? { kind: edit.kind ?? block.kind ?? "other" } : {}) }
            : block,
        ),
      };
  }
}

/**
 * Applies several edits as one step. Replacements go first and from right to left,
 * because each one moves the letters that come after it.
 */
export function applyEdits(sheet: Sheet, edits: Edit[]): Sheet {
  const replacements = edits.filter((edit) => edit.type === "replace").sort((a, b) => b.from - a.from);
  const others = edits.filter((edit) => edit.type !== "replace");
  return [...replacements, ...others].reduce(applyEdit, sheet);
}

/** Moves a line up or down, stepping over the dates that belong to an entry. */
export function nudge(sheet: Sheet, id: string, direction: -1 | 1): Sheet {
  const index = at(sheet, id);
  let target = index + direction;
  while (sheet.blocks[target]?.role === "dates") target += direction;
  if (index === -1 || target < 0 || target >= sheet.blocks.length) return sheet;
  const before = direction === -1 ? sheet.blocks[target].id : (sheet.blocks[target + 1]?.id ?? null);
  return applyEdit(sheet, { type: "move", block: id, before });
}

export function sheetText(sheet: Sheet): string {
  return sheet.blocks.map((block) => block.text).join("\n");
}
