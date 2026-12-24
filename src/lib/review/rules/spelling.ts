import type { Block } from "../../sheet/types";
import { DIALECT_PAIRS } from "../data/dialect";
import { PRODUCT_NAMES } from "../data/names";
import { MISSPELLINGS } from "../data/spelling";
import { addressRanges, anchor, check, count, isInside, mark, phrasePattern } from "../tools";
import type { Findings, Mark, Rule } from "../types";

/** Spelling, the capitals of product names, and mixing British with American spelling. */

const pairs = (source: string, separator: string) =>
  source
    .trim()
    .split(/,\s*/)
    .filter(Boolean)
    .map((entry) => entry.split(separator).map((part) => part.trim()) as [string, string]);

const WRONG = new Map<string, string>();
const WRONG_PHRASES: { pattern: RegExp; right: string }[] = [];
for (const [wrong, right] of pairs(MISSPELLINGS, "=")) {
  if (wrong.includes(" ")) WRONG_PHRASES.push({ pattern: phrasePattern([wrong]), right });
  else WRONG.set(wrong, right);
}

const BRITISH = new Map(pairs(DIALECT_PAIRS, "/"));
/** British writers use these too: a computer program, to license, a meter on a machine. They prove nothing. */
const USED_BY_BOTH = new Set(["program", "programs", "license", "licenses", "meter", "meters", "dialog", "inquiry", "inquiries", "judgment"]);
const AMERICAN = new Map([...BRITISH].filter(([, american]) => !USED_BY_BOTH.has(american)).map(([british, american]) => [american, british]));

/** Looks up the spelling in lower case. "github" -> "GitHub". */
const NAMES = new Map(
  PRODUCT_NAMES.split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => [name.toLowerCase(), name]),
);
/** Also ordinary words. In lower case they may not be the product at all: "the rest", "soap", "android". */
const ALSO_WORDS = new Set(["rest", "soap", "ajax", "outlook", "android", "sap", "sem", "mis", "api", "apis", "sdk", "sql", "css", "html", "erp", "crm", "seo", "xml", "json", "ansys", "django"]);

/** Keeps the capitals of the original: "Recieved" -> "Received", "RECIEVED" -> "RECEIVED". */
function likeOriginal(original: string, right: string): string {
  if (/[A-Z]/.test(right)) return right;
  if (original.length > 2 && original === original.toUpperCase()) return right.toUpperCase();
  return /^[A-Z]/.test(original) ? right.charAt(0).toUpperCase() + right.slice(1) : right;
}

function spellingMark(block: Block, from: number, wrong: string, right: string): Mark {
  return mark({
    rule: "spelling", score: "writing", shape: "strike", anchors: [anchor(block, from, from + wrong.length)], quote: wrong, insert: right,
    note: "Spelling", title: `“${wrong}” is misspelt`, why: "One spelling mistake is enough for some readers to stop. This one is easy to fix.",
    choices: [{ label: "Use this", edits: [{ type: "replace", block: block.id, from, to: from + wrong.length, text: right }], result: right }], weight: 78, tone: "fix",
  });
}

function spellingMarks(blocks: Block[]): Mark[] {
  return blocks.flatMap((block) => {
    const skip = addressRanges(block.text);
    const found = [...block.text.matchAll(/\p{L}[\p{L}'’]*/gu)].flatMap((match) => {
      const right = WRONG.get(match[0].toLowerCase());
      return right && !isInside(skip, match.index) ? [spellingMark(block, match.index, match[0], likeOriginal(match[0], right))] : [];
    });
    const phrases = WRONG_PHRASES.flatMap(({ pattern, right }) => [...block.text.matchAll(pattern)].map((match) => spellingMark(block, match.index, match[0], likeOriginal(match[0], right))));
    return [...found, ...phrases];
  });
}

interface WrongName {
  block: Block;
  from: number;
  word: string;
  right: string;
}

function wrongNames(blocks: Block[]): WrongName[] {
  const seen = new Set<string>();
  return blocks.flatMap((block) => {
    const skip = addressRanges(block.text);
    // A whole line in capitals is a style, not a mistake.
    if (block.text === block.text.toUpperCase()) return [];
    return [...block.text.matchAll(/[A-Za-z][A-Za-z0-9]*(?:[./][A-Za-z0-9]+)*/g)].flatMap((match) => {
      const word = match[0];
      const right = NAMES.get(word.toLowerCase());
      if (!right || right === word || isInside(skip, match.index) || seen.has(word)) return [];
      if (word === word.toLowerCase() && ALSO_WORDS.has(word)) return [];
      // "JAVASCRIPT" in a list of capitals is loud but not wrong.
      if (word === word.toUpperCase() && word.length > 3) return [];
      seen.add(word);
      return [{ block, from: match.index, word, right }];
    });
  });
}

/** One note for all of them, with a circle around each. */
function namesMark(names: WrongName[]): Mark[] {
  if (!names.length) return [];
  const [first] = names;
  const pairs = names.slice(0, 5).map(({ word, right }) => `“${word}” is ${right}`).join(", ");
  return [
    mark({
      rule: "name-capitals", score: "writing", shape: "circle", anchors: names.slice(0, 5).map(({ block, from, word }) => anchor(block, from, from + word.length)), key: "names", quote: names.map(({ word }) => word).join(", "),
      insert: names.length === 1 ? first.right : undefined, note: names.length > 1 ? "Check these capitals" : `It is ${first.right}`, title: names.length > 1 ? "Names of tools with wrong capitals" : `It is written ${first.right}`,
      why: `${names.length > 1 ? `${pairs}. ` : ""}People who use a tool every day notice at once. The right spelling shows that you use it too.`,
      choices: [{ label: names.length > 1 ? `Fix all ${names.length}` : "Use this", edits: names.map(({ block, from, word, right }) => ({ type: "replace", block: block.id, from, to: from + word.length, text: right })), result: names.map(({ right }) => right).join(", ") }],
      weight: 41 + names.length, tone: "fix",
    }),
  ];
}

/** Points at the spelling that is used less often, and offers to change every one of them. */
function dialectMark(blocks: Block[]): Mark | null {
  const british: { block: Block; from: number; word: string }[] = [];
  const american: typeof british = [];
  for (const block of blocks) {
    if (block.role !== "bullet" && block.role !== "text") continue;
    for (const match of block.text.matchAll(/[A-Za-z]+/g)) {
      const word = match[0].toLowerCase();
      // Names in the middle of a sentence keep their own spelling: "World Health Organization".
      if (match.index > 0 && /^[A-Z]/.test(match[0])) continue;
      const use = { block, from: match.index, word: match[0] };
      if (BRITISH.has(word)) british.push(use);
      else if (AMERICAN.has(word)) american.push(use);
    }
  }
  if (!british.length || !american.length) return null;
  const [few, many, name, table] = british.length < american.length ? ([british, american, "American", BRITISH] as const) : ([american, british, "British", AMERICAN] as const);
  const [first] = few;
  const fixed = likeOriginal(first.word, table.get(first.word.toLowerCase()) ?? first.word);
  return mark({
    rule: "dialect", score: "writing", shape: "underline", anchors: few.slice(0, 4).map(({ block, from, word }) => anchor(block, from, from + word.length)), quote: few.map(({ word }) => word).join(", "), insert: few.length === 1 ? fixed : undefined,
    note: "Pick one English", title: "British and American spelling are mixed",
    why: `“${many[0].word}” is ${name} spelling, “${first.word}” is not. Both are correct. Using both on one page looks careless.`,
    choices: [{ label: `Make it all ${name}`, edits: few.map(({ block, from, word }) => ({ type: "replace", block: block.id, from, to: from + word.length, text: likeOriginal(word, table.get(word.toLowerCase()) ?? word) })) }],
    weight: 30, tone: "fix",
  });
}

export const spelling: Rule = ({ sheet, english }): Findings => {
  if (!english) return { checks: [], marks: [] };
  const blocks = sheet.blocks.filter((block) => block.role !== "name");
  const wrong = spellingMarks(blocks);
  const names = wrongNames(blocks);
  const dialect = dialectMark(blocks);
  return {
    checks: [
      check("writing", "spelling", "Spelling", 12, 1 - wrong.length * 0.25, wrong.length ? `${count(wrong.length, "mistake")}: ${wrong.slice(0, 4).map((item) => item.quote).join(", ")}.` : "No common mistakes found. We know about 1,000 of them, so still ask a friend to read it."),
      check("writing", "names", "Names of tools", 4, 1 - names.length * 0.34, names.length ? `${names.slice(0, 4).map(({ word, right }) => `${word} is written ${right}`).join(", ")}.` : "Written the way their makers write them."),
      check("writing", "dialect", "One kind of English", 3, dialect ? 0 : 1, dialect ? "British and American spelling are mixed." : "British or American, but not both."),
    ],
    marks: [...wrong, ...namesMark(names), ...(dialect ? [dialect] : [])],
  };
};
