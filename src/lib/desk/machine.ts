import type { ReadDocument, TextLine } from "../documents/read-document";
import { findSkills } from "../resume/skills";
import type { Review } from "../review";
import { sheetText } from "../sheet/edit";
import type { Sheet } from "../sheet/types";

/** Shows the file the way software sees it: as lines of text in some order, and as a handful of fields. */

export interface ReadLine {
  /** Pieces that stand next to each other on the page. More than one means two columns were read as one line. */
  parts: TextLine[];
}

export interface PageMap {
  number: number;
  width: number;
  height: number;
  lines: TextLine[];
}

/** Straight across the page, from the top to the bottom, without noticing columns. Many simple programs do this. */
export function straightAcross(document: ReadDocument): ReadLine[] {
  const rows: ReadLine[] = [];
  const sorted = [...document.lines].sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
  for (const line of sorted) {
    const row = rows.at(-1);
    const first = row?.parts[0];
    if (row && first && first.page === line.page && Math.abs(first.y - line.y) < Math.min(first.size, line.size) * 0.55) row.parts.push(line);
    else rows.push({ parts: [line] });
  }
  for (const row of rows) row.parts.sort((a, b) => a.x - b.x);
  return rows;
}

/** One column after the other, the way a person reads. */
export const columnByColumn = (document: ReadDocument): ReadLine[] => document.lines.map((line) => ({ parts: [line] }));

/** The size of the paper is not part of what we keep of a file, so it is worked out from the text on it. */
export function mapPages(document: ReadDocument): PageMap[] {
  if (document.kind !== "pdf") return [];
  const numbers = [...new Set(document.lines.map((line) => line.page))];
  const left = Math.min(...document.lines.map((line) => line.x));
  const right = Math.max(...document.lines.map((line) => line.right));
  const width = Math.max(595, right + Math.min(left, 40));
  return numbers.map((number) => {
    const lines = document.lines.filter((line) => line.page === number);
    return { number, width, height: Math.max(width * 1.294, ...lines.map((line) => line.y + 24)), lines };
  });
}

/** The way the eye of the machine takes over one page, as the d attribute of a path. */
export function readingPath(rows: ReadLine[], page: number): string {
  const points = rows
    .filter(({ parts }) => parts[0].page === page)
    .flatMap(({ parts }) => {
      const y = Math.round(parts[0].y - parts[0].size * 0.32);
      return [`${Math.round(parts[0].x - 4)} ${y}`, `${Math.round((parts.at(-1) as TextLine).right + 4)} ${y}`];
    });
  return points.length ? `M${points.join("L")}` : "";
}

export interface Field {
  name: string;
  value: string | null;
}

/** What a program would put into its form. An empty field means the application arrives with a hole in it. */
export function fieldsFound({ outline }: Review, sheet: Sheet): Field[] {
  const known = outline.sections.filter((section) => section.kind !== "other");
  const dated = outline.jobs.filter((job) => job.span).length;
  const skills = findSkills(sheetText(sheet));
  const some = (count: number, one: string, many: string) => (count ? `${count} ${count === 1 ? one : many}` : null);
  const jobs = some(outline.jobs.length, "job", "jobs");
  return [
    { name: "Name", value: outline.name?.text ?? null },
    { name: "Email", value: outline.email ?? null },
    { name: "Phone", value: outline.phone ?? null },
    { name: "Place", value: outline.place?.place ?? null },
    { name: "Sections", value: known.length ? known.map((section) => section.heading.text).join(", ") : null },
    { name: "Jobs", value: jobs && `${jobs}, ${dated === outline.jobs.length ? "with dates" : dated ? `${dated} with dates` : "no dates"}` },
    { name: "Degrees", value: some(outline.degrees.length, "degree or school", "degrees and schools") },
    { name: "Skills", value: some(skills.length, "skill", "skills") },
  ];
}
