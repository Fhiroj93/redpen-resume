import { ROLE_WORDS } from "../resume/words";
import { findSkills, isHardSkill, type SkillHit } from "../resume/skills";

/** Reads a pasted job advert: which skills it asks for, which are only nice to have, how many years, and the job title. */

export interface AskedSkill {
  name: string;
  /** How the advert writes it. */
  written: string;
  hard: boolean;
  need: "required" | "nice";
  /** "Go, Java or Kotlin": one of the skills with the same number is enough. */
  oneOf?: number;
}

export interface Advert {
  title?: string;
  years?: number;
  skills: AskedSkill[];
}

type Part = "required" | "nice" | "skip";

const NICE = /\b(?:nice[- ]to[- ]haves?|good[- ]to[- ]haves?|preferred|preferably|bonus|desirable|desired|optional|is a plus|are a plus|a plus|plus points?|added advantage|an advantage|advantageous|brownie points|ideally)\b/i;
const MUST = /\b(?:must|required|requirements?|essential|mandatory|minimum|need to have|what you['’]?(?:ll)? (?:need|bring)|you have|qualifications?|who you are|skills)\b/i;
const SKIP = /\b(?:benefits|perks|what we offer|we offer|about (?:us|the company|our company)|who we are|why join|our culture|equal opportunity|how to apply|salary|compensation|location|our values)\b/i;

/** A short line without a full stop, or one that ends with a colon, opens a new part of the advert. */
const isHeading = (line: string) => /:\s*$/.test(line) || (line.split(/\s+/).length <= 6 && !/[.;,]$/.test(line) && !/^[•\-*–]/.test(line));

const TITLE_LABEL = /^(?:job title|position|role|title|designation|opening|vacancy|post)\s*[:\-–]\s*(.+)$/i;
const TITLE_IN_TEXT = /\b(?:looking for|hiring|seeking|searching for|join (?:us|our team) as|role of|position of)\s+(?:an?\s+|our\s+(?:next\s+)?)?(?:(?:experienced|talented|skilled|motivated|passionate|dynamic|great|strong)\s+)?([A-Z][A-Za-z/+.# -]{3,48}?)(?=\s+(?:to|who|with|for|in|at|on|and|based|that)\b|[.,(\n]|$)/;

const TITLE_WANTED = /(?:^|[!.:]\s*)([A-Z][A-Za-z/+.# -]{3,48}?)\s+(?:required|needed|wanted)\b/;

function readTitle(lines: string[]): string | undefined {
  for (const line of lines.slice(0, 12)) {
    const labelled = line.match(TITLE_LABEL)?.[1];
    if (labelled && labelled.length < 80) return cleanTitle(labelled);
  }
  const short = lines.slice(0, 6).find((line) => line.length < 70 && ROLE_WORDS.test(line) && line.split(/\s+/).length <= 9 && !/[.!?]$/.test(line) && !/\b(?:we|you|our)\b/i.test(line));
  if (short) return cleanTitle(short);
  const wanted = lines.slice(0, 4).map((line) => line.match(TITLE_WANTED)?.[1]).find((title) => title && ROLE_WORDS.test(title));
  if (wanted) return cleanTitle(wanted);
  const inside = lines.join("\n").match(TITLE_IN_TEXT)?.[1];
  return inside && ROLE_WORDS.test(inside) ? cleanTitle(inside) : undefined;
}

/** "Senior React Developer - Remote (Full time) | Pune" -> "Senior React Developer". */
function cleanTitle(title: string): string {
  return title.replace(/\s*[(|@].*$/, "").replace(/\s+[-–—]\s+.*$/, "").replace(/^(?:we(?:['’]re| are) hiring:?|urgent(?:ly)?(?: hiring| required)?:?|hiring:?|wanted:?)\s*/i, "").replace(/\s+(?:job|vacancy|opening|required|needed|wanted)s?$/i, "").trim();
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

function readYears(text: string): number | undefined {
  if (/\bfreshers?\b(?! (?:need|do) not)/i.test(text) && !/\d\s*\+?\s*(?:years?|yrs?)/i.test(text)) return 0;
  const found = [...text.matchAll(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?)?\s*(?:years?|yrs?)\b(?!\s+(?:old|ago|in business|bond))/gi)]
    .filter((match) => !/\b(?:for|over|last|past|founded|since)\s+(?:the\s+)?(?:last\s+|past\s+|over\s+)?$/i.test(text.slice(Math.max(0, match.index - 22), match.index)))
    .map((match) => NUMBER_WORDS[match[1].toLowerCase()] ?? Number(match[1]))
    .filter((years) => years <= 20);
  // The first number is nearly always the total. Later ones are about single tools.
  return found[0];
}

/** Only commas and small words between two skills mean that they belong to one list. */
const LIST_GAP = /^[\s,/()“”"']*(?:(?:and|or|and\/or)\b)?[\s,/()“”"']*(?:(?:another|other|similar|any)\b)?[\s(]*$/i;

/** Finds lists with an "or" in them and gives each a number. */
function findChoices(piece: string, hits: SkillHit[], firstNumber: number): Map<string, number> {
  const choices = new Map<string, number>();
  const ordered = [...hits].sort((a, b) => a.index - b.index);
  let run: SkillHit[] = [];
  let hasOr = false;
  let number = firstNumber;
  const close = () => {
    if (hasOr && run.length > 1) {
      for (const hit of run) choices.set(hit.name, number);
      number++;
    }
    run = [];
    hasOr = false;
  };
  for (const hit of ordered) {
    const last = run.at(-1);
    const gap = last ? piece.slice(last.index + last.written[0].length, hit.index) : "";
    if (last && !LIST_GAP.test(gap)) close();
    else if (/\bor\b/i.test(gap)) hasOr = true;
    run.push(hit);
  }
  close();
  return choices;
}

export function readAdvert(text: string): Advert {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const asked = new Map<string, AskedSkill>();
  let part: Part = "required";
  let lists = 0;
  const add = (hit: SkillHit, need: "required" | "nice", oneOf: number | undefined) => {
    const known = asked.get(hit.name);
    if (!known) return void asked.set(hit.name, { name: hit.name, written: hit.written[0], hard: isHardSkill(hit), need, ...(oneOf ? { oneOf } : {}) });
    if (need === "required") known.need = "required";
    // Asked for once more on its own: then it is not one choice of several.
    if (!oneOf) delete known.oneOf;
  };
  for (const line of lines) {
    if (isHeading(line) && line.length < 80) {
      if (NICE.test(line)) part = "nice";
      else if (SKIP.test(line)) part = "skip";
      else if (MUST.test(line) || /\b(?:responsibilities|duties|do|role|day|job|about)\b/i.test(line)) part = "required";
    }
    if (part === "skip") continue;
    // One line can hold both: "Python required, Go is a plus".
    for (const piece of line.split(/(?<=[.;])\s+|,\s+(?=[^,]*\b(?:a plus|nice to have|good to have|preferred|bonus|advantage)\b)/i)) {
      const need = part === "nice" || NICE.test(piece) ? "nice" : "required";
      // "We are hiring" is not a skill they ask for.
      const hits = findSkills(piece).filter((hit) => hit.written[0].toLowerCase() !== "hiring");
      const choices = findChoices(piece, hits, lists + 1);
      lists = Math.max(lists, ...choices.values());
      for (const hit of hits) add(hit, need, choices.get(hit.name));
    }
  }
  return { title: readTitle(lines), years: readYears(text), skills: [...asked.values()] };
}

/** Very short text is not an advert. Asking for more is better than a made-up score. */
export const isAdvert = (text: string) => text.trim().split(/\s+/).length >= 12;
