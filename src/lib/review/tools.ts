import type { Block } from "../sheet/types";
import type { Anchor, Check, Choice, Mark, ScoreId } from "./types";

/** Small helpers shared by the rules. */

export const anchor = (block: Block, from: number, to: number): Anchor => ({ block: block.id, from, to });
export const wholeBlock = (block: Block): Anchor => anchor(block, 0, block.text.length);

/** `insert` is a short way to write words above the first anchor. */
type NewMark = Omit<Mark, "id" | "quote" | "choices"> & { quote?: string; choices?: Choice[]; key?: string; insert?: string };

/**
 * Gives a mark a name that survives edits elsewhere: the rule, the block and the marked words.
 * The pencil uses it to know which marks are new and which are only moving.
 */
export function mark({ key, quote = "", choices = [], insert, anchors, ...rest }: NewMark): Mark {
  const [first, ...others] = anchors;
  const id = [rest.rule, first?.block ?? "page", (key ?? quote).toLowerCase().slice(0, 48)].join(":");
  return { id, quote, choices, anchors: insert && first ? [{ ...first, insert }, ...others] : anchors, ...rest };
}

/** Checks lose points in proportion, never more than they are worth. */
export function check(score: ScoreId, id: string, title: string, max: number, share: number, detail: string, extra: Partial<Check> = {}): Check {
  const got = Math.round(max * Math.min(1, Math.max(0, share)));
  return { id: `${score}.${id}`, score, title, max, got, detail, ...extra };
}

/** "1 line", "3 lines". */
export const count = (amount: number, one: string, many = `${one}s`) => `${amount} ${amount === 1 ? one : many}`;

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches whole words or phrases in any capitals. "etc." and "c++" work too. */
export function phrasePattern(phrases: string[], flags = "gi"): RegExp {
  const list = [...phrases].sort((a, b) => b.length - a.length).map((phrase) => escape(phrase.trim()).replace(/ /g, "\\s+").replace(/'/g, "['’]"));
  return new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${list.join("|")})(?![\\p{L}\\p{N}_-])`, `${flags}u`);
}

/** Positions of web addresses, emails and file names, where spelling and capitals do not matter. */
export function addressRanges(text: string): [number, number][] {
  return [...text.matchAll(/\S*(?:@|:\/\/|www\.|\.(?:com|in|io|dev|org|net|app|co|me|ai|tech|edu|github\.io)(?:\/|\b))\S*/gi)].map((match) => [match.index, match.index + match[0].length]);
}

export const isInside = (ranges: [number, number][], at: number) => ranges.some(([from, to]) => at >= from && at < to);

/** Changes the first letter to lower case unless the word is a name or an abbreviation. */
export function lowerFirst(text: string): string {
  const word = text.match(/^\S+/)?.[0] ?? "";
  return /^[A-Z][a-z]+[,.]?$/.test(word) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

const PAST_YEARS = /\b(?:19|20)\d{2}\b(?:\s*[-–]\s*\d{2,4})?/g;
/** Digits that are part of a name, not a result: Python 3, HTML5, ISO 9001, Class 10, 12th, Windows 10, EC2. */
const NAMED_NUMBERS = /\b(?:python|java|html|css|php|angular|vue|office|windows|web|es|iso|bs|class|grade|std|standard|sem(?:ester)?|year|level|phase|version|v|covid|cat|gate|sap|part|unit|module|top)[-\s.]?\d+(?:\.\d+)*\b|\b[a-z]+\d+[a-z]*\b|\b\d+(?:st|nd|rd|th)\b|\b(?:s3|ec2|h2o|3d|2d|4g|5g|b2b|b2c|24\/7|24x7)\b/gi;
const NUMBER_WORDS = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundreds?|thousands?|dozens?|lakhs?|crores?|million|billion|half|third|quarter|twice|doubled?|halved?|tripled?|zero|first (?:prize|place|rank)|winner|won)\b/i;

/** "for the last 3 years" says how long someone was there, not what came out of it. "in 3 weeks" does. */
const DURATIONS = /\b(?:for|since|over|during|last|past)\s+(?:(?:the|last|past|about|over|around|nearly|almost)\s+)*\d+(?:\.\d+)?\+?\s*(?:years?|yrs?|months?|weeks?)\b|\b\d+(?:\.\d+)?\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:work\s+)?experience\b/gi;

/** Does the line give a result someone could check? Years, durations and version numbers do not count. */
export function hasNumber(text: string): boolean {
  const rest = text.replace(PAST_YEARS, " ").replace(DURATIONS, " ").replace(NAMED_NUMBERS, " ");
  return /\d/.test(rest) || NUMBER_WORDS.test(rest) || /\[[^\]]+\]/.test(text);
}
