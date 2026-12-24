import { findSkills } from "../resume/skills";
import { ARTICLES } from "./data/collocations";
import { firstVerb, isLaterVerb, isOnlyVerb, readVerb } from "./verbs";

/** Just enough grammar to know what a line is about, and to notice when a sentence of ours has gone wrong. */

/** A thing starts after the verb and goes on until one of these. */
const SMALL_WORDS = new Set("in on at for of to with by from using via through under over during after before about as into onto per than that which who where when while because so but if including across between within without regarding concerning involving against around behind beside near along until till is are was were has have".split(" "));
const DETERMINERS = new Set("the a an my our your their his her its this these those all both each every some any many several various no another".split(" "));
/** "Attended client calls daily": the last word belongs to the verb, not to the thing. */
const LATE_ADVERBS = new Set("daily weekly monthly yearly regularly online together properly manually independently successfully accurately overtime".split(" "));

export interface Thing {
  /** As it is written: "the login page". */
  text: string;
  /** In lower case, without "the". */
  words: string[];
  hasDeterminer: boolean;
}

export interface Things {
  /** More than one for "customer support and complaints". */
  things: Thing[];
  /** Where the rest of the sentence begins. */
  end: number;
}

const bare = (token: string) => token.toLowerCase().replace(/^[("“']+|[)"”'.,;:]+$/g, "");
export const isSmallWord = (word: string) => SMALL_WORDS.has(word.toLowerCase());

/** Reads the things at the start of a text: "invoices, vouchers and ledgers in Tally" gives three, and ends before "in". */
export function readThings(text: string): Things {
  const tokens = [...text.matchAll(/\S+/g)].map((match) => ({ raw: match[0], word: bare(match[0]), start: match.index, end: match.index + match[0].length }));
  const things: Thing[] = [];
  let current: typeof tokens = [];
  let end = 0;
  const close = () => {
    while (current.length > 1 && LATE_ADVERBS.has(current[current.length - 1].word)) current.pop();
    if (!current.length) return;
    const words = current.map((token) => token.word).filter((word, index) => index > 0 || !DETERMINERS.has(word));
    const from = current[0].start;
    end = from + text.slice(from, current[current.length - 1].end).replace(/[.,;:]+$/, "").length;
    if (words.length) things.push({ text: text.slice(from, end), words, hasDeterminer: words.length < current.length || /^(?:\d|\[)/.test(current[0].word) });
    current = [];
  };
  for (const [index, token] of tokens.entries()) {
    if (/^(?:and|or|&|\/)$/i.test(token.raw)) {
      close();
      continue;
    }
    // "tickets raised by customers"
    const next = tokens[index + 1]?.word ?? "";
    const isAside = current.length > 0 && readVerb(token.word).some(({ form }) => form === "participle" || form === "past") && SMALL_WORDS.has(next);
    if (SMALL_WORDS.has(token.word) || isAside) break;
    current.push(token);
    if (/[.;:]$/.test(token.raw)) break;
    if (token.raw.endsWith(",")) close();
  }
  close();
  return { things, end };
}

/** Where the object of a verb ends, with everything that hangs on it: "the cost of packing material | by 12%". */
export function objectEnd(text: string): number {
  let { end } = readThings(text);
  for (;;) {
    const more = text.slice(end).match(/^\s+of\s+/i);
    if (!more) return end;
    const next = readThings(text.slice(end + more[0].length));
    if (!next.things.length) return end;
    end += more[0].length + next.end;
  }
}

const NOT_PLURAL = /(?:ss|us|is|ics|ness)$|^(?:sales|operations|accounts|news|business|process|works|terms|means|series|always|various|others|hours|minutes|times|days|weeks|months|years|css|aws|sas|ios|sms)$/;
export const isPlural = (word: string) => /^(?:people|children|women|men|apis|kpis|menus|buses)$/.test(word) || (/[a-z]{2,}s$/.test(word) && !NOT_PLURAL.test(word));

const lists = Object.entries(ARTICLES).map(([article, words]) => [article, new Set(words.split(",").map((word) => word.trim()))] as const);
/** Nouns without a plural. They need no article. */
const MASS = new Set("data software code content stock inventory equipment cash documentation furniture staff traffic research payroll marketing sales testing support training".split(" "));

/** "an HTML page", "a UI", "an app", "a university" */
function aOrAn(next: string): string {
  if (/^[A-Z]{2,}s?$/.test(next)) return /^[AEFHILMNORSX]/.test(next) ? "an" : "a";
  return /^[aeiou]/i.test(next) && !/^(?:uni|use|usu|eu|one)/i.test(next) ? "an" : "a";
}

/**
 * Adds a missing "a" or "the" in front of the first thing: "college fest with 2000 people" becomes "the college fest with 2000 people".
 * `sure` is false when the thing probably needs one, but nobody can say which.
 */
export function withArticle(text: string): { text: string; sure: boolean } {
  const [first] = readThings(text).things;
  const plain = text.trimStart().replace(/^both (front ?-?end) and (back ?-?end)\b/i, "both the $1 and the $2");
  if (!first || first.hasDeterminer) return { text: plain, sure: true };
  const head = first.words[first.words.length - 1];
  if (isPlural(head) || MASS.has(head)) return { text: plain, sure: true };
  const pair = first.words.slice(-2).join(" ");
  const article = lists.find(([, words]) => words.has(pair))?.[0] ?? lists.find(([, words]) => words.has(head))?.[0];
  if (!article) return { text: plain, sure: false };
  // "Paytm app" has a name of its own, so it is "the Paytm app". "Android app" is a kind of app.
  const hasName = first.text.split(/\s+/).slice(0, -1).some((word) => /^[A-Z][a-z]/.test(word) && !findSkills(word).length);
  return { text: `${article === "a" && !hasName ? aOrAn(first.text.split(/\s/)[0]) : "the"} ${plain}`, sure: true };
}

const DOUBLED = /\b(\p{L}+)\s+\1\b/iu;
const SMALL_PAIR = /\b(?:of|in|for|with|at|by|from|about|to)\s+(?:of|in|for|with|at|by|from|about|to|and|or)\b/i;
const OPEN_END = /\b(?:of|in|for|with|at|by|from|to|and|or|the|a|an)[.;]?$/i;
const WRONG_ARTICLE = /\ba (?:[aeio][a-z]|u(?!ni|se|su|k\b))|\ban (?:[bcdfgjklmnpqrstvwxyz][a-z]+)\b/;
const isPast = (word: string) => readVerb(word).some(({ form }) => form === "past" || form === "participle");

/**
 * The last look before a new sentence is offered. It knows the ways in which rules go wrong:
 * "Built moved 12 services", "Marked Python to mark attendance", "Tested testing", "Billed and invoiced",
 * "Kept the records and training new nurses".
 */
export function readsWell(text: string): boolean {
  const words = text.replace(/\[[^\]]*\]/g, "it").split(/\s+/).map(bare).filter(Boolean);
  if (words.length < 2 || !/^\p{Lu}/u.test(text)) return false;
  if (DOUBLED.test(text) || SMALL_PAIR.test(text) || OPEN_END.test(text) || WRONG_ARTICLE.test(text)) return false;
  const verb = firstVerb(text);
  if (!verb) return false;
  const rest = text.slice(verb.end).trimStart();
  // "Built moved 12 services", "Built developing a chat app": the real verb is still there.
  const [second = "", third = ""] = rest.split(/\s+/).map(bare);
  if (readVerb(second).some(({ form }) => form !== "base") && /^(?:the|a|an|our|my|\d+)$/.test(third)) return false;
  // "Improved write test scripts"
  if (isOnlyVerb(second)) return false;
  // "Billed and invoiced" says nothing about what.
  const hasThing = readThings(rest).things.some((thing) => !thing.words.every(isPast));
  const goesOn = /^(?:in|on|at|for|with|from|to|by|as|up|out|after|over|how|that|under|between|through|against|across|about)\b/i.test(rest);
  if (!hasThing && !goesOn) return false;
  // "Marked Python to mark attendance"
  if (rest.split(/\s+/).map(bare).some((word) => readVerb(word).some((item) => item.verb === verb.verb))) return false;
  // Two verbs joined by "and" must have the same form.
  const isGerund = verb.forms.every((form) => form === "ing");
  return isGerund || !isLaterVerb(rest, "ing");
}
