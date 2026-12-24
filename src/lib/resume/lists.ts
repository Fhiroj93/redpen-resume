import { hasRoomFor, rightEdges } from "../documents/edges";
import type { TextLine } from "../documents/read-document";
import { isActionLine } from "../review/verbs";
import { findDates } from "../sheet/dates";
import type { SectionKind } from "./headings";
import type { Section } from "./sections";
import { splitCells } from "./tables";
import { BULLET } from "./words";

/**
 * Browsers draw the dots of a list as shapes, so a PDF that was printed from a website has no bullets in its text.
 * The list can still be seen: its lines stand deeper than the lines of the entry above them. This file puts the bullets back.
 */

/** Sections with a title above each list. In the others the whole section can be one list. */
const WITH_TITLES: SectionKind[] = ["experience", "education", "projects", "volunteering", "publications"];
const NO_LISTS: SectionKind[] = ["contact", "references"];

/** How much deeper than its title a list stands, in points. A list inside a list goes as far again. */
const NEAR = 6;
const FAR = 48;

/** The lines that stand deeper than the margin, step by step, so that text in the middle of the page does not count. */
function deeperLines(lines: TextLine[], margin: number): Set<TextLine> {
  const deeper = new Set<TextLine>();
  let step = margin;
  for (const line of [...lines].sort((a, b) => a.x - b.x)) {
    if (line.x - step > FAR) break;
    if (line.x - margin < NEAR) continue;
    deeper.add(line);
    step = line.x;
  }
  return deeper;
}

/** A line that goes on: it starts with a small letter, or the line before cannot end where it does. */
const STARTS_SMALL = /^[\p{Ll}(&]/u;
const LEAVES_OPEN = /(?:[,;:&/(–—-]|\b(?:a|an|the|and|or|of|in|on|at|to|for|by|with|from|as|using|via|into|per|through|between|like|including|is|was|are|were|that|which|who))$/i;

/** "Mentored 5 people" starts something new, unless the line above stops in the middle of a sentence. */
export const beginsItem = (above: string, text: string) => !STARTS_SMALL.test(text) && !LEAVES_OPEN.test(above) && isActionLine(text);

/** "Jan 2022 – Present" and "Hyderabad, 2019 to 2021" belong to the title, also when they stand deeper. */
function isDated(text: string): boolean {
  const span = findDates(text).find(({ start }) => start);
  return Boolean(span) && text.length < 90 && !isActionLine(text);
}

const leftmost = (lines: TextLine[]) => Math.min(...lines.map((line) => line.x));

/** Where plain text begins in a column. Titles and summaries are plain text, other sections may be lists from top to bottom. */
function marginOf(sections: Section[], column: number): number {
  const inColumn = (some: Section[]) => some.flatMap(({ lines }) => lines.filter((line) => line.column === column));
  const titled = sections.filter(({ title }) => title);
  const plain = inColumn(titled.filter(({ kind }) => kind === "summary" || WITH_TITLES.includes(kind)));
  return leftmost(plain.length ? plain : inColumn(titled));
}

/** The lines of a section that belong to a list, in one column. */
function listLines(lines: TextLine[], kind: SectionKind, margin: number): Set<TextLine> {
  const own = leftmost(lines);
  // "Projects" with nothing but a list in it has no titles to compare with.
  const hasTitles = WITH_TITLES.includes(kind) && (deeperLines(lines, own).size > 0 || lines.some((line) => isDated(line.text)));
  // Degrees without a title above them are titles themselves.
  if (kind === "education" && !hasTitles) return new Set();
  const deeper = deeperLines(lines, hasTitles ? own : margin);
  const found = new Set<TextLine>();
  let above = false;
  for (const line of [...lines].reverse()) {
    if (!deeper.has(line) || splitCells(line.text).length > 1) above = false;
    else if (isDated(line.text)) above = true;
    else if (!above) found.add(line);
  }
  const deep = [...found];
  const isAligned = deep.some((line) => deep.filter((other) => Math.abs(other.x - line.x) < 1.5).length * 2 >= deep.length);
  const isWordy = deep.filter((line) => line.text.split(/\s+/).length >= 4).length * 2 >= deep.length;
  const isToTheEnd = lines.slice(lines.findIndex((line) => found.has(line))).every((line) => found.has(line));
  // Text in the middle of the page also starts at different places, but its middle stays where it is.
  const isCentred = deep.every((line) => lines.some((other) => !deeper.has(other) && Math.abs(other.x + other.right - line.x - line.right) < 6));
  return isAligned && !isCentred && (hasTitles ? isWordy : isToTheEnd) ? found : new Set();
}

/** Finds the lines that begin an item. The others go on with the line before. */
function itemStarts({ kind, lines }: Section, inList: Set<TextLine>, edgeOf: (line: TextLine) => number): Set<TextLine> {
  const starts = new Set<TextLine>();
  const isBelow = (line: TextLine, before: TextLine | undefined): before is TextLine => before?.page === line.page && line.y > before.y;
  const gaps = lines.flatMap((line, index) => (inList.has(line) && inList.has(lines[index - 1]) && isBelow(line, lines[index - 1]) ? [line.y - lines[index - 1].y] : []));
  const rowHeight = Math.min(...gaps);
  let isOpen = false;
  lines.forEach((line, index) => {
    const before = lines[index - 1] as TextLine | undefined;
    if (!inList.has(line)) {
      isOpen = false;
      return;
    }
    const isSmall = STARTS_SMALL.test(line.text);
    const isFull = before && !hasRoomFor(line.text, { x: before.x, right: before.right, length: before.text.length }, edgeOf(before), isSmall ? 1.5 : 1);
    // In a list of papers only the first line of each stands at the margin.
    const goesOn = isFull && (isSmall || kind === "publications" || LEAVES_OPEN.test(before.text));
    // When the line before is full, its width cannot tell. Then a larger gap or a verb such as "Mentored" shows a new item.
    const isNew = isOpen ? !isFull || (isBelow(line, before) && line.y - before.y > rowHeight * 1.3) || beginsItem(before?.text ?? "", line.text) : !goesOn;
    if (!isNew) return;
    starts.add(line);
    isOpen = true;
  });
  return starts;
}

export function restoreBullets(sections: Section[], all: TextLine[]): Section[] {
  const edgeOf = rightEdges(all);
  return sections.map((section) => {
    const { kind, title, lines } = section;
    if (!title || NO_LISTS.includes(kind) || lines.some((line) => !line.right || BULLET.test(line.text))) return section;
    const inList = new Set<TextLine>();
    for (const column of new Set(lines.map((line) => line.column))) {
      for (const line of listLines(lines.filter((item) => item.column === column), kind, marginOf(sections, column))) inList.add(line);
    }
    const starts = itemStarts(section, inList, edgeOf);
    // One indented paragraph is not a list.
    if (!starts.size || (kind === "summary" && starts.size < 2)) return section;
    const margin = leftmost(lines);
    // The bullet stands between the title and the words. The next rows of the item are then still deeper than it.
    return { ...section, lines: lines.map((line) => (starts.has(line) ? { ...line, text: `• ${line.text}`, x: Math.max((margin + line.x) / 2, line.x - 12) } : line)) };
  });
}
