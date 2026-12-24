import { isPlural, isSmallWord } from "../grammar";
import { ALSO_NOUNS, capitalise, inTense, isNounInIng, readVerb, TAKES_OBJECT, verbOf, verbOfNoun, type Tense, type Verb, type VerbForm } from "../verbs";

/** Several verbs in one line must all change together: "Maintaining the records and training new nurses". */

export interface Head {
  verbs: Verb[];
  /** The verbs as they were written, in lower case. */
  words: string[];
  end: number;
}

function verbAt(text: string, form: VerbForm): { verb: Verb; word: string; length: number } | null {
  const match = text.match(/^([A-Za-z-]+)(\s+(?:up|out|over|after)\b)?/);
  if (!match) return null;
  const [whole, word, particle] = match;
  const pair = particle && verbOf(whole.replace(/\s+/g, " "), form);
  if (pair) return { verb: pair, word: whole.toLowerCase(), length: whole.length };
  const verb = verbOf(word, form);
  return verb ? { verb, word: word.toLowerCase(), length: word.length } : null;
}

/** The verbs at the start of a text that share one object: "designing, building and testing | the app". */
export function readHead(text: string, form: VerbForm): Head | null {
  const first = verbAt(text, form);
  if (!first) return null;
  const head: Head = { verbs: [first.verb], words: [first.word], end: first.length };
  for (;;) {
    const link = text.slice(head.end).match(/^(?:\s*,\s*and\s+|\s+and\s+|\s*,\s*|\s*&\s*|\s*\/\s*)/i);
    if (!link) return head;
    const next = verbAt(text.slice(head.end + link[0].length), form);
    // "marketing and sales" is not a pair of verbs.
    if (!next) return null;
    head.verbs.push(next.verb);
    head.words.push(next.word);
    head.end += link[0].length + next.length;
  }
}

export function joinVerbs(verbs: Verb[], tense: Tense): string {
  const words = verbs.map((verb) => inTense(verb, tense));
  return capitalise(words.length < 2 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
}

type Reading = "verb" | "noun" | "unclear";

function classify(word: string, next: string, form: VerbForm): Reading {
  const known = readVerb(word).some((item) => item.form === form);
  const nextWord = next.match(/^[^\s,.;:]+/)?.[0] ?? "";
  const hasObject = Boolean(nextWord) && !isSmallWord(nextWord) && !/^(?:and|or|&)$/i.test(nextWord);
  const mustBeVerb = TAKES_OBJECT.test(next);
  if (form === "ing") {
    if (!/ing$/i.test(word)) return readVerb(word).some((item) => item.form === "base") && /^(?:the|a|an|all|our|their)\b/i.test(next) ? "unclear" : "noun";
    if (!hasObject) return "noun";
    if (!known) return "unclear";
    if (!isNounInIng(word) || mustBeVerb) return "verb";
    // "and reporting defects" is work, "and testing tools" is not. Nobody can be sure.
    return isPlural(nextWord.toLowerCase()) ? "unclear" : "noun";
  }
  if (!known) return /ing$/i.test(word) && verbOf(word, "ing") && mustBeVerb ? "unclear" : "noun";
  if (mustBeVerb) return "verb";
  const base = readVerb(word).find((item) => item.form === form)?.verb.base ?? "";
  if (ALSO_NOUNS.has(base)) return hasObject ? "unclear" : "noun";
  return "verb";
}

/**
 * Changes the other verbs of the line to the new tense. Returns null when a word could be a verb or a noun:
 * then no new sentence is offered, because half of them would be wrong.
 */
export function convertLater(rest: string, form: VerbForm, tense: Tense): string | null {
  let unclear = false;
  const nounsDone = rest.replace(/((?:,\s*(?:and\s+)?|\s+and\s+|\s*&\s*))(?:the\s+)?([a-z-]+)\s+of\s+(?=\S)/gi, (whole, link: string, noun: string) => {
    // "installation of panels and maintenance of servers"
    const verb = form === "ing" ? (verbOfNoun(noun) ?? undefined) : undefined;
    return verb ? `${link}${inTense(verb, tense)} ` : whole;
  });
  const text = nounsDone.replace(/(,\s*and\s+|\s+and\s+|\s*&\s*|,\s*|[.;]\s+)([A-Za-z][A-Za-z-]*)(?=[\s.,;:]|$)/g, (whole, link: string, word: string, at: number) => {
    const next = nounsDone.slice(at + whole.length).trimStart();
    const reading = classify(word, next, form);
    if (reading === "unclear") unclear = true;
    if (reading !== "verb") return whole;
    const verb = verbOf(word, form) as Verb;
    const fresh = inTense(verb, tense);
    return `${link}${/^[A-Z]/.test(word) ? capitalise(fresh) : fresh}`;
  });
  if (unclear) return null;
  if (tense === "present") return text;
  // "Ensured that all documents are filed" needs "were filed".
  if (!/^\s*(?:that\b|(?:\S+\s+){0,5}(?:is|are|has|have)\b)/i.test(text)) return text;
  const shifted = text.replace(/\b(is|are|has|have)\b/g, (word) => ({ is: "was", are: "were", has: "had", have: "had" })[word] ?? word);
  return /^\s*that\b/i.test(text) && shifted === text ? null : shifted;
}
