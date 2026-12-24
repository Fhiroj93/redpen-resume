import { joinBrokenAddresses } from "./addresses";

/** Turns loose pieces of PDF text into lines in the order a person would read them. */

export interface Fragment {
  text: string;
  /** Distance from the left edge of the page, in points. */
  x: number;
  /** Distance from the top edge of the page, in points. */
  y: number;
  width: number;
  size: number;
  bold: boolean;
}

/** A piece of a line that stands apart from the next one, as in a table. */
export interface Cell {
  text: string;
  x: number;
  right: number;
}

export interface TextLine {
  text: string;
  page: number;
  x: number;
  y: number;
  right: number;
  size: number;
  bold: boolean;
  /** 0 for the main or left column, 1 for the right column. */
  column: number;
  /** Only there when the line has several. */
  cells?: Cell[];
}

interface Segment extends Cell {
  size: number;
  bold: boolean;
  /** The columns of a table can stand closer together than the parts of a line, so they are kept apart from each other here. */
  cells: Cell[];
}

interface Row {
  y: number;
  segments: Segment[];
}

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();
const DATE_LIKE = /\b(19|20)\d{2}\b|\b(present|current|ongoing|now)\b/i;

function toRows(fragments: Fragment[]): Row[] {
  const sorted = [...fragments].sort((a, b) => a.y - b.y || a.x - b.x);
  const groups: { y: number; items: Fragment[] }[] = [];
  for (const fragment of sorted) {
    const group = groups.at(-1);
    if (group && Math.abs(fragment.y - group.y) <= Math.max(2, fragment.size * 0.45)) group.items.push(fragment);
    else groups.push({ y: fragment.y, items: [fragment] });
  }

  return groups.map(({ y, items }) => {
    const segments: Segment[] = [];
    for (const item of items.sort((a, b) => a.x - b.x)) {
      const last = segments.at(-1);
      const gap = last ? item.x - last.right : Infinity;
      const right = item.x + item.width;
      const cell: Cell = { text: item.text, x: item.x, right };
      if (!last || gap > Math.max(18, item.size * 2.2)) {
        segments.push({ ...cell, size: item.size, bold: item.bold, cells: [cell] });
        continue;
      }
      const needsSpace = gap > item.size * 0.16 && !/\s$/.test(last.text) && !/^\s/.test(item.text);
      const added = (needsSpace ? " " : "") + item.text;
      last.text += added;
      last.right = Math.max(last.right, right);
      if (gap > item.size * 0.6) last.cells.push(cell);
      else {
        const open = last.cells[last.cells.length - 1];
        open.text += added;
        open.right = Math.max(open.right, right);
      }
      last.size = Math.max(last.size, item.size);
      last.bold = last.bold && item.bold;
    }
    return {
      y,
      segments: segments
        .map((segment) => ({ ...segment, text: tidy(segment.text), cells: segment.cells.map((cell) => ({ ...cell, text: tidy(cell.text) })) }))
        .filter((segment) => segment.text),
    };
  });
}

/**
 * Finds where a second column starts, or null for a single-column page.
 * Dates pushed to the right margin are common in one-column résumés and must not count as a column.
 */
function findColumn(rows: Row[], pageWidth: number): number | null {
  const starts = rows
    .flatMap((row) => row.segments)
    .filter((segment) => segment.x > pageWidth * 0.18 && segment.x < pageWidth * 0.8);
  let best: Segment[] = [];
  for (const candidate of starts) {
    const aligned = starts.filter((segment) => Math.abs(segment.x - candidate.x) <= 4);
    if (aligned.length > best.length) best = aligned;
  }
  if (best.length < 6) return null;

  const x = Math.min(...best.map((segment) => segment.x));
  const dates = best.filter((segment) => segment.text.length < 32 && DATE_LIKE.test(segment.text));
  if (dates.length > best.length * 0.5) return null;

  let left = 0;
  let right = 0;
  let crossing = 0;
  for (const segment of rows.flatMap((row) => row.segments)) {
    if (segment.x >= x - 4) right += segment.text.length;
    else if (segment.right <= x + 2) left += segment.text.length;
    else crossing += segment.text.length;
  }
  const total = left + right + crossing;
  if (left < total * 0.08 || right < total * 0.12 || crossing > total * 0.3) return null;
  return x;
}

export function layoutPage(fragments: Fragment[], page: number, pageWidth: number): { lines: TextLine[]; columns: 1 | 2 } {
  const rows = toRows(fragments.filter((fragment) => fragment.text.trim()));
  const columnX = findColumn(rows, pageWidth);
  const line = (segments: Segment[], y: number, column: number, cells = segments.flatMap((segment) => segment.cells)): TextLine => ({
    text: segments.map((segment) => segment.text).join("  "),
    page,
    x: segments[0].x,
    y,
    right: Math.max(...segments.map((segment) => segment.right)),
    size: Math.max(...segments.map((segment) => segment.size)),
    bold: segments.every((segment) => segment.bold),
    column,
    ...(cells.length > 1 ? { cells } : {}),
  });

  if (columnX === null) {
    return { lines: joinBrokenAddresses(rows.filter((row) => row.segments.length).map((row) => line(row.segments, row.y, 0))), columns: 1 };
  }

  const lines: TextLine[] = [];
  let leftBand: TextLine[] = [];
  let rightBand: TextLine[] = [];
  const flush = () => {
    lines.push(...leftBand, ...rightBand);
    leftBand = [];
    rightBand = [];
  };
  for (const row of rows) {
    const crosses = row.segments.some((segment) => segment.x < columnX - 4 && segment.right > columnX + 6);
    if (crosses) {
      flush();
      lines.push(line(row.segments, row.y, 0));
      continue;
    }
    const left = row.segments.filter((segment) => segment.x < columnX - 4);
    const right = row.segments.filter((segment) => segment.x >= columnX - 4);
    if (left.length) leftBand.push(line(left, row.y, 0));
    if (right.length) rightBand.push(line(right, row.y, 1));
  }
  flush();
  return { lines: joinBrokenAddresses(lines), columns: 2 };
}
