import type { TextLine } from "../documents/read-document";
import { headingKind, knownHeading, typicalSize, type SectionKind } from "./headings";
import { restoreBullets } from "./lists";
import { isTableHeader, joinCells } from "./tables";

export interface Section {
  kind: SectionKind;
  /** The heading as written in the résumé. Empty for the text above the first heading. */
  title: string;
  lines: TextLine[];
}

const ENTRY_KINDS: SectionKind[] = ["experience", "education", "projects"];
const LIST_KINDS: SectionKind[] = ["skills", "languages", "interests"];

/** In plain text a heading has no size or weight, but it often stands in capitals below an empty line. */
function looksLikeHeading(line: TextLine, before: TextLine | undefined, current: SectionKind | undefined): boolean {
  const isPlain = line.right === 0 && before !== undefined && line.y - before.y > 1;
  if (!isPlain || (current && ENTRY_KINDS.includes(current))) return false;
  const text = line.text.trim();
  return /^[A-Z][A-Z &/'-]{3,34}$/.test(text) && text.split(/\s+/).length <= 4;
}

/** "Leadership" in a list of skills is a skill. A heading would look like the heading above the list. */
const isListed = (line: TextLine, kind: SectionKind, headingSize: number) =>
  LIST_KINDS.includes(kind) && headingSize > line.size + 0.6 && !line.bold && line.text !== line.text.toUpperCase();

export function splitSections(lines: TextLine[]): Section[] {
  const bodySize = typicalSize(lines);
  const sections: Section[] = [{ kind: "other", title: "", lines: [] }];
  let headingSize = 0;

  /** The first line is mostly a name, so there only a heading we know by heart counts. */
  const kindOf = (line: TextLine, index: number): SectionKind | null => {
    const current = sections[sections.length - 1].kind;
    if (isTableHeader(line.text) || isListed(line, current, headingSize)) return null;
    if (index === 0) return knownHeading(line.text) ?? null;
    return headingKind(line, bodySize) ?? (looksLikeHeading(line, lines[index - 1], current) ? "other" : null);
  };

  lines.forEach((line, index) => {
    const inline = line.text.match(/^([A-Za-z &]{4,28}):\s+(.+)$/);
    const inlineKind = inline ? knownHeading(inline[1]) : undefined;
    const kind = kindOf(line, index);
    if (kind) {
      sections.push({ kind, title: line.text.trim(), lines: [] });
      headingSize = line.size;
    } else if (inline && inlineKind && sections.at(-1)?.kind !== "skills") {
      sections.push({ kind: inlineKind, title: inline[1], lines: [{ ...line, text: inline[2] }] });
    } else sections.at(-1)?.lines.push(line);
  });
  const filled = sections.filter((section) => section.title || section.lines.length);
  return restoreBullets(filled.map((section) => ({ ...section, lines: joinCells(section.lines) })), lines);
}
