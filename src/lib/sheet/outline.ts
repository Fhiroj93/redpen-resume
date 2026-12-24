import type { SectionKind } from "../resume/headings";
import { EMAIL, findPhone, findPlace, LINK } from "./contact";
import { endIndex, findDates, monthsOf, nowIndex, startIndex, type DateSpan } from "./dates";
import type { Block, Sheet } from "./types";

/** Reads the flat list of blocks as a résumé: sections, jobs, dates and contact details. The rules work on this. */

export interface Entry {
  id: string;
  head?: Block;
  dates?: Block;
  details: Block[];
  /** Bullets and sentences: everything that says what was done. */
  lines: Block[];
  span?: DateSpan;
  months?: number;
  current: boolean;
  internship: boolean;
}

export interface SheetSection {
  kind: SectionKind;
  heading: Block;
  blocks: Block[];
  entries: Entry[];
}

export interface Outline {
  name?: Block;
  title?: Block;
  contact: Block[];
  /** Text above the first heading that is not contact details, usually a summary without a heading. */
  intro: Block[];
  sections: SheetSection[];
  jobs: Entry[];
  projects: Entry[];
  degrees: Entry[];
  email?: string;
  phone?: string;
  place?: { place: string; india: boolean };
  links: string[];
  /** Months of paid work, counting overlapping jobs once and leaving out internships. */
  monthsWorked: number;
  monthsInterned: number;
}

const INTERNSHIP = /\b(?:intern|internship|trainee|apprentice|summer analyst|industrial training)\b/i;

function readEntries(blocks: Block[], now: Date): Entry[] {
  const entries: Entry[] = [];
  const open = (id: string, head?: Block): Entry => {
    const entry: Entry = { id, head, details: [], lines: [], current: false, internship: false };
    entries.push(entry);
    return entry;
  };
  for (const block of blocks) {
    if (block.role === "entry") {
      open(block.id, block);
      continue;
    }
    const entry = entries.at(-1) ?? open(block.id);
    if (block.role === "dates") entry.dates = block;
    else if (block.role === "detail") entry.details.push(block);
    else entry.lines.push(block);
  }
  for (const entry of entries) {
    const places = [entry.dates, entry.head, ...entry.details].filter((block) => block !== undefined);
    const spans = places.flatMap((block) => findDates(block.text));
    entry.span = spans.find((span) => span.start) ?? spans[0];
    entry.current = entry.span?.current ?? false;
    entry.months = entry.span && monthsOf(entry.span, now);
    entry.internship = INTERNSHIP.test([entry.head, ...entry.details].map((block) => block?.text ?? "").join(" "));
  }
  return entries;
}

/** Adds up months of work. Two jobs at the same time count once. */
export function totalMonths(entries: Entry[], now: Date): number {
  const spans = entries
    .flatMap(({ span }) => {
      if (!span?.start) return [];
      const end = span.current ? nowIndex(now) : span.end && endIndex(span.end);
      return end === undefined ? [] : [[startIndex(span.start), Math.min(end, nowIndex(now))] as const];
    })
    .filter(([from, to]) => to >= from)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let reached = -Infinity;
  for (const [from, to] of spans) {
    if (to > reached) total += to - Math.max(from, reached + 1) + 1;
    reached = Math.max(reached, to);
  }
  return total;
}

export function readOutline(sheet: Sheet, now: Date): Outline {
  const top: Block[] = [];
  const sections: SheetSection[] = [];
  for (const block of sheet.blocks) {
    if (block.role === "heading") sections.push({ kind: block.kind ?? "other", heading: block, blocks: [], entries: [] });
    else (sections.at(-1)?.blocks ?? top).push(block);
  }
  for (const section of sections) section.entries = readEntries(section.blocks, now);

  const entriesOf = (kind: SectionKind) => sections.filter((section) => section.kind === kind).flatMap((section) => section.entries);
  const jobs = entriesOf("experience");
  // Contact details can also sit in a section of their own.
  const contact = [...top.filter((block) => block.role === "contact"), ...sections.filter((section) => section.kind === "contact").flatMap((section) => section.blocks)];
  const details = contact.map((block) => block.text).join("\n");
  const everything = sheet.blocks.map((block) => block.text).join("\n");
  return {
    name: top.find((block) => block.role === "name"),
    title: top.find((block) => block.role === "title"),
    contact,
    intro: top.filter((block) => block.role === "text" || block.role === "bullet"),
    sections,
    jobs,
    projects: entriesOf("projects"),
    degrees: entriesOf("education"),
    email: (details.match(EMAIL) ?? everything.match(EMAIL))?.[0],
    phone: findPhone(details),
    place: findPlace(details),
    links: [...everything.replace(new RegExp(EMAIL, "g"), " ").matchAll(new RegExp(LINK, "gi"))].map((match) => match[0]),
    monthsWorked: totalMonths(jobs.filter((job) => !job.internship), now),
    monthsInterned: totalMonths(jobs.filter((job) => job.internship), now),
  };
}
