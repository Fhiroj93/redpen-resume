import type { Outline } from "../sheet/outline";
import type { Sheet } from "../sheet/types";
import { isAdvert, readAdvert } from "./advert";
import { buildContext } from "./context";
import { blanks } from "./rules/blanks";
import { consistency } from "./rules/consistency";
import { content } from "./rules/content";
import { fitFindings, type FitReport } from "./rules/fit";
import { history } from "./rules/history";
import { machine } from "./rules/machine";
import { openings } from "./rules/openings";
import { results } from "./rules/results";
import { shape } from "./rules/shape";
import { skills } from "./rules/skills";
import { spelling } from "./rules/spelling";
import { wording } from "./rules/wording";
import type { Check, Mark, Profile, Rule, ScoreId, Source } from "./types";

export type { Check, Mark, Profile, ScoreId, Source } from "./types";
export type { FitReport, FitSkill } from "./rules/fit";

export interface Score {
  id: ScoreId;
  /** 0 to 100, or null when there is nothing to judge. */
  value: number | null;
  /** The same score for the copy people download, when that would be higher. */
  later?: number;
  checks: Check[];
}

export interface Review {
  profile: Profile;
  language: string;
  /** False when the English rules were left out. */
  english: boolean;
  scores: Record<ScoreId, Score>;
  marks: Mark[];
  fit: FitReport | null;
  outline: Outline;
}

const RULES: Rule[] = [blanks, machine, openings, results, wording, shape, spelling, consistency, skills, history, content];

export const SCORE_NAMES: Record<ScoreId, string> = {
  machine: "Machine readability",
  writing: "Writing",
  skills: "Skills",
  experience: "Experience",
  fit: "Fit to the job",
};
export const SCORE_IDS: ScoreId[] = ["machine", "writing", "skills", "experience", "fit"];

function addUp(id: ScoreId, all: Check[]): Score {
  const checks = all.filter((check) => check.score === id);
  const max = checks.reduce((sum, check) => sum + check.max, 0);
  const got = checks.reduce((sum, check) => sum + check.got, 0);
  const later = checks.reduce((sum, check) => sum + (check.fixedByDownload ? check.max : check.got), 0);
  if (!max) return { id, value: null, checks };
  const value = Math.round((got / max) * 100);
  const after = Math.round((later / max) * 100);
  return { id, value, checks, ...(after > value ? { later: after } : {}) };
}

/** The same words can be marked twice in one line. Each mark still needs a name of its own. */
function withOwnNames(marks: Mark[]): Mark[] {
  const seen = new Map<string, number>();
  return marks.map((mark) => {
    const times = (seen.get(mark.id) ?? 0) + 1;
    seen.set(mark.id, times);
    return times === 1 ? mark : { ...mark, id: `${mark.id}~${times}` };
  });
}

export interface ReviewOptions {
  /** What the visitor corrected. Everything else is detected. */
  profile?: Partial<Profile>;
  advert?: string;
  now: Date;
}

/** Runs every rule on the page. Pure and quick, so it can run again after each edit. */
export function review(sheet: Sheet, source: Source, { profile = {}, advert = "", now }: ReviewOptions): Review {
  const context = buildContext(sheet, source, profile, now);
  const findings = RULES.map((rule) => rule(context));
  const fit = isAdvert(advert) ? fitFindings(context, readAdvert(advert)) : null;
  if (fit) findings.push(fit);
  const checks = findings.flatMap((finding) => finding.checks);
  const scores = Object.fromEntries(SCORE_IDS.map((id) => [id, addUp(id, checks)])) as Record<ScoreId, Score>;
  // Two small checks are not enough to judge the writing of a page in a language we do not know.
  if (!context.english) scores.writing.value = null;
  return { profile: context.profile, language: context.language, english: context.english, scores, marks: withOwnNames(findings.flatMap((finding) => finding.marks)), fit: fit?.report ?? null, outline: context.outline };
}
