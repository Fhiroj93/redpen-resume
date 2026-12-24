import { objectEnd, readsWell, withArticle } from "../grammar";
import { capitalise, inTense, verbOf, type Tense } from "../verbs";
import { convertLater } from "./joined";
import { finish, fromInfinitive, startWithVerb } from "./start";

/** Lines that name other people first: "Worked with the design team to improve checkout". The work goes first, the people after it. */

const GROUP = /^((?:the |our |a |an |my )?(?:[\w&/-]+ ){0,5}?(teams?|departments?|engineers|designers|developers|doctors|nurses|clients?|staff|colleagues|managers|suppliers|vendors|partners|banks|agencies|teachers|founders|team of \w+(?: \w+)?)) (?:to|in order to) (.+)$/i;
/** People outside the company do not share the work. The result came "by working with" them. */
const OUTSIDE = /^(?:clients?|suppliers|vendors|partners|banks|agencies)$/i;

/** Puts a phrase behind the object of the first verb, or at the end when only a number follows. */
export function afterObject(line: string, phrase: string): string | null {
  const [, end] = line.match(/([.;]?)$/) ?? ["", ""];
  const text = line.slice(0, line.length - end.length);
  const first = text.match(/^\S+(?:\s+(?:up|out|for|on)\b)?/)?.[0].length ?? 0;
  const cut = first + objectEnd(text.slice(first));
  const after = text.slice(cut);
  if (!after.trim() || /^\s+(?:by|from|to)\s+(?:\[|[\d₹$€£]|about|over|nearly|almost)/i.test(after) || /^\s+(?:in|on|at|during|within|every|using)\s/i.test(after)) return `${text} ${phrase}${end}`;
  if (/^(?:,|\s+(?:for|so|which|that|before|after|when|across)\s)/i.test(after)) return `${text.slice(0, cut)} ${phrase}${after}${end}`;
  return null;
}

/** "the design team to improve checkout" -> "Improved checkout with the design team" */
export function withGroupLast(text: string, tense: Tense): string | null {
  const match = text.match(GROUP);
  if (!match) return null;
  const [, group, kind, work] = match;
  const start = fromInfinitive(work, tense);
  if (!start) return null;
  const together = /^a\s(?:\S+\s+)*team of\s/i.test(group) ? `in ${group}` : OUTSIDE.test(kind) ? `by working with ${group}` : `with ${group}`;
  const line = afterObject(finish(start), together);
  return line && readsWell(line) ? line : null;
}

/** What people do for a manager. "Helped my friend to understand" is not on this list, because nobody can understand for someone else. */
const FOR_OTHERS = new Set("schedule prepare organise organize plan collect arrange file type write draft design build test clean pack sort book compile check update print order buy enter record".split(" "));

/** "my manager to schedule interviews" -> "Scheduled interviews for my manager" */
export function doneForSomeone(text: string, tense: Tense): string | null {
  const match = text.match(/^((?:my|our|the)\s+(?:[\w-]+\s+){0,2}(?:manager|supervisor|head|director|principal|professor|doctor|teacher|team lead|team leader|boss|owner))\s+(?:to\s+)?([a-z-]+)(\s.+?)([.;]?)$/i);
  if (!match || !FOR_OTHERS.has(match[2].toLowerCase()) || /\b(?:for|his|her|their)\b/i.test(match[3])) return null;
  const verb = verbOf(match[2], "base");
  const rest = verb && convertLater(match[3], "base", tense);
  if (!verb || !rest) return null;
  const line = afterObject(`${capitalise(inTense(verb, tense))} ${withArticle(rest).text}`, `for ${match[1].charAt(0).toLowerCase()}${match[1].slice(1)}`);
  return line && readsWell(line) ? `${line}${match[4]}` : null;
}

const PLACE = /^(?:won|got|received|bagged|secured|earned|achieved)$/i;

/** "the annual sports meet and won a medal" -> "Won a medal in the annual sports meet" */
export function prizeFirst(text: string): string | null {
  const match = text.match(/^(.+?)(?:,|\s+and|\s+where i)\s+(?:i\s+)?(won|got|received|bagged|secured|earned|achieved|came|stood|finished|ranked)\s+(.+?)([.;]?)$/i);
  if (!match || /,| and /.test(match[1])) return null;
  const [, event, verb, prize, end] = match;
  if (/\b(?:in|at)\b/i.test(prize)) return null;
  const first = /^(?:secured|earned)$/i.test(verb) ? capitalise(verb.toLowerCase()) : PLACE.test(verb) ? "Won" : "Came";
  const line = `${first} ${prize} in ${withArticle(event).text}${end}`;
  return readsWell(line) ? line : null;
}

const LEADER = /^(?:the\s+|a\s+)?(?:(?:team|group|project|class|club)\s+)?(?:leader|lead|head|captain|president|secretary|coordinator|organi[sz]er)\s+(?:of|for)\s+/i;

/** "the team leader of a group of 4 students" -> "Led a group of 4 students" */
export function ledThem(text: string, tense: Tense): string | null {
  const match = text.match(LEADER);
  if (!match) return null;
  const line = `${tense === "past" ? "Led" : "Lead"} ${withArticle(text.slice(match[0].length)).text}`;
  return readsWell(line) ? line : null;
}

/** The same line for someone who was one of several. */
export function asTeam(line: string): string {
  const end = line.match(/[.;]$/)?.[0] ?? "";
  return `${line.slice(0, line.length - end.length)} as part of a team of [number]${end}`;
}

/** "I have designed the database" and "I am handling two shops", without the first words. */
export function withoutPronoun(text: string, tense: Tense): string | null {
  if (/^used to\s/i.test(text)) return startWithVerb(text.replace(/^used\s+/i, ""), "past");
  const led = ledThem(text, tense);
  if (led) return led;
  return startWithVerb(text, tense, { bare: true });
}
