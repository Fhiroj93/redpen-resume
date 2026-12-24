/** Finds what changed between two versions of a line, word by word, so that the pencil marks exactly that and nothing else. */

export interface Change {
  /** The words that go, as a place in the old line. Empty when words are only added. */
  from: number;
  to: number;
  /** The words that come instead. */
  text: string;
}

interface Word {
  text: string;
  start: number;
  end: number;
}

const wordsOf = (line: string): Word[] => [...line.matchAll(/\S+/g)].map((match) => ({ text: match[0], start: match.index, end: match.index + match[0].length }));
const bare = (word: Word) => word.text.toLowerCase().replace(/[.,;:]+$/, "");

/** The longest list of words that both lines share, in order. Returns pairs of places. */
function shared(before: Word[], after: Word[]): [number, number][] {
  const lengths = Array.from({ length: before.length + 1 }, () => new Uint16Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) lengths[i][j] = bare(before[i]) === bare(after[j]) ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < before.length && j < after.length; ) {
    if (bare(before[i]) === bare(after[j])) pairs.push([i++, j++]);
    else if (lengths[i + 1][j] >= lengths[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export function changesBetween(before: string, after: string): Change[] {
  const old = wordsOf(before);
  const fresh = wordsOf(after);
  // One or two short words that happen to be the same between two changes are part of the change.
  const pairs = shared(old, fresh);
  const changes: { i: number; iEnd: number; j: number; jEnd: number }[] = [];
  let [i, j] = [0, 0];
  for (const [a, b] of [...pairs, [old.length, fresh.length] as [number, number]]) {
    if (a > i || b > j) {
      const last = changes.at(-1);
      const gap = last ? old.slice(last.iEnd, i).map((word) => word.text).join(" ") : "";
      if (last && i - last.iEnd <= 1 && gap.length <= 3) Object.assign(last, { iEnd: a, jEnd: b });
      else changes.push({ i, iEnd: a, j, jEnd: b });
    }
    [i, j] = [a + 1, b + 1];
  }
  return changes.map(({ i: from, iEnd, j: start, jEnd }) => ({
    from: old[from]?.start ?? before.length,
    to: iEnd > from ? old[iEnd - 1].end : (old[from]?.start ?? before.length),
    text: fresh.slice(start, jEnd).map((word) => word.text).join(" "),
  }));
}

/** The line as someone reads it who follows the pencil: marked words out, written words in. */
export function asDrawn(line: string, changes: Change[]): string {
  let result = "";
  let at = 0;
  for (const { from, to, text } of [...changes].sort((a, b) => a.from - b.from)) {
    result += line.slice(at, from);
    if (text) result += `${result && !result.endsWith(" ") ? " " : ""}${text} `;
    at = to;
    while (line[at] === " " && (text || !result || result.endsWith(" "))) at++;
  }
  return (result + line.slice(at)).replace(/\s+/g, " ").replace(/\s+([.,;])/g, "$1").trim();
}

/** Two short changes can be read between the lines. More would be a mess, and a new line in the note is clearer. */
export const canBeDrawn = (changes: Change[]) => changes.length > 0 && changes.length <= 2 && changes.every((change) => change.text.length <= 34);
