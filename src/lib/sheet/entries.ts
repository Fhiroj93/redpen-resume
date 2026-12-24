import { isTableHeader, readRow, splitCells } from "../resume/tables";
import { ROLE_WORDS } from "../resume/words";
import { isActionLine } from "../review/verbs";
import { findDates, type DateSpan } from "./dates";
import type { Item } from "./join";
import type { Block } from "./types";

/** Turns the lines of a section with jobs, degrees or projects into blocks: title, dates, details, bullets. */

type NewBlock = Omit<Block, "id">;

const DEGREE = /\b(?:b\.?\s?tech|m\.?\s?tech|b\.?e\.?|m\.?e\.?|b\.?sc|m\.?sc|b\.?com|m\.?com|b\.?a|m\.?a|bca|mca|bba|mba|ph\.?\s?d|gnm|anm|llb|mbbs|b\.?\s?pharm|m\.?\s?pharm|diploma|bachelor|master|intermediate|ssc|hsc|cbse|icse|10th|12th|x|xii|class (?:x|xii|10|12)|higher secondary|secondary|matriculation|degree)\b/i;
const ORGANISATION = /\b(?:university|college|institute|school|academy|polytechnic|ltd|limited|pvt|private|inc|llp|llc|gmbh|corporation|corp|company|technologies|technology|solutions|systems|labs|software|services|consultancy|consulting|hospital|hospitals|clinic|bank|industries|enterprises|foundation|trust|associates|group|studio|studios|media|foods|motors|council|department|ministry)\b/i;

type Category = "role" | "degree" | "organisation";

function categoryOf(text: string): Category | null {
  if (DEGREE.test(text) && !/^(?:x|a)\b/i.test(text)) return "degree";
  if (ORGANISATION.test(text)) return "organisation";
  return ROLE_WORDS.test(text) ? "role" : null;
}

interface Group {
  headers: number;
  dated: boolean;
  content: number;
  first: Pick<Item, "bold" | "size">;
  last: Pick<Item, "bold" | "size">;
  seen: Set<Category>;
  /** Where dates should be inserted: straight after the title line. */
  titleAt: number;
}

const sameLook = (a: Pick<Item, "bold" | "size">, b: Pick<Item, "bold" | "size">) => a.bold === b.bold && Math.abs(a.size - b.size) < 0.6;

function startsNew(group: Group | undefined, item: Item, dated: boolean, category: Category | null): boolean {
  if (!group || group.content > 0) return true;
  if (!group.headers) return false;
  if (dated && group.dated) return true;
  if (group.headers >= 4) return true;
  if (item.gap && group.dated) return true;
  if (category && group.seen.has(category) && (group.dated || group.headers >= 2)) return true;
  return group.headers >= 2 && sameLook(group.first, item) && !sameLook(group.first, group.last);
}

/** Picks the dates that belong to the line, not a year inside a sentence. */
function datesOfLine(text: string): DateSpan | undefined {
  const spans = findDates(text);
  const range = spans.find((span) => span.start);
  if (range) return range;
  const single = spans.at(-1);
  if (!single) return undefined;
  const before = text.slice(0, single.from).trim();
  const after = text.slice(single.to).trim();
  // Marks may follow the year: "State Board 2021 85%", "2020 | 74%", "2026, CGPA 8.1/10".
  return !before || /^[)\].,;|\s]*(?:(?:with|cgpa|gpa|percentage|marks|aggregate)?[\s:–-]*[\d.]+\s*(?:%|\/\s*\d+|cgpa|gpa)[)\s]*)?$/i.test(after) ? single : undefined;
}

/** "(6 months)" behind the dates, as LinkedIn writes it. The dates already say it. */
const LENGTH = /\(\s*(?:\d+\s*(?:years?|yrs?))?\s*(?:\d+\s*(?:months?|mos?))?\s*\)/gi;

function withoutDates(text: string, span: DateSpan | undefined): string {
  const rest = span ? `${text.slice(0, span.from)}  ${text.slice(span.to)}`.replace(LENGTH, " ") : text;
  return rest
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/^[\s|,;:·–—-]+|[\s|,;(·–—-]+\.?$/g, "")
    .trim();
}

/** A row of a table is one entry: the degree, its dates, and the other cells on the line below. */
function rowToBlocks(cells: string[]): NewBlock[] {
  const at = cells.findIndex((cell) => datesOfLine(cell));
  const span = at === -1 ? undefined : datesOfLine(cells[at]);
  const [title, ...details] = cells.map((cell, index) => (index === at ? withoutDates(cell, span) : cell)).filter(Boolean);
  const blocks: NewBlock[] = [{ role: "entry", text: title ?? cells[0] }];
  if (title && span) blocks.push({ role: "dates", text: span.text });
  if (details.length) blocks.push({ role: "detail", text: details.join(", ") });
  return blocks;
}

const isSentence = (text: string) => {
  const words = text.split(/\s+/).length;
  return text.length > 110 || (/[.!]$/.test(text) && words > 7) || words > 16 || isActionLine(text);
};

export function entriesToBlocks(items: Item[]): NewBlock[] {
  const blocks: NewBlock[] = [];
  let group: Group | undefined;
  let header = "";
  let waitingDates = "";
  /** Dates on their own line wait for a title. If none comes, they become the title, so they are never lost. */
  const keepWaitingDates = () => {
    if (waitingDates) blocks.push({ role: "entry", text: waitingDates });
    waitingDates = "";
  };

  for (const item of items) {
    if (item.bullet) {
      keepWaitingDates();
      blocks.push({ role: "bullet", text: item.text.replace(/\s{2,}/g, " ") });
      if (group) group.content++;
      continue;
    }
    if (isTableHeader(item.text)) {
      header = item.text;
      continue;
    }
    if (header && splitCells(item.text).length > 1) {
      keepWaitingDates();
      group = { headers: 1, dated: true, content: 0, first: item, last: item, seen: new Set(), titleAt: blocks.length };
      blocks.push(...rowToBlocks(readRow(item.text, header)));
      continue;
    }
    const span = datesOfLine(item.text);
    const rest = withoutDates(item.text, span);
    if (isSentence(rest) && !(span?.start && group && !group.dated && rest.length < 110)) {
      keepWaitingDates();
      blocks.push({ role: "text", text: item.text.replace(/\s{2,}/g, " ") });
      if (group) group.content++;
      continue;
    }
    const category = categoryOf(rest);
    const pipes = rest.split(/\s+\|\s+/).length;
    const cells = pipes > 2 ? splitCells(rest) : rest.split(/\s{2,}/).filter(Boolean);
    if (startsNew(group, item, Boolean(span), category)) {
      group = { headers: 0, dated: false, content: 0, first: item, last: item, seen: new Set(), titleAt: blocks.length };
      keepWaitingDates();
    }
    const current = group as Group;
    if (rest) {
      const isTitle = current.headers === 0;
      if (isTitle) current.titleAt = blocks.length;
      // A table row has several cells: the first is the title, the others are details.
      const [title, details] = isTitle && cells.length > 2 ? [cells[0], cells.slice(1).join(", ")] : [cells.join(", "), ""];
      blocks.push({ role: isTitle ? "entry" : "detail", text: title });
      if (details) blocks.push({ role: "detail", text: details });
      current.headers++;
      current.last = item;
      if (category) current.seen.add(category);
      if (isTitle && waitingDates) {
        blocks.splice(current.titleAt + 1, 0, { role: "dates", text: waitingDates });
        waitingDates = "";
      }
    }
    if (span) {
      if (current.headers === 0) waitingDates = span.text;
      else if (current.dated) blocks.push({ role: "detail", text: span.text });
      else blocks.splice(current.titleAt + 1, 0, { role: "dates", text: span.text });
      current.dated = true;
    }
  }
  keepWaitingDates();
  return blocks;
}
