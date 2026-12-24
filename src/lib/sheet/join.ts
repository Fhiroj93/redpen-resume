import { hasRoomFor, rightEdges } from "../documents/edges";
import type { ReadDocument, TextLine } from "../documents/read-document";
import { beginsItem } from "../resume/lists";
import { BULLET } from "../resume/words";
import { findDates } from "./dates";

/** One bullet, paragraph or short line, with the lines a page break or a PDF had split joined again. */
export interface Item {
  text: string;
  bullet: boolean;
  bold: boolean;
  size: number;
  /** True when there is an empty line or a clear gap above. */
  gap: boolean;
}

interface OpenItem extends Item {
  x: number;
  y: number;
  right: number;
  page: number;
  column: number;
  /** Length of the last line that was added, not of the whole item. */
  lastLength: number;
}

/** A hyphen at the end of a line stays when the word is normally written with one: "cross-" + "functional". */
const KEEPS_HYPHEN = /\b(?:cross|co|self|full|front|back|end|real|high|low|long|short|multi|non|pre|post|well|third|two|three|part|on|in|off|data|user|test|event|object|problem|decision|client|customer|cost|e|re|semi|large|small|open|cloud|state|role|time|day|month|year|follow|hands|detail)-$/i;

function glue(first: string, second: string): string {
  if (/[a-z]-$/i.test(first) && /^[a-z]/.test(second)) return KEEPS_HYPHEN.test(first) ? first + second : first.slice(0, -1) + second;
  return `${first} ${second}`;
}

/** "Mathematics Teacher      June 2017 - Present": dates at the right edge end the line, however full it looks. */
const endsWithDate = (text: string) => findDates(text).some((span) => span.to >= text.length - 2);
const isDatedTitle = (text: string) => endsWithDate(text) && (text.length < 75 || /\s{2,}/.test(text));

const ENDS_WITH_ADDRESS = /(?:^|[\s|])\S*(?:@|:\/\/|www\.|\.\w{2,6}\/)\S*$/;
const STARTS_WITH_ADDRESS = /^\S*(?:@|:\/\/|www\.|\.\w{2,6}\/)/;

function continuesInPdf(last: OpenItem, line: TextLine, text: string, edge: number): boolean {
  if (!last.bullet && isDatedTitle(last.text)) return false;
  // "Place: Guntur" after a full stop starts something new.
  if (/[.!?]$/.test(last.text) && /^\p{Lu}[^:.]{1,26}:\s/u.test(text)) return false;
  if (line.column !== last.column || Math.abs(line.size - last.size) > 1.2 || line.bold !== last.bold) return false;
  const gap = line.y - last.y;
  if (line.page === last.page && (gap <= 0 || gap > line.size * 1.95)) return false;
  // Rows of a table.
  if (/\S\s{2,}\S.*\s{2,}\S/.test(text) || /\S\s{2,}\S.*\s{2,}\S/.test(last.text)) return false;
  // The second row of a bullet is indented in careful files. In others it starts under the dot.
  const isSmall = /^[a-z(&]/.test(text);
  // An address is complete. What stands below it is the next detail, unless the line goes on with "| github.com/asha".
  if (ENDS_WITH_ADDRESS.test(last.text) && !/^[|·,]/.test(text) && (!isSmall || STARTS_WITH_ADDRESS.test(text))) return false;
  if (last.bullet ? line.x < last.x - (isSmall ? 14 : 2) : Math.abs(line.x - last.x) > 14) return false;
  // Every item of a list has its bullet, so a line without one that starts small goes on with the item above.
  if (last.bullet && isSmall) return true;
  // Some lists have neither bullets nor an indent. There only the verb shows that a full line was the end of an item.
  if (!/[.!?]$/.test(last.text) && beginsItem(last.text, text)) return false;
  return !hasRoomFor(text, { x: last.x, right: last.right, length: last.lastLength }, edge);
}

/** In a list of skills or contact details every line is its own thing, unless a comma or a small letter says otherwise. */
function continuesList(last: string, text: string): boolean {
  return /[,&/]$/.test(last) || /^[a-z(]/.test(text) || (last.includes(",") && text.includes(","));
}

const SCHOOL_OR_COMPANY = /^\p{Lu}.*\b(?:School|University|College|Institute|Academy|Polytechnic|Ltd\.?|Limited|Inc\.?)$/u;

function continuesInText(last: OpenItem, line: TextLine, text: string): boolean {
  if (line.y - last.y > 1 || endsWithDate(last.text)) return false;
  // Rows of a table that was pasted as "Course | College | Year".
  if (/\s\|\s/.test(text) && /\s\|\s/.test(last.text)) return false;
  if (/^[a-z(&]/.test(text) && !/[.!?:]$/.test(last.text)) return last.lastLength > 24;
  return last.lastLength > 62 && !/[.!?:;]$/.test(last.text) && text.length > 3 && !/^[^:]{2,28}:\s/.test(text) && !beginsItem(last.text, text);
}

/** "Stock Portfolio Analysis" between two bullets is the title of the next project, not the end of the last line. */
function isTitleBefore(text: string, next: TextLine | undefined): boolean {
  const words = text.split(/\s+/);
  const capitals = words.filter((word) => /^[^a-z]/.test(word)).length;
  return Boolean(next && BULLET.test(next.text)) && words.length <= 14 && /^\p{Lu}/u.test(text) && !/[.,;:]$/.test(text) && capitals / words.length >= 0.6;
}

/** "single" keeps every line apart: contact details in a side column are never sentences. */
export type JoinMode = "sentences" | "list" | "single";

export function joinLines(lines: TextLine[], document: ReadDocument, mode: JoinMode = "sentences"): Item[] {
  const edgeOf = rightEdges(document.lines);
  const items: OpenItem[] = [];
  let loneBullet = false;
  for (const [index, line] of lines.entries()) {
    const bullet = BULLET.test(line.text);
    const text = line.text.replace(BULLET, "").trim();
    if (!text || /^[•\-–]$/.test(line.text.trim())) {
      // Some files put the bullet symbol on its own line.
      loneBullet = true;
      continue;
    }
    const last = items.at(-1);
    const isNew = bullet || loneBullet;
    const dated = text.length < 70 && (endsWithDate(text) || findDates(text).some((span) => span.start));
    const joins =
      last &&
      !isNew &&
      !dated &&
      mode !== "single" &&
      (mode !== "list" || continuesList(last.text, text)) &&
      (last.bullet || !SCHOOL_OR_COMPANY.test(text)) &&
      (document.kind === "pdf"
        ? continuesInPdf(last, line, text, edgeOf(line))
        : document.kind === "text" && !(last.bullet && isTitleBefore(text, lines[index + 1])) && continuesInText(last, line, text));
    if (joins) {
      last.text = glue(last.text, text);
      Object.assign(last, { y: line.y, right: line.right, page: line.page, lastLength: text.length });
    } else {
      const away = last ? line.y - last.y : 0;
      const gap = document.kind === "pdf" ? line.page === last?.page && away > line.size * 1.8 : document.kind === "text" && away > 1;
      items.push({ text, bullet: isNew, bold: line.bold, size: line.size, gap, x: line.x, y: line.y, right: line.right, page: line.page, column: line.column, lastLength: text.length });
    }
    loneBullet = false;
  }
  return items;
}
