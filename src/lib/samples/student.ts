import type { ReadDocument } from "../documents/read-document";

/** An invented student with an ordinary résumé in two columns. tests/samples.test.ts explains how to change it. */

type Row = [text: string, page: number, x: number, y: number, right: number, size: number, bold: 0 | 1, column: number];

export function sampleFrom(rows: Row[]): ReadDocument {
  const lines = rows.map(([text, page, x, y, right, size, bold, column]) => ({ text, page, x, y, right, size, bold: bold === 1, column }));
  return {
    kind: "pdf",
    fileName: "Sample résumé",
    fileSize: 2400,
    pages: 1,
    text: lines.map((line) => line.text).join("\n"),
    lines: lines as ReadDocument["lines"],
    links: [],
    signals: { hasTextLayer: true, multiColumn: true, images: 0, tables: 0, textBoxes: 0, iconGlyphs: 0, headerFooterText: "", fonts: [] },
  };
}

export async function studentSample(): Promise<ReadDocument> {
  const { default: rows } = await import("./student.json");
  return sampleFrom(rows as Row[]);
}
