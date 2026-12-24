import type { ReadDocument, TextLine } from "../documents/read-document";
import { knownHeading, type SectionKind } from "./headings";
import { splitSections, type Section } from "./sections";
import { findSkills, type SkillHit } from "./skills";
import { isTableHeader, splitCells } from "./tables";
import { BULLET, ROLE_WORDS } from "./words";

export interface YearMonth {
  year: number;
  month: number;
}

export interface Entry {
  title: string;
  organisation: string;
  start?: YearMonth;
  end?: YearMonth;
  current: boolean;
  /** Length in months, or undefined when the dates are missing. */
  months?: number;
  dateText: string;
  bullets: string[];
}

export interface Contact {
  email?: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  github?: string;
  website?: string;
}

export interface Resume {
  name?: string;
  contact: Contact;
  summary: string;
  sections: Section[];
  experience: Entry[];
  education: Entry[];
  projects: Entry[];
  /** Skills named in the skills section. */
  listedSkills: SkillHit[];
  /** Every skill found anywhere in the document. */
  skills: SkillHit[];
  /** Months of work, counting overlapping jobs once. */
  experienceMonths: number;
  text: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const POINT = `(?:${MONTH}\\.?,?\\s*'?(?:(?:19|20)\\d{2}|\\d{2}\\b)|(?:0?[1-9]|1[0-2])\\s*[/.-]\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const NOW = "(?:present|current(?:ly)?|now|today|till\\s*(?:date|now)|to\\s*date|ongoing)";
const RANGE = new RegExp(`(${POINT})\\s*(?:-|–|—|to|until|till)\\s*(${POINT}|${NOW})`, "i");
const SINGLE = new RegExp(`\\b(${POINT})`, "i");
export function parsePoint(text: string): YearMonth | undefined {
  const word = text.toLowerCase().match(/[a-z]{3}/);
  const numbers = text.match(/\d+/g) ?? [];
  let year = Number(numbers.at(-1));
  if (!numbers.length) return undefined;
  if (year < 100) year += year > 60 ? 1900 : 2000;
  if (word && MONTHS.includes(word[0])) return { year, month: MONTHS.indexOf(word[0]) + 1 };
  if (numbers.length > 1) return { year, month: Number(numbers[0]) };
  return { year, month: 0 };
}

const monthIndex = (point: YearMonth, fallback: number) => point.year * 12 + ((point.month || fallback) - 1);

/** Joins lines that a PDF wrapped, so each bullet or paragraph is one string again. */
function toItems(lines: TextLine[]): { text: string; bullet: boolean; bold: boolean }[] {
  const items: { text: string; bullet: boolean; bold: boolean; x: number; y: number; size: number; page: number }[] = [];
  for (const line of lines) {
    const bullet = BULLET.test(line.text);
    const text = line.text.replace(BULLET, "").trim();
    if (!text) continue;
    const last = items.at(-1);
    const wrapped =
      last?.bullet &&
      !bullet &&
      !line.bold &&
      line.right > 0 &&
      line.x > last.x + 2 &&
      !RANGE.test(text) &&
      (line.page !== last.page || line.y - last.y < line.size * 2.1);
    if (last && wrapped) {
      last.text += (last.text.endsWith("-") ? "" : " ") + text;
      last.y = line.y;
      last.page = line.page;
    } else items.push({ text, bullet, bold: line.bold, x: line.x, y: line.y, size: line.size, page: line.page });
  }
  return items;
}

function readHeader(headerLines: string[]): Omit<Entry, "bullets"> {
  const joined = headerLines.join("  |  ");
  const range = joined.match(RANGE);
  const single = range ? null : joined.match(SINGLE);
  const current = Boolean(range && new RegExp(`^${NOW}$`, "i").test(range[2]));
  const start = parsePoint(range?.[1] ?? "");
  const end = current ? undefined : parsePoint(range?.[2] ?? single?.[1] ?? "");
  const today = new Date();
  const last = current ? today.getFullYear() * 12 + today.getMonth() : end && monthIndex(end, 12);
  const months = start && last !== undefined ? Math.max(1, last - monthIndex(start, 1) + 1) : undefined;

  const parts = headerLines
    .flatMap((line) => line.replace(RANGE, "  ").replace(range ? /$^/ : SINGLE, "  ").split(/\s{2,}|\s+[|•·]\s+|\s+[–—-]\s+|\t| at (?=[A-Z])/))
    .map((part) => part.replace(/^[\s,|()–—-]+|[\s,|(–—-]+$/g, "").trim())
    .filter((part) => part.length > 1);
  const role = parts.findIndex((part) => ROLE_WORDS.test(part));
  const title = parts[role === -1 ? 0 : role] ?? "";
  const organisation = parts.find((part, index) => index !== (role === -1 ? 0 : role)) ?? "";
  const comma = organisation ? null : title.match(/^(.+?),\s+(.+)$/);
  return {
    title: comma ? comma[1] : title,
    organisation: comma ? comma[2] : organisation,
    start,
    end,
    current,
    months: months !== undefined && months < 720 ? months : undefined,
    dateText: range?.[0] ?? single?.[1] ?? "",
  };
}

export function readEntries(lines: TextLine[]): Entry[] {
  const groups: { header: string[]; bullets: string[]; dated: boolean }[] = [];
  const hasTable = lines.some((line) => isTableHeader(line.text));
  for (const item of toItems(lines)) {
    if (isTableHeader(item.text)) continue;
    const group = groups.at(-1);
    if (item.bullet) {
      if (group) group.bullets.push(item.text);
      else groups.push({ header: [], bullets: [item.text], dated: false });
      continue;
    }
    const dated = RANGE.test(item.text);
    const isSentence = item.text.length > 90 || (/[.]$/.test(item.text) && item.text.split(" ").length > 8);
    if (group && isSentence && !dated) {
      group.bullets.push(item.text);
      continue;
    }
    const isRow = hasTable && splitCells(item.text).length > 1;
    const startsNew = !group || isRow || group.bullets.length > 0 || (dated && group.dated) || group.header.length >= 4;
    if (startsNew) groups.push({ header: [item.text], bullets: [], dated });
    else {
      group.header.push(item.text);
      group.dated ||= dated;
    }
  }
  return groups.filter((group) => group.header.length || group.bullets.length).map((group) => ({ ...readHeader(group.header), bullets: group.bullets }));
}

function findPhone(text: string): string | undefined {
  for (const match of text.matchAll(/(?:\+|\()?\d[\d\s().-]{7,18}\d/g)) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) continue;
    if (/^(19|20)\d{2}\s*[-–.]\s*(19|20)\d{2}$/.test(match[0].trim())) continue;
    return match[0].trim();
  }
  return undefined;
}

function findContact(document: ReadDocument, top: TextLine[]): Contact {
  const text = `${document.text}\n${document.signals.headerFooterText}`;
  const links = [...document.links, ...(text.match(/(?:https?:\/\/|www\.)[^\s|,;)>\]]+|\b(?:linkedin|github)\.com\/[^\s|,;)>\]]+/gi) ?? [])];
  const pick = (pattern: RegExp) => links.find((link) => pattern.test(link))?.replace(/[.,]+$/, "");
  const location = top
    .flatMap((line) => line.text.split(/\s{2,}|\s*[|•·]\s*/))
    .map((part) => part.trim())
    .find((part) => /^[A-Z][A-Za-z.' -]{1,28},\s*[A-Z][A-Za-z.' -]{1,28}(?:,\s*[A-Z][A-Za-z.' -]{1,28})?(?:\s*-?\s*\d{5,6})?$/.test(part) && !ROLE_WORDS.test(part));
  return {
    email: text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0].replace(/\.$/, ""),
    phone: findPhone(top.map((line) => line.text).join("\n")) ?? findPhone(document.signals.headerFooterText),
    location,
    linkedin: pick(/linkedin\.com\/in\//i),
    github: pick(/github\.com\/[^/]+\/?$/i) ?? pick(/github\.com/i),
    website: links.find((link) => !/linkedin\.com|github\.com|mailto:|google\.com|credly|coursera|udemy/i.test(link)),
  };
}

/** The lines near the top of the first page, in every column. A name is not always in the first column. */
function topOfPage(document: ReadDocument): TextLine[] {
  const first = document.lines.filter((line) => line.page === 1);
  if (document.kind !== "pdf") return first.slice(0, 12);
  const start = Math.min(...first.map((line) => line.y));
  return first.filter((line) => line.y - start < 170).sort((a, b) => a.y - b.y);
}

function findName(top: TextLine[]): string | undefined {
  const isName = (text: string) =>
    /^[\p{L}][\p{L}.'’ -]{1,48}$/u.test(text) && text.split(/\s+/).length <= 5 && !ROLE_WORDS.test(text) && !/\b(resume|résumé|curriculum|vitae|cv|profile|contact)\b/i.test(text);
  const candidates = top.flatMap((line) => {
    const text = line.text.split(/\s{2,}|\s*[|•·]\s*/)[0].trim();
    return isName(text) && !knownHeading(text) ? [{ text, size: line.size }] : [];
  });
  return candidates.sort((a, b) => b.size - a.size)[0]?.text;
}

function totalMonths(entries: Entry[]): number {
  const today = new Date();
  const spans = entries
    .filter((entry) => entry.start && entry.months)
    .map((entry) => {
      const from = monthIndex(entry.start as YearMonth, 1);
      const to = entry.current || !entry.end ? today.getFullYear() * 12 + today.getMonth() : monthIndex(entry.end, 12);
      return [from, Math.max(from, to)] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let reached = -Infinity;
  for (const [from, to] of spans) {
    if (to <= reached) continue;
    total += to - Math.max(from, reached + 1) + 1;
    reached = to;
  }
  return total;
}

export function parseResume(document: ReadDocument): Resume {
  const sections = splitSections(document.lines);
  const linesOf = (kind: SectionKind) => sections.filter((section) => section.kind === kind).flatMap((section) => section.lines);
  const top = [...(sections[0]?.title ? [] : (sections[0]?.lines ?? [])), ...linesOf("contact")];
  const topLines = top.length ? top : document.lines.slice(0, 10);
  const experience = readEntries(linesOf("experience"));
  const skillText = linesOf("skills")
    .map((line) => line.text.replace(BULLET, ""))
    .join("\n");
  return {
    name: findName(topOfPage(document)),
    contact: findContact(document, [...topLines, ...topOfPage(document)]),
    summary: toItems(linesOf("summary"))
      .map((item) => item.text)
      .join(" "),
    sections,
    experience,
    education: readEntries(linesOf("education")),
    projects: readEntries(linesOf("projects")),
    listedSkills: findSkills(skillText),
    skills: findSkills(document.text),
    experienceMonths: totalMonths(experience),
    text: document.text,
  };
}
