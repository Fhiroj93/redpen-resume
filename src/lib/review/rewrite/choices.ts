import { GOES_WITH, LEADS, LOOKS_ALIKE } from "../data/collocations";
import { isPlural, readThings, readsWell, withArticle, type Thing } from "../grammar";
import { capitalise, isOnlyVerb, readVerb, type Tense } from "../verbs";

/** Verbs that fit what follows. Someone who "worked on the login page" can say whether they built, designed, tested or fixed it. */

function readRows(source: string): Map<string, string[]> {
  return new Map(
    source.trim().split("\n").flatMap((row) => {
      const [things, verbs] = row.split(" = ");
      return things.split(",").map((thing) => [thing.trim(), verbs.split(",").map((verb) => verb.trim())] as const);
    }),
  );
}

const KNOWN = readRows(GOES_WITH);
const WITH_PEOPLE = readRows(`${GOES_WITH.trim()}\n${LEADS.trim()}`);

/** The longest ending that is in the list wins, so "customer queries" is not read as "queries". */
function verbsFor({ words }: Thing, table: Map<string, string[]>): string[] {
  if (LOOKS_ALIKE.test(words.join(" "))) return [];
  for (let length = Math.min(4, words.length); length > 0; length--) {
    const verbs = table.get(words.slice(-length).join(" "));
    if (verbs) return verbs;
  }
  return [];
}

/** "Took notes in" -> "Take notes in" */
export function say(verb: string, tense: Tense): string {
  if (tense === "past") return verb;
  const [first, ...rest] = verb.split(" ");
  const base = readVerb(first).find((item) => item.form === "past")?.verb.base;
  return capitalise([base ?? first, ...rest].join(" "));
}

export interface VerbChoice {
  verb: string;
  line: string;
}

/** Up to four whole lines, each with a verb that goes with everything after it. Empty when the list does not know the thing. */
export function verbChoices(rest: string, tense: Tense, { leads = false } = {}): VerbChoice[] {
  const table = leads ? WITH_PEOPLE : KNOWN;
  let { things } = readThings(rest);
  if (!things.length || things.length > 3) return [];
  // "my father run our shop" is a sentence, not a thing.
  if (things.some(({ text, words }) => /\s(?:the|an?|my|our|your|their|his|her|its|this|that)\s/i.test(text) || words.some(isOnlyVerb))) return [];
  // "Android and iOS apps" are two kinds of one thing.
  const isKinds = things.length > 1 && things.slice(0, -1).every((thing) => thing.words.length === 1 && !verbsFor(thing, table).length) && things[things.length - 1].words.length > 1;
  if (isKinds) things = things.slice(-1);
  const { text, sure } = withArticle(rest);
  if (!sure && !(isKinds && isPlural(things[0].words[things[0].words.length - 1]))) return [];
  const [first, ...others] = things.map((thing) => verbsFor(thing, table));
  return first
    .filter((verb) => others.every((list) => list.includes(verb)))
    .map((verb) => ({ verb: say(verb, tense), line: `${say(verb, tense)} ${text}` }))
    .filter(({ line }) => readsWell(line));
}
