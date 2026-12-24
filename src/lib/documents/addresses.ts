import type { TextLine } from "./layout";

/** A web address at the end of a line that stops after a hyphen or a slash: "linkedin.com/in/asha-". */
const UNFINISHED = /(?:(?:https?:\/\/|www\.)[^\s|,;]*[-/]|(?:^|[\s|(:])(?:[a-z0-9-]+\.)+(?:com|in|io|dev|me|org|net|app|co|ai|page|site|tech|xyz)\/(?:[^\s|,;]*[-/])?)$/i;
/** After these a name must follow. Other addresses may really end with a slash. */
const WANTS_NAME = /(?:linkedin\.com\/(?:in\/)?|(?:github|gitlab|behance|dribbble|medium|kaggle|leetcode|hackerrank)\.(?:com|net)\/)$/i;

/** The first word of a line, with a label such as "(LinkedIn)" behind it. */
const FIRST_WORD = /^([\w.~%#?=&+/-]+)(\s\([^)]{2,20}\))?(?=$|[\s|,;])/;

function secondHalf(first: string, next: string): { half: string; rest: string } | null {
  if (!UNFINISHED.test(first)) return null;
  const [half, word] = next.match(FIRST_WORD) ?? [];
  if (!half || !word) return null;
  const looksRight = first.endsWith("-") || WANTS_NAME.test(first) || (word === word.toLowerCase() && /[-_/.\d]/.test(word));
  return looksRight ? { half, rest: next.slice(half.length).replace(/^[\s|•·,;]+/, "") } : null;
}

/** Puts web addresses together again that did not fit on one line. */
export function joinBrokenAddresses(lines: TextLine[]): TextLine[] {
  const result: TextLine[] = [];
  let bottom = 0;
  for (const line of lines) {
    const last = result.at(-1);
    const isNext = last && line.column === last.column && line.y > bottom && line.y - bottom < line.size * 2.2;
    const found = isNext ? secondHalf(last.text, line.text) : null;
    bottom = line.y;
    if (last && found) result[result.length - 1] = { ...last, text: last.text + found.half };
    if (!found) result.push(line);
    else if (found.rest) result.push({ ...line, text: found.rest });
  }
  return result;
}
