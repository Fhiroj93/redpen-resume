import type { TextLine } from "./layout";

/** How far the text of a PDF reaches to the right. That tells a line that was full from a line that ends there on purpose. */

const PAGE_NUMBER = /^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i;

/**
 * The right edge of the column a line stands in. Pages with the same number of columns share it,
 * because the last page often has only short lines.
 */
export function rightEdges(lines: TextLine[]): (line: TextLine) => number {
  const secondColumn = new Map<number, number>();
  for (const line of lines) if (line.column === 1) secondColumn.set(line.page, Math.min(secondColumn.get(line.page) ?? Infinity, line.x));
  const sizes = lines.map((line) => line.size).sort((a, b) => a - b);
  const usual = sizes[Math.floor(sizes.length / 2)];
  const place = (line: TextLine) => `${secondColumn.has(line.page)}:${line.column}`;
  const edges = new Map<string, number>();
  for (const line of lines) {
    // A line across both columns says nothing about the width of the left one.
    const crosses = line.column === 0 && line.right > (secondColumn.get(line.page) ?? Infinity);
    // A name in large letters often reaches further than the text below it.
    const isBig = line.size > usual * 1.3;
    if (!crosses && !isBig && !PAGE_NUMBER.test(line.text.trim())) edges.set(place(line), Math.max(edges.get(place(line)) ?? 0, line.right));
  }
  return (line) => edges.get(place(line)) ?? line.right;
}

/** Would the first word of the next line have fitted behind this one? "times" asks for that much more room than the word needs. */
export function hasRoomFor(next: string, line: { x: number; right: number; length: number }, edge: number, times = 1): boolean {
  const letter = (line.right - line.x) / Math.max(1, line.length);
  const word = next.split(/\s/)[0].length + 1;
  return edge - line.right >= (word * letter * 1.2 + 3) * times;
}
