import { CHANGES, EVENTS, HOLDS, MAKES, MEASURES, NOT_COUNTED, RATES, REPEATS, SOFTWARE } from "../data/questions";
import { isPlural, objectEnd, readThings, readsWell, type Thing } from "../grammar";
import { firstVerb, isNounInIng, readVerb } from "../verbs";

/** Finds the place where a [number] belongs. Only places where the new sentence is right for any number. */

export interface NumberPlace {
  line: string;
  ask: string;
  hand: string;
}

const END = /[.;,\s]*$/;
/** "[number] calls a day" may be followed by nothing or by one of these. */
const MAY_FOLLOW = /^(?:[.;]?\s*$|\s+(?:for|in|from|on|at|using|through|via|with|across|during|to|by|as)\s)/i;
const HAS_RATE = /\b(?:daily|weekly|monthly|yearly|every|each|per|a day|a week|a month|a shift)\b/i;
const REPLACED = /^(?:(?:the|all|all the|various|many|several|different|some|numerous|multiple|given|assigned)\s+)+/i;
const KEEPS_OWNER = /^(?:my|our|your|their|his|her|its|these|those|both|each|every|any|no)\b/i;

const countable = ({ text, words }: Thing) => {
  const last = text.split(/\s+/).at(-1) ?? "";
  // "in closing deals" is work, not a kind of deal.
  if (words.length > 1 && !isNounInIng(words[0]) && readVerb(words[0]).some(({ form }) => form === "ing")) return false;
  return (/^[A-Z]{2,}s$/.test(last) || (isPlural(words[words.length - 1]) && !NOT_COUNTED.has(words[words.length - 1]))) && !KEEPS_OWNER.test(text);
};

/** "all the customer calls" -> "[number] customer calls" */
const counted = (thing: string) => `[number] ${thing.replace(REPLACED, "")}`;

function countObject(text: string, start: number, verb: string): NumberPlace | null {
  const rest = text.slice(start);
  const lead = rest.match(/^\s+/)?.[0] ?? "";
  const { things, end } = readThings(rest);
  if (!things.length || !things.every(countable)) return null;
  const noun = things[things.length - 1].words.at(-1) ?? "";
  const after = rest.slice(end);
  const rate = REPEATS.has(verb) && !HAS_RATE.test(text) && MAY_FOLLOW.test(after) ? RATES[noun] : undefined;
  const line = `${text.slice(0, start)}${lead}${counted(rest.slice(lead.length, end))}${rate ? ` ${rate}` : ""}${after}`;
  const what = counted(things[things.length - 1].text).slice("[number] ".length).split(/\s+/).slice(-3).join(" ");
  return { line, ask: rate ? `How many ${what} in a normal ${rate.slice(2)}?` : `How many ${what}?`, hand: rate ? `how many ${rate}?` : "how many?" };
}

/** "Collected data from farmers" -> "Collected data from [number] farmers" */
function countOthers(text: string, start: number): NumberPlace | null {
  for (const match of [...text.slice(start).matchAll(/\s(?:for|from|to|with|across|in|of)\s+/gi)].reverse()) {
    const from = start + match.index + match[0].length;
    const { things, end } = readThings(text.slice(from));
    // "in order to avoid shortages" is not a place for a number.
    if (things.length !== 1 || !countable(things[0]) || (/to/i.test(match[0]) && readVerb(things[0].words[0]).some(({ form }) => form === "base"))) continue;
    const what = counted(text.slice(from, from + end));
    return { line: `${text.slice(0, from)}${what}${text.slice(from + end)}`, ask: `How many ${what.slice("[number] ".length)}?`, hand: "how many?" };
  }
  return null;
}

function addAtEnd(text: string, words: string): string {
  const end = text.match(END)?.[0] ?? "";
  return `${text.slice(0, text.length - end.length)}${words}${end}`;
}

export function placeForNumber(text: string): NumberPlace | null {
  const verb = firstVerb(text);
  if (!verb) return null;
  const { base } = verb.verb;
  const rest = text.slice(verb.end);
  const end = objectEnd(rest);
  const object = rest.slice(0, end).trim();
  const [first] = readThings(rest).things;
  const after = rest.slice(end);
  const isOver = /^[.;]?\s*$/.test(after);
  const places: (NumberPlace | null)[] = [];

  if (CHANGES.has(base)) {
    const measured = first && MEASURES.test(first.text) && !/\bby\b/i.test(after) && MAY_FOLLOW.test(after) && !/^\s+to\s/i.test(after);
    places.push(measured ? { line: `${text.slice(0, verb.end + end)} by [number]%${after}`, ask: "By how much? Before and after is fine too: “from 9 seconds to 4”.", hand: "by how much?" } : null);
  } else if (base === "automate") {
    places.push(/,|\bso\b|\bwhich\b|\bto\b/i.test(after) ? null : { line: addAtEnd(text, ", saving [number] hours a week"), ask: "How many hours does it save, and for whom?", hand: "saves how long?" });
  } else if (/^(?:lead|manage|supervise|train|coach|mentor)$/.test(base) && /\bteam$/i.test(object)) {
    const line = /^(?:a|an)\s/i.test(object) ? `${text.slice(0, verb.end + end)} of [number]${after}` : /^the\s/i.test(object) ? text.replace(/\bthe\s+/i, "the [number]-person ") : null;
    places.push(line ? { line, ask: "How many people?", hand: "how many people?" } : null);
  } else {
    // "Cared for patients"
    const small = base === "care" ? (rest.match(/^\s+for\b/i)?.[0].length ?? 0) : 0;
    places.push(countObject(text, verb.end + small, base));
    if (/^(?:train|build|develop|create)$/.test(base) && /\bmodels?$/i.test(object)) places.push(/\bwith\b|\baccura/i.test(after) ? null : { line: addAtEnd(text, " with [number]% accuracy"), ask: "How often is it right, and on how many examples did you test it?", hand: "how accurate?" });
    if (HOLDS.has(base) && first && (EVENTS.test(object) || EVENTS.test(first.text))) places.push(/\bfor\b/i.test(after) ? null : { line: addAtEnd(text, " for [number] people"), ask: "How many people came?", hand: "how many came?" });
    if (MAKES.has(base) && first && SOFTWARE.test(first.text)) {
      const isUsed = /\b(?:used by|users|which|that)\b/i.test(after);
      places.push(isUsed ? null : { line: addAtEnd(text, `${isOver ? "" : ","} used by [number] people`), ask: "Who uses it, and how many of them are there? If nobody yet, what can it do that others cannot?", hand: "who uses it?" });
    } else places.push(countOthers(text, verb.end));
  }
  return places.find((place) => place !== null && place.line !== text && readsWell(place.line)) ?? null;
}
