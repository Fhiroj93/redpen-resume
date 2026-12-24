import type { Cell, TextLine } from "../documents/layout";

/** Tables of marks: a row of column names, then one row for each degree. Most students in India have one on their résumé. */

const COLUMN_WORDS = new Set(
  [
    "degree degrees course courses qualification qualifications examination examinations exam exams certificate class classes standard std level programme program",
    "institute institutes institution institutions college colleges school schools board boards university universities",
    "year years session passing passed pass completion completed graduation medium stream branch specialisation specialization subject subjects discipline major academic",
    "score scores scored mark marks cgpa sgpa gpa cpi percentage percent aggregate obtained maximum max total grade grades division result results rank performance",
    "company organisation organization employer designation position role period duration tenure project title name details remarks location place city",
    "of the and or in with no",
  ].flatMap((words) => words.split(" ")),
);
const ROW_NUMBER = /^(?:(?:s|sl|sr|serial)\.?\s*)?no\.?$|^#$/i;
const NAMES_A_SCHOOL = /\b(?:institut(?:e|ion)|college|school|university|board)\b/i;
const NAMES_A_RESULT = /\b(?:year|percentage|marks|score|c?gpa|grade|division)\b/i;

export const splitCells = (text: string) => text.split(/\s+(?:\|\s*)+|\s{2,}/).map((cell) => cell.trim()).filter(Boolean);

/** "Name of the Institute" and "CGPA / %" name a column. "Institute of Technology" and "2022" do not. */
function isColumnName(cell: string): boolean {
  if (ROW_NUMBER.test(cell) || /^(?:\W*%\W*|from|to)$/i.test(cell)) return true;
  const words = cell.toLowerCase().match(/[a-z]+/g) ?? [];
  return words.length > 0 && !/\d/.test(cell) && words.every((word) => COLUMN_WORDS.has(word));
}

export function isTableHeader(text: string): boolean {
  const cells = splitCells(text);
  if (cells.length > 1) return cells.every(isColumnName);
  // Text that was copied out of a PDF has lost the space between its columns.
  return isColumnName(text) && text.trim().split(/\s+/).length > 2 && NAMES_A_SCHOOL.test(text) && NAMES_A_RESULT.test(text);
}

/** Without its column name a bare "8.1" says nothing. "94" under "Percentage" becomes "94%". */
function withUnit(cell: string, name: string): string {
  if (!/^\d{1,4}(?:\.\d+)?$/.test(cell)) return cell;
  const grade = name.match(/[cs]?gpa|cpi/i)?.[0];
  const isPercent = /%|percent/i.test(name);
  if (grade && (!isPercent || Number(cell) <= 10)) return `${cell} ${grade.toUpperCase()}`;
  if (isPercent) return `${cell}%`;
  return /\b(?:scores?|marks?|grades?|rank)\b/i.test(name) ? `${name}: ${cell}` : cell;
}

/** The cells of one row, ready to be read without the table around them. */
export function readRow(text: string, header: string): string[] {
  const names = splitCells(header);
  const cells = splitCells(text);
  if (cells.length !== names.length) return cells;
  const from = names.findIndex((name, index) => /^from$/i.test(name) && /^to$/i.test(names[index + 1] ?? ""));
  const full = cells.map((cell, index) => (index === from ? `${cell} – ${cells[index + 1]}` : withUnit(cell, names[index])));
  return full.filter((_, index) => !(from >= 0 && index === from + 1) && !(ROW_NUMBER.test(names[index]) && /^\d{1,2}[.)]?$/.test(cells[index])));
}

const cellsOf = (line: TextLine): Cell[] => line.cells ?? [{ text: line.text, x: line.x, right: line.right }];

/** Cells that stand under each other make a column, whether they start, end or have their middle at the same place. */
function columnsOf(lines: TextLine[]): Omit<Cell, "text">[] {
  const columns: Omit<Cell, "text">[] = [];
  for (const { x, right } of lines.flatMap(cellsOf).sort((a, b) => a.x - b.x)) {
    const last = columns.at(-1);
    if (last && x < last.right) last.right = Math.max(last.right, right);
    else columns.push({ x, right });
  }
  return columns;
}

function mergeRow(rows: TextLine[], columns: Omit<Cell, "text">[]): TextLine {
  if (rows.length === 1 && !rows[0].cells) return rows[0];
  const all = rows.flatMap(cellsOf);
  const cells = columns.flatMap(({ x, right }) => {
    const inside = all.filter((cell) => cell.x < right && cell.right > x);
    return inside.length ? [{ text: inside.map(({ text }) => text).join(" "), x: Math.min(...inside.map((cell) => cell.x)), right: Math.max(...inside.map((cell) => cell.right)) }] : [];
  });
  return { ...rows[0], y: rows[rows.length - 1].y, text: cells.map(({ text }) => text).join("  "), x: cells[0].x, right: Math.max(...cells.map((cell) => cell.right)), cells };
}

/**
 * A long name takes two rows inside its cell, and a PDF gives those rows as lines of their own, above or below the rest.
 * They stand in the column of their cell, so each row of the table can be put together again.
 */
export function joinCells(lines: TextLine[]): TextLine[] {
  const head = lines.findIndex((line) => line.cells && isTableHeader(line.text));
  if (head === -1) return lines;
  const isNames = (line: TextLine | undefined) => Boolean(line && cellsOf(line).every(({ text }) => isColumnName(text)));
  let from = head;
  while (isNames(lines[from - 1])) from--;
  let first = head + 1;
  while (isNames(lines[first])) first++;
  const names = lines.slice(from, first);
  const count = columnsOf(names).length;

  // A line that runs across the columns stands below the table.
  let end = first;
  while (end < lines.length && columnsOf(lines.slice(from, end + 1)).length >= count) end++;

  const rows: { lines: TextLine[]; isComplete: boolean }[] = [];
  const gap = (index: number) => (lines[index] && lines[index].page === lines[index - 1].page ? lines[index].y - lines[index - 1].y : Infinity);
  for (let index = first; index < end; index++) {
    const line = lines[index];
    const cells = cellsOf(line).length;
    const isComplete = cells > 1 && (cells >= count - 1 || /\d/.test(line.text));
    const row = rows.at(-1);
    const isNear = gap(index) < line.size * 1.6;
    if (row && isNear && (!row.isComplete || (!isComplete && gap(index) < gap(index + 1) + 2))) {
      row.lines.push(line);
      row.isComplete ||= isComplete;
    } else rows.push({ lines: [line], isComplete });
  }
  const columns = columnsOf(lines.slice(from, end));
  return [...lines.slice(0, from), mergeRow(names, columns), ...rows.map((row) => mergeRow(row.lines, columns)), ...joinCells(lines.slice(end))];
}
