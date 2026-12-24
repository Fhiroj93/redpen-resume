import { findSkills } from "../../resume/skills";
import type { Edit } from "../../sheet/edit";
import type { Block } from "../../sheet/types";
import type { Advert, AskedSkill } from "../advert";
import { IMPLIED } from "../data/implied";
import { anchor, check, count, mark, wholeBlock, wordCount } from "../tools";
import type { Check, Context, Findings, Mark } from "../types";

/** Compares the page with one job advert. Every skill comes with the line that proves it, or the honest word "missing". */

export interface FitSkill extends AskedSkill {
  /**
   * shown: a line about your work mentions it. listed: only the skills list does.
   * implied: the word is not there, but another skill cannot be used without it, such as Django and Python.
   */
  state: "shown" | "listed" | "implied" | "missing";
  proof?: { block: string; text: string };
  /** How the page writes it, when that is not how the advert writes it. For implied skills, the skill that needs it. */
  yours?: string;
  /** The single names, when the advert accepts one of several. */
  choices?: string[];
}

export interface FitReport {
  title?: string;
  years?: number;
  yearsYouHave: number;
  skills: FitSkill[];
}

const WORTH: Record<FitSkill["state"], number> = { shown: 1, listed: 0.75, implied: 0.6, missing: 0 };

const normal = (text: string) => text.toLowerCase().replace(/[\s.-]/g, "");
const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9+#]+/).filter((word) => word.length > 1);

/** A search for "REST" also finds "REST API", but not "restful". Two names that share a word count as the same spelling. */
function isSameSpelling(one: string, two: string): boolean {
  const words = new Set(wordsOf(two));
  return normal(one) === normal(two) || wordsOf(one).some((word) => words.has(word));
}

/** "Go, Java or Kotlin": with one of them the others are not needed. With none of them it is one gap, not three. */
function settleChoices(skills: FitSkill[]): FitSkill[] {
  const lists = new Map<number, FitSkill[]>();
  for (const skill of skills) if (skill.oneOf) lists.set(skill.oneOf, [...(lists.get(skill.oneOf) ?? []), skill]);
  return skills.flatMap((skill) => {
    const list = skill.oneOf ? (lists.get(skill.oneOf) ?? []) : [];
    if (list.length < 2 || skill.state !== "missing") return [skill];
    if (list.some((other) => other.state !== "missing") || list[0] !== skill) return [];
    const names = list.map((other) => other.written);
    return [{ ...skill, choices: names, written: `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` }];
  });
}

function compareSkills({ sheet, outline }: Context, advert: Advert): FitSkill[] {
  const listBlocks = new Set(outline.sections.filter((section) => section.kind === "skills").flatMap((section) => section.blocks.map((block) => block.id)));
  const found = new Map<string, { block: Block; written: string }[]>();
  for (const block of sheet.blocks) {
    if (block.role === "contact" || block.role === "name") continue;
    for (const hit of findSkills(block.text)) found.set(hit.name, [...(found.get(hit.name) ?? []), { block, written: hit.written[0] }]);
  }
  const compared = advert.skills.map((skill): FitSkill => {
    const uses = found.get(skill.name) ?? [];
    const work = uses.find(({ block }) => !listBlocks.has(block.id));
    const use = work ?? uses[0];
    const same = uses.some(({ written }) => isSameSpelling(written, skill.written));
    const [parent, parentUses] = use ? [] : ([...found].find(([name]) => IMPLIED[name]?.includes(skill.name)) ?? []);
    if (parent && parentUses) return { ...skill, state: "implied", proof: { block: parentUses[0].block.id, text: parentUses[0].block.text }, yours: parent };
    return { ...skill, state: work ? "shown" : use ? "listed" : "missing", proof: use && { block: use.block.id, text: use.block.text }, yours: use && !same ? use.written : undefined };
  });
  return settleChoices(compared);
}

const PLAIN_TITLE = /\b(?:senior|junior|lead|staff|principal|associate|sr|jr|trainee|intern|i{1,3}|the|a|and|of|for)\b\.?/gi;
const titleWords = (title: string) => new Set(title.toLowerCase().replace(PLAIN_TITLE, " ").match(/[a-z+#]{2,}/g) ?? []);

/** How many words of the advert's title also stand in one of yours. */
function titleShare(yours: string[], theirs: string): number {
  const wanted = [...titleWords(theirs)];
  if (!wanted.length) return 1;
  return Math.max(0, ...yours.map((title) => { const words = titleWords(title); return wanted.filter((word) => words.has(word)).length / wanted.length; }));
}

/** With so few of the skills, more words on the page will not help. Saying so is kinder than ten suggestions. */
const OTHER_JOB = 0.25;

function missingMark(skills: FitSkill[], blocks: Block[]): Mark[] {
  const required = skills.filter((skill) => skill.need === "required");
  const missing = required.filter((skill) => skill.state === "missing");
  const last = blocks.at(-1);
  if (!missing.length || !last) return [];
  const end = last.text.trimEnd().replace(/[.;,]$/, "").length;
  const names = missing.slice(0, 5).map((skill) => skill.written);
  const found = required.length - missing.length;
  if (required.length >= 4 && found / required.length < OTHER_JOB) {
    return [
      mark({
        rule: "fit-other", score: "fit", shape: "underline", anchors: [wholeBlock(last)], key: "other", quote: last.text,
        note: "Is this your kind of job?", title: "This advert asks for other skills",
        why: `${found ? `Only ${found}` : "None"} of the ${required.length} skills they ask for ${found === 1 ? "is" : "are"} on your page. They want ${names.join(", ")}. If you have used them, write them down. If not, another advert is a better use of your time.`,
        weight: 87, tone: "ask",
      }),
    ];
  }
  return [
    mark({
      rule: "fit-missing", score: "fit", shape: "caret", anchors: [anchor(last, end, end)], key: "missing", quote: names.join(", "), insert: `${names[0]}?`,
      note: names.length > 1 ? `They want ${names[0]}, ${names[1]}` : `They want ${names[0]}`, title: "The advert asks for these. Your page does not mention them.",
      why: `Missing: ${names.join(", ")}. Add only what you have really used. In the interview they will ask about it.`,
      question: "Which of these could you talk about for five minutes?",
      choices: missing.slice(0, 5).flatMap((skill) => skill.choices ?? [skill.written]).slice(0, 6).map((name) => ({ label: `Add ${name}`, edits: [{ type: "replace", block: last.id, from: end, to: end, text: `${/[:,]$/.test(last.text.slice(0, end)) ? " " : ", "}${name}` }] })),
      stays: true, weight: 87, tone: "ask",
    }),
  ];
}

function spellingMark(skills: FitSkill[], sheet: Context["sheet"]): Mark[] {
  return skills.filter((skill) => skill.yours && skill.state !== "implied" && skill.need === "required").slice(0, 2).flatMap((skill) => {
    const block = sheet.blocks.find((item) => item.id === skill.proof?.block);
    const from = block?.text.indexOf(skill.yours as string) ?? -1;
    if (!block || from < 0) return [];
    const to = from + (skill.yours as string).length;
    const edits: Edit[] = [{ type: "replace", block: block.id, from, to, text: skill.written }];
    return [mark({ rule: "fit-spelling", score: "fit", shape: "underline", anchors: [anchor(block, from, to)], quote: skill.yours, insert: skill.written, note: `They write “${skill.written}”`, title: "The same skill, another name", why: `You write “${skill.yours}”, the advert writes “${skill.written}”. People know it is the same. A simple search may not.`, choices: [{ label: "Use their word", edits, result: skill.written }], weight: 61, tone: "fix" as const })];
  });
}

export function fitFindings(context: Context, advert: Advert): Findings & { report: FitReport } {
  const { outline, sheet, profile } = context;
  // Nobody finds a team player by searching for the words, so personal qualities are left out.
  const skills = compareSkills(context, { ...advert, skills: advert.skills.filter((skill) => skill.hard) });
  const share = (group: FitSkill[]) => group.reduce((sum, skill) => sum + WORTH[skill.state], 0) / group.length;
  const required = skills.filter((skill) => skill.need === "required");
  const nice = skills.filter((skill) => skill.need === "nice");
  const checks: Check[] = [];
  const names = (group: FitSkill[]) => group.map((skill) => skill.written).slice(0, 6).join(", ");

  if (required.length) {
    const missing = required.filter((skill) => skill.state === "missing");
    checks.push(check("fit", "required", "Skills the advert asks for", 60, share(required), `${required.length - missing.length} of ${required.length} found.${missing.length ? ` Not found: ${names(missing)}.` : ""}`));
  }
  if (nice.length) {
    const missing = nice.filter((skill) => skill.state === "missing");
    checks.push(check("fit", "nice", "Nice to have", 15, share(nice), `${nice.length - missing.length} of ${nice.length} found.${missing.length ? ` Not found: ${names(missing)}.` : ""}`));
  }
  const months = outline.monthsWorked + (profile.level === "student" ? outline.monthsInterned : 0);
  const yearsYouHave = Math.floor(months / 6) / 2;
  if (advert.years) {
    const enough = yearsYouHave >= advert.years;
    checks.push(check("fit", "years", "Years of work", 10, enough ? 1 : (yearsYouHave / advert.years) * 0.9, `They ask for ${count(advert.years, "year")}, your dates show about ${yearsYouHave}.${!enough && yearsYouHave >= advert.years * 0.6 ? " That is close enough to apply." : ""}`));
  }
  const marks = [...missingMark(skills, outline.sections.filter((section) => section.kind === "skills").flatMap((section) => section.blocks)), ...spellingMark(skills, sheet)];
  if (advert.title) {
    const titles = [outline.title, ...outline.jobs.map((job) => job.head)].flatMap((block) => (block ? [block.text] : []));
    const match = titleShare(titles, advert.title);
    if (titles.length) checks.push(check("fit", "title", "A job title like theirs", 10, match, match >= 0.99 ? "You already use their words." : `Theirs is “${advert.title}”.`));
    const { title } = outline;
    if (title && match < 0.6 && wordCount(title.text) <= 8 && required.length && share(required) >= 0.4) {
      marks.push(mark({ rule: "fit-title", score: "fit", shape: "underline", anchors: [anchor(title, 0, title.text.length)], quote: title.text, insert: advert.title, note: "Is this job yours too?", title: "The advert uses another job title", why: `They look for a “${advert.title}”. If that is the work you do, say it with their words here. If it is not, leave your line as it is.`, choices: [{ label: "Use their title", edits: [{ type: "replace", block: title.id, from: 0, to: title.text.length, text: advert.title }], result: advert.title }], weight: 58, tone: "ask" }));
    }
  }
  const other = skills.filter((skill) => skill.yours && skill.state !== "implied");
  if (skills.length) checks.push(check("fit", "words", "The same words as the advert", 5, 1 - other.length * 0.34, other.length ? other.slice(0, 3).map((skill) => `You write “${skill.yours}”, they write “${skill.written}”.`).join(" ") : "Skills are written as in the advert."));
  return { checks, marks, report: { title: advert.title, years: advert.years, yearsYouHave, skills } };
}
