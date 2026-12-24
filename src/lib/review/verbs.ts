import { ROLE_WORDS } from "../resume/words";
import { VERB_GROUPS, VERB_NOUNS, type VerbGroup } from "./data/verbs";

/** Works out the forms of each verb and finds the verb behind a word: "handling" -> handle. */

export type Tense = "past" | "present";

export type VerbForm = "base" | "past" | "participle" | "ing" | "third";

export interface Verb {
  base: string;
  past: string;
  participle: string;
  ing: string;
  third: string;
  group: VerbGroup;
}

/** Applies an ending to the first word, so "set up" gives "setting up". */
function onFirstWord(base: string, change: (word: string) => string): string {
  const [first, ...rest] = base.split(" ");
  return [change(first), ...rest].join(" ");
}

function addEd(word: string): string {
  if (word.endsWith("e")) return `${word}d`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ied`;
  return `${word}ed`;
}

function addIng(word: string): string {
  if (/ie$/.test(word)) return `${word.slice(0, -2)}ying`;
  if (/[^eoy]e$/.test(word)) return `${word.slice(0, -1)}ing`;
  // Short verbs double the last letter: cut, run, set, get, put, win, split.
  if (/^(?:out|up|re)?(?:cut|run|set|get|put|win|hit|bid|split|let|shut|swim|begin)$/.test(word)) return `${word}${word.at(-1)}ing`;
  return `${word}ing`;
}

function addS(word: string): string {
  if (/(?:s|x|z|ch|sh|o)$/.test(word)) return `${word}es`;
  return /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
}

export const VERBS = new Map<string, Verb>();
const FORMS = new Map<string, { verb: Verb; form: VerbForm }[]>();

function register(word: string, verb: Verb, form: VerbForm) {
  const list = FORMS.get(word) ?? [];
  if (!list.some((item) => item.verb === verb && item.form === form)) FORMS.set(word, [...list, { verb, form }]);
}

for (const [group, text] of Object.entries(VERB_GROUPS) as [VerbGroup, string][]) {
  for (const entry of text.split(",").map((item) => item.trim())) {
    const [raw, pastForm, participleForm] = entry.split("/");
    const doubles = raw.endsWith("*");
    const british = raw.endsWith("^");
    const base = raw.replace(/[*^]$/, "");
    if (VERBS.has(base)) continue;
    const root = doubles || british ? base + base.at(-1) : null;
    const past = pastForm ?? onFirstWord(root ? `${root}ed` : base, root ? (word) => word : addEd);
    const verb: Verb = {
      base,
      past,
      participle: participleForm ?? past,
      ing: root ? `${root}ing` : onFirstWord(base, addIng),
      third: onFirstWord(base, addS),
      group,
    };
    VERBS.set(base, verb);
    for (const form of ["base", "past", "participle", "ing", "third"] as const) register(verb[form], verb, form);
    if (british) {
      register(addEd(base), verb, "past");
      register(addIng(base), verb, "ing");
    }
  }
}

const NOUNS = new Map(
  VERB_NOUNS.split(",").map((pair) => {
    const [noun, base] = pair.trim().split("=");
    return [noun, base] as const;
  }),
);

export const inTense = (verb: Verb, tense: Tense) => (tense === "past" ? verb.past : verb.base);

/** Every way a word can be read as a verb. "lead" is only a base form, "cut" is base and past. */
export function readVerb(word: string): { verb: Verb; form: VerbForm }[] {
  return FORMS.get(word.toLowerCase()) ?? [];
}

export function verbOf(word: string, form?: VerbForm): Verb | undefined {
  return readVerb(word).find((item) => !form || item.form === form)?.verb;
}

export function verbOfNoun(noun: string): Verb | undefined {
  const base = NOUNS.get(noun.toLowerCase());
  return base ? VERBS.get(base) : undefined;
}

/** Words that start a line as a noun just as often as a verb: "Report generation", "Marketing campaigns", "Open source". */
const OFTEN_NOUNS = new Set(
  "accounting advertising audit banking billing blog book brand branding budget campaign card chart coaching code consulting contact control cook counselling counseling design draft editing engineer engineering file film forecast fund guide hiring host invoice label lead learning lift link list log machine manufacturing map mark market marketing measure model network nursing open order pack paint partner patrol pilot plan planning price pricing process processing program programming project range rank record report reporting research review sample schedule scheduling search service share source sponsor stock store study support survey target teaching test testing trade trading training transport travel treat trim welding work".split(" "),
);
/** After one of those, only a word like "the" or a number shows that it is a verb. */
const AFTER_VERB = /^(?:of|the|a|an|and|&|all|our|new|their|its|up|daily|weekly|monthly|customers?|clients?|patients?|students?|staff|\d)\b/i;
export const isNounHere = (word: string, next: string) => OFTEN_NOUNS.has(word.toLowerCase()) && !AFTER_VERB.test(next.trimStart());

/** Words that end in -ing but name a thing. "Planning and scheduling tasks" has two verbs, "billing and scheduling" has none. */
const NOUNS_IN_ING = new Set("marketing accounting training testing planning scheduling banking engineering processing reporting billing invoicing filing pricing branding onboarding hiring nursing teaching trading cooking cleaning editing learning programming networking counselling counseling advertising manufacturing welding wiring housekeeping bookkeeping ticketing purchasing packaging packing shipping coding drawing painting costing budgeting monitoring recruiting".split(" "));
export const isNounInIng = (word: string) => NOUNS_IN_ING.has(word.toLowerCase());

/** Only a verb can stand in front of these: "training the new nurses", "billing customers". */
export const TAKES_OBJECT = /^(?:the|a|an|all|our|their|its|his|her|new|junior|each|every|both|these|those|\d+|customers|clients|patients|students|staff|nurses|workers|employees|people|children)\b/i;

/** Is there a second verb after "and" in this form, with an object of its own? "the records and training new nurses" */
export function isLaterVerb(text: string, form: VerbForm): boolean {
  return [...text.matchAll(/(?:,|\band|&)\s+([a-z-]+)\s+(?=\S)/gi)].some((match) => readVerb(match[1]).some((item) => item.form === form) && TAKES_OBJECT.test(text.slice(match.index + match[0].length)));
}

/** Verbs that are also nouns or adjectives: "manage petty cash and travel claims", "write simple and clean code". */
export const ALSO_NOUNS = new Set(
  "advance answer audit balance bill blog book brand brief budget call campaign care chart check clean code compile complete contact contract control cook correct count cover credit cut debit design direct display document double draft dress drill drive equal estimate exchange exhibit experiment export feature feed file fill film finish fit fix forecast format forward frame fund fuse gain guard guide help hire host import index influence interview invoice issue judge label lead lean lease ledger lift link list live load log mail map mark market match measure model monitor mount network note offer open order own pack paint partner patch patrol pay phone pilot pitch plan plot polish position post present price print process produce profile program project prompt purchase query question quote rank rate read record refresh release rent repair reply report request research return review reward route sample scale scan schedule score screen seal search secure select separate service set shadow shape share shift ship shoot show sign sketch sort source speed split sponsor stage start stock store study supply support survey switch tag target tender test tidy time trace track trade train transfer transport travel treat trim triple tune turn update upgrade use value visit volunteer wash weld win wire work wrap".split(" "),
);
/** "write" can only be a verb. "design" can be both. */
export const isOnlyVerb = (word: string) => !ALSO_NOUNS.has(word.toLowerCase()) && readVerb(word).some((item) => item.form === "base");

export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The first word of a line, or the first two for verbs such as "set up". */
export function firstVerb(text: string): { word: string; verb: Verb; forms: VerbForm[]; end: number } | undefined {
  const match = text.match(/^(?:successfully\s+|also\s+|independently\s+|personally\s+|effectively\s+|efficiently\s+|actively\s+|proactively\s+)?([A-Za-z-]+)(\s+up\b)?/i);
  if (!match) return undefined;
  const start = match[0].length - match[1].length - (match[2]?.length ?? 0);
  for (const word of match[2] ? [`${match[1]} up`, match[1]] : [match[1]]) {
    const readings = readVerb(word);
    if (readings.length) return { word, verb: readings[0].verb, forms: readings.map((item) => item.form), end: start + word.length };
  }
  return undefined;
}

/** True for lines that say what someone did: "Sold food products", "We increased sales", "I handle a team". */
export function isActionLine(text: string): boolean {
  if (/^(?:I|we)(?:'ve| have| had| am| was| were)?\s/i.test(text)) return true;
  if (/^(?:responsible|worked|involved|in charge|responsibilities|duties)\b/i.test(text)) return true;
  const words = text.split(/\s+/).length;
  const verb = firstVerb(text);
  if (!verb || words < 3) return Boolean(verb && /\.$/.test(text));
  // A base form such as "Design" or "Support" can also start a job title: "Support Engineer".
  const next = text.slice(verb.end);
  if (isNounHere(verb.word, next)) return false;
  const isClear = verb.forms.some((form) => form === "past" || form === "participle" || form === "ing");
  return isClear || (words > 5 && !ROLE_WORDS.test(next.trimStart().split(/\s+/)[0]));
}
