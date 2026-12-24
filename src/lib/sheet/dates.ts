import type { YearMonth } from "../resume/parse";

/** Finds date ranges the way people write them on résumés: "Jan 2022 – Present", "05/2023 to 08/2023", "2019-23", "May – July 2023". */

export type DateStyle = "short" | "long" | "number" | "year";

export interface DateSpan {
  from: number;
  to: number;
  text: string;
  start?: YearMonth;
  end?: YearMonth;
  current: boolean;
  /** How each end is written, used to spot mixed formats. */
  styles: DateStyle[];
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?";
const YEAR = "(?:19|20)\\d{2}(?!\\d)";
const SHORT_YEAR = "[’'‘]?\\d{2}(?!\\d)";
const POINT = `(?:\\b${MONTH}(?:\\s+\\d{1,2},)?[\\s,\\-–/]*(?:${YEAR}|${SHORT_YEAR})|(?<!\\d)(?:0?[1-9]|1[0-2])\\s?[/.\\-]\\s?${YEAR}|(?<!\\d)${YEAR})`;
const NOW = "(?:present|current(?:ly)?|now|today|till\\s*(?:date|now)|to\\s*date|ongoing|pursuing|date|heute|aujourd[’']hui|actualidad|presente|oggi|heden)\\b";
const JOIN = "\\s*(?:-|–|—|~|\\bto\\b|\\buntil\\b|\\btill\\b)\\s*";
const FUTURE = "(?:\\((?:expected|anticipated)\\)|\\bexpected\\b)";

const RANGE = new RegExp(`(?:(${POINT})|(\\b${MONTH}))${JOIN}(?:(${POINT})|(${NOW}))`, "gi");
/** "2019-23" and "2019-20", the usual way to write a college year in India. */
const SCHOOL_YEARS = new RegExp(`(?<!\\d)(${YEAR})\\s*[-–—/]\\s*(\\d{2})(?!\\d)`, "g");
const OPEN = new RegExp(`(?:\\bsince\\s+(${POINT})|(${POINT})\\s*(?:-|–|—)\\s*$|(${POINT})\\s+onwards?\\b)`, "gi");
const SINGLE = new RegExp(`(?:${FUTURE}\\s*)?(${POINT})(?:\\s*${FUTURE})?`, "gi");

/** "May", "June" and "July" look the same in short and long formats, so they have no style of their own. */
const SHORT_NAMES = new Set(["may", "june", "july"]);

export function readPoint(text: string): { point: YearMonth; style?: DateStyle } | undefined {
  const word = text.toLowerCase().match(/[a-z]{3,}/)?.[0];
  const numbers = text.replace(/\s\d{1,2},/, " ").match(/\d+/g) ?? [];
  if (!numbers.length) return undefined;
  let year = Number(numbers.at(-1));
  if (year < 100) year += year > 60 ? 1900 : 2000;
  const month = word ? MONTH_NAMES.findIndex((name) => name.toLowerCase().startsWith(word.slice(0, 3))) + 1 : 0;
  if (month) return { point: { year, month }, style: !word || SHORT_NAMES.has(word) ? undefined : word.length > 4 ? "long" : "short" };
  if (numbers.length > 1) return { point: { year, month: Number(numbers[0]) }, style: "number" };
  return { point: { year, month: 0 }, style: "year" };
}

function overlaps(spans: DateSpan[], from: number, to: number): boolean {
  return spans.some((span) => from < span.to && to > span.from);
}

export function findDates(text: string): DateSpan[] {
  const spans: DateSpan[] = [];
  const add = (match: RegExpMatchArray, start: string | undefined, end: string | undefined, current: boolean) => {
    const from = match.index ?? 0;
    const to = from + match[0].trimEnd().length;
    if (overlaps(spans, from, to)) return;
    const first = start ? readPoint(start) : undefined;
    const last = end ? readPoint(end) : undefined;
    spans.push({
      from,
      to,
      text: text.slice(from, to),
      start: first?.point,
      end: last?.point,
      current,
      styles: [first?.style, last?.style].filter((style): style is DateStyle => Boolean(style)),
    });
  };

  for (const match of text.matchAll(RANGE)) {
    const end = match[3];
    // "May – July 2023": the first month borrows the year from the second.
    const start = match[1] ?? (end ? `${match[2]} ${readPoint(end)?.point.year ?? ""}` : undefined);
    if (start) add(match, start, end, Boolean(match[4]));
  }
  for (const match of text.matchAll(SCHOOL_YEARS)) {
    const year = Number(match[1]);
    const end = Math.floor(year / 100) * 100 + Number(match[2]);
    if (end > year && end - year <= 12) add(match, match[1], String(end), false);
  }
  for (const match of text.matchAll(OPEN)) add(match, match[1] ?? match[2] ?? match[3], undefined, true);
  for (const match of text.matchAll(SINGLE)) add(match, undefined, match[1], false);
  return spans.sort((a, b) => a.from - b.from);
}

const index = (point: YearMonth, fallback: number) => point.year * 12 + ((point.month || fallback) - 1);
export const startIndex = (point: YearMonth) => index(point, 1);
export const endIndex = (point: YearMonth) => index(point, 12);
export const nowIndex = (now: Date) => now.getFullYear() * 12 + now.getMonth();

/** Length in months, counting the first and the last month. */
export function monthsOf(span: Pick<DateSpan, "start" | "end" | "current">, now: Date): number | undefined {
  if (!span.start) return undefined;
  const last = span.current ? nowIndex(now) : span.end && endIndex(span.end);
  if (last === undefined) return undefined;
  const months = last - startIndex(span.start) + 1;
  return months > 0 && months < 720 ? months : undefined;
}

export function writePoint(point: YearMonth, style: DateStyle): string {
  if (!point.month || style === "year") return String(point.year);
  if (style === "number") return `${String(point.month).padStart(2, "0")}/${point.year}`;
  const name = MONTH_NAMES[point.month - 1];
  return `${style === "short" ? name.slice(0, 3) : name} ${point.year}`;
}

/** Rewrites a range in one style: "05/2023 to 8/2023" becomes "May 2023 – Aug 2023". */
export function writeSpan(span: DateSpan, style: DateStyle): string {
  const end = span.current ? "Present" : span.end && writePoint(span.end, style);
  return [span.start && writePoint(span.start, style), end].filter(Boolean).join(" – ");
}
