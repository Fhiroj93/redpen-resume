import { TASKS } from "../data/verbs";
import { isPlural, objectEnd, readsWell, withArticle } from "../grammar";
import { capitalise, inTense, isNounInIng, TAKES_OBJECT, verbOf, verbOfNoun, type Tense, type Verb } from "../verbs";
import { convertLater, joinVerbs, readHead } from "./joined";

/** Turns the hidden verb of a line into its first word: "the maintenance of 40 servers" becomes "Maintained 40 servers". */

/** The new first words, and what follows them. */
interface Start {
  head: string;
  rest: string;
}

/** "Daily reporting of sales" and "timely delivery of goods": when it was done goes behind the thing. */
const WHEN: Record<string, string> = { daily: "daily", weekly: "weekly", monthly: "monthly", regular: "regularly", timely: "on time" };
const EXTRA = "daily|weekly|monthly|regular|timely|overall|complete|entire|proper|smooth|end-to-end|successful|effective|efficient|day-to-day|full|whole";

function addWhen(rest: string, word = ""): string {
  const when = WHEN[word.toLowerCase()];
  if (!when) return rest;
  const end = objectEnd(rest);
  return `${rest.slice(0, end)} ${when}${rest.slice(end)}`;
}

const TASK_LIST = TASKS.trim()
  .split("\n")
  .map((row) => {
    const [left, words] = row.split(" = ");
    return { pattern: new RegExp(`^(?:the\\s+)?(?:(${EXTRA})\\s+)?(?:${left})(?=$|[\\s.,;&])`, "i"), words };
  });

/** A task may only be read as one when the noun ends there. "Data entry operators" are people. */
const AFTER_TASK = /^(?:\s*[.;,]?\s*$|\s+(?:in|on|at|for|with|using|from|by|to|during|across|under|through|via|as)\b)/i;

/** "gather+analyse requirements" -> "gathered and analysed requirements" */
function sayTask(words: string, tense: Tense): string {
  const [first, ...others] = words.split(" ");
  const verbs = first.split("+").map((word) => verbOf(word, "base"));
  return [verbs.every((verb) => verb !== undefined) ? joinVerbs(verbs, tense) : first, ...others].join(" ");
}

/** "data entry in Tally" -> "Entered data in Tally", "bug fixing and unit testing" -> "Fixed bugs and wrote unit tests" */
function fromTasks(text: string, tense: Tense): Start | null {
  const said: string[] = [];
  let left = text;
  for (;;) {
    const found = TASK_LIST.flatMap(({ pattern, words }) => {
      const match = left.match(pattern);
      return match ? [{ words, when: match[1], length: match[0].length, goesOn: /\sof$/i.test(match[0]) }] : [];
    }).sort((a, b) => b.length - a.length)[0];
    if (!found) return null;
    const words = sayTask(found.words, tense);
    left = left.slice(found.length);
    said.push(addWhen(said.length ? words.charAt(0).toLowerCase() + words.slice(1) : words, found.when));
    if (found.goesOn || AFTER_TASK.test(left)) break;
    const link = left.match(/^(?:\s*,\s*and\s+|\s+and\s+|\s*,\s*|\s*&\s*)/i);
    if (!link) return null;
    left = left.slice(link[0].length);
  }
  const head = said.length < 2 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}`;
  return { head, rest: left };
}

const NOUN_LIST = new RegExp(`^(?:the\\s+)?(?:(${EXTRA})\\s+)?([A-Za-z-]+(?:(?:\\s*,\\s*and\\s+|\\s+and\\s+|\\s*,\\s*|\\s*&\\s*|\\s*/\\s*)[A-Za-z-]+)*)\\s+of\\s+`, "i");
/** Nouns that need a small word after the verb: "the care of patients" becomes "cared for patients". */
const NOUN_PARTICLES: Record<string, string> = { care: "for" };

/** "the design and development of an app" -> "Designed and developed an app" */
function fromNounOf(text: string, tense: Tense): Start | null {
  const match = text.match(NOUN_LIST);
  if (!match) return null;
  const [whole, when, list] = match;
  const nouns = list.split(/\s*,\s*and\s+|\s+and\s+|\s*[,&/]\s*/i);
  const verbs = nouns.map((noun) => verbOfNoun(noun) ?? verbOf(noun, "ing"));
  if (!verbs.every((verb) => verb !== undefined)) return null;
  const rest = convertLater(` ${text.slice(whole.length)}`, "ing", tense);
  const particle = NOUN_PARTICLES[nouns[nouns.length - 1].toLowerCase()];
  return rest === null ? null : { head: `${joinVerbs(verbs, tense)}${particle ? ` ${particle}` : ""}`, rest: addWhen(rest, when) };
}

/** "packaging design of 14 food brands" -> "Designed packaging for 14 food brands" */
function fromCompound(text: string, tense: Tense): Start | null {
  const match = text.match(/^(?:the\s+)?(packaging|branding|signage|stationery|content|software|furniture|jewellery|clothing)\s+(design|development|preparation|planning|installation|production|delivery|testing|maintenance)\s+(?:of|for)\s+/i);
  const verb = match && verbOfNoun(match[2]);
  return match && verb ? { head: `${joinVerbs([verb], tense)} ${match[1].toLowerCase()} for`, rest: ` ${text.slice(match[0].length)}` } : null;
}

/** "co-ordination with external auditors" -> "Coordinated with external auditors" */
function fromNounWith(text: string, tense: Tense): Start | null {
  const match = text.match(/^(?:the\s+)?(co-?ordination|communication|collaboration|liaison)(?=\s+with\s)/i);
  const verb = match && verbOfNoun(match[1]);
  return match && verb ? { head: joinVerbs([verb], tense), rest: text.slice(match[0].length) } : null;
}

/** "training programs" and "marketing campaigns" are things. Nobody "trained programs". */
const MEANS = /\b(?:program(?:me)?s?|activit(?:y|ies)|campaigns?|sessions?|departments?|process(?:es)?|teams?|staff|counters?|tools?|software|systems?|equipment|machines?|materials?|strateg(?:y|ies)|plans?|operations|works?|support|services?|units?|sections?|areas?|skills?|needs|efforts?|functions?|budgets?|managers?|engineers?|cent(?:er|re)s?|schools?|facilit(?:y|ies)|requirements|standards|guidelines|manuals?|schedules?|agenc(?:y|ies)|partners?|vendors?|languages?|concepts?|knowledge)$/i;
/** "billing module", "booking page": the first word says which one it is. But "testing modules" and "editing pages" are work. */
const PRODUCTS = /\b(?:modules?|pages?|screens?|apps?|applications?|websites?|portals?|forms?|features?|projects?|desks?|office)$/i;
const PLAINLY_WORK = /^(?:testing|editing|coding|programming|cleaning|cooking|teaching|drawing|monitoring|scheduling|reporting)$/i;

function isCompound(word: string, thing: string): boolean {
  if (!isNounInIng(word) || /^(?:the|a|an|our|their|new|\d+)\b/i.test(thing)) return false;
  if (MEANS.test(thing)) return true;
  if (PLAINLY_WORK.test(word)) return false;
  return PRODUCTS.test(thing) || !(isPlural(thing.split(/\s+/).at(-1)?.toLowerCase() ?? "") || TAKES_OBJECT.test(thing));
}

/** Verbs that sound right with one thing and wrong with another: people answer calls and serve customers. */
const BETTER: { verb: string; thing: RegExp; use: string }[] = [
  { verb: "attend", thing: /^\s+(?:to\s+)?(?:(?:all|the|client|customer|phone|incoming|inbound|telephone)\s+)*calls\b/i, use: "answer" },
  { verb: "attend", thing: /^\s+(?:(?:all|the|walk-in)\s+)*(?:customers|clients|guests|patients)\b/i, use: "serve" },
  { verb: "solve", thing: /^\s+(?:(?:all|the|client|customer|student)\s+)*(?:queries|doubts|questions)\b/i, use: "answer" },
  { verb: "take", thing: /^\s+(?:(?:the|online|maths?|science|english|tuition)\s+)*classes\b/i, use: "teach" },
  { verb: "troubleshoot", thing: /^\s/, use: "fix" },
];

/** "managing and training staff" -> "Managed and trained staff" */
function fromGerund(text: string, tense: Tense): Start | null {
  const start = text.match(/^(?:the\s+)?(?:(?:effectively|efficiently|successfully|independently|actively|regularly|properly)\s+)?/i)?.[0].length ?? 0;
  const body = text.slice(start);
  // "the billing module" is a thing, "the handling of cash" is work.
  if (/^the\s/i.test(text) && !/^\S+\s+of\s/i.test(body)) return null;
  // "doing data entry", "providing training to 20 new staff"
  const doing = body.match(/^(?:doing|performing)\s+(?:the\s+)?/i);
  if (doing) return fromTasks(body.slice(doing[0].length), tense) ?? fromNounOf(body.slice(doing[0].length), tense);
  const giving = body.match(/^(?:giving|providing|imparting)\s+(?:the\s+)?training\s+to\s+/i);
  if (giving) return { head: tense === "past" ? "Trained" : "Train", rest: ` ${body.slice(giving[0].length)}` };

  const head = readHead(body, "ing");
  if (!head) return null;
  // "Monitoring of vital signs" loses its "of".
  const after = body.slice(head.end).replace(/^\s+of\s+/i, " ");
  const thing = after.slice(0, objectEnd(after)).trim();
  const hasOf = /^\s+of\s+/i.test(body.slice(head.end));
  if (!thing && !/^\s+(?:with|to|for|on|in|up|that)\s/i.test(after)) return null;
  if (thing && !hasOf && head.words.length === 1 && isCompound(head.words[0], thing)) return null;
  const rest = convertLater(after, "ing", tense);
  if (rest === null) return null;
  const better = head.verbs.length === 1 && BETTER.find(({ verb, thing: pattern }) => verb === head.verbs[0].base && pattern.test(rest));
  const verbs = better ? [verbOf(better.use, "base") as Verb] : head.verbs;
  return { head: joinVerbs(verbs, tense), rest: better && better.verb === "attend" ? rest.replace(/^\s+to\s+/i, " ") : rest };
}

/** "moved 12 services to AWS" after "part of the team that" only needs a capital letter. */
function fromPast(text: string, tense: Tense): Start | null {
  const word = text.match(/^[a-z-]+/i)?.[0] ?? "";
  if (verbOf(word, "past") && !verbOf(word, "base")) return { head: capitalise(word), rest: text.slice(word.length) };
  const third = verbOf(word, "third");
  const rest = third && convertLater(text.slice(word.length), "third", tense);
  return third && rest ? { head: capitalise(inTense(third, tense)), rest } : null;
}

/** "to reduce patient falls" -> "Reduced patient falls" */
export function fromInfinitive(text: string, tense: Tense): Start | null {
  const body = text.replace(/^to\s+/i, "");
  const head = readHead(body, "base");
  const rest = head && convertLater(body.slice(head.end), "base", tense);
  return head && rest ? { head: joinVerbs(head.verbs, tense), rest } : null;
}

/** The line, starting with its real verb, or null when no rule is sure about it. `bare` also reads "prepare the report" without "to". */
export function startWithVerb(text: string, tense: Tense, { bare = false } = {}): string | null {
  const start =
    fromTasks(text, tense) ??
    fromNounOf(text, tense) ??
    fromCompound(text, tense) ??
    fromNounWith(text, tense) ??
    fromGerund(text, tense) ??
    fromPast(text, tense) ??
    (bare || /^to\s/i.test(text) ? fromInfinitive(text, tense) : null);
  if (!start) return null;
  const line = finish(start);
  return readsWell(line) ? line : null;
}

export function finish({ head, rest }: Start): string {
  const hasObject = /^\s/.test(rest) && !/^\s+(?:in|on|at|for|with|using|from|by|to|during|across|under|through|via|as|up|out)\s/i.test(rest);
  return `${head}${hasObject ? ` ${withArticle(rest).text}` : rest}`.replace(/\s+/g, " ").trim();
}
