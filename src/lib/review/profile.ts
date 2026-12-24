import { findPhone } from "../sheet/contact";
import type { Outline } from "../sheet/outline";
import type { Field, Level, Profile, Region } from "./types";

/** Guesses who the résumé belongs to. The visitor can correct every guess. */

const FIELD_WORDS: Record<Exclude<Field, "other">, RegExp> = {
  software: /\b(?:software|developer|programmer|full[- ]?stack|front[- ]?end|back[- ]?end|devops|sde|web|computer science|cse|information technology|mca|bca|qa|android|ios|sre|platform engineer)\b/gi,
  data: /\b(?:data (?:analyst|scientist|engineer|science|analytics|analysis)|machine learning|business intelligence|bi analyst|statistician|mis executive)\b/gi,
  design: /\b(?:designer|graphic|ui\/ux|ux|illustrator|visual|creative|animator|art director|motion|interior|fashion)\b/gi,
  finance: /\b(?:accountant|accounts|accounting|finance|financial|audit(?:or)?|chartered|tax(?:ation)?|bank(?:ing)?|b\.?com|m\.?com|treasury|payroll)\b/gi,
  health: /\b(?:nurse|nursing|doctor|physician|pharmacist|pharmacy|physiotherap\w+|hospital|medical|clinical|clinic|icu|ward|lab technician|radiograph\w+|dental|dentist|gnm|anm|mbbs)\b/gi,
  sales: /\b(?:sales|marketing|business development|brand|seo|retail|advertising|telecall\w+|account executive|relationship manager|merchandis\w+)\b/gi,
  teaching: /\b(?:teacher|teaching|lecturer|professor|tutor|faculty|instructor|trainer|b\.?ed|m\.?ed|school)\b/gi,
  engineering: /\b(?:mechanical|civil|electrical|electronics|production engineer|site engineer|maintenance engineer|automobile|chemical|structural|quality engineer|plant|manufacturing|autocad|cnc)\b/gi,
  office: /\b(?:admin(?:istrator|istration|istrative)?|office|human resources|hr|receptionist|executive assistant|coordinator|operations|data entry|clerk|back office|customer service|customer support)\b/gi,
};

function detectField(outline: Outline, text: string): Field {
  const titles = [outline.title, ...outline.jobs.map((job) => job.head)].map((block) => block?.text ?? "").join("\n");
  const newest = outline.jobs[0]?.head?.text ?? "";
  const degrees = outline.degrees.map((degree) => degree.head?.text ?? "").join("\n");
  const count = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0;
  let best: Field = "other";
  let most = 1;
  for (const [field, pattern] of Object.entries(FIELD_WORDS) as [Field, RegExp][]) {
    const score = count(titles, pattern) * 3 + count(newest, pattern) * 3 + count(degrees, pattern) * 2 + Math.min(4, count(text, pattern));
    if (score > most) [best, most] = [field, score];
  }
  return best;
}

function detectLevel(outline: Outline, text: string, now: Date): Level {
  const { monthsWorked, degrees, jobs } = outline;
  const stillStudying = degrees.some((degree) => {
    const end = degree.span?.end;
    return degree.current || (end !== undefined && end.year * 12 + (end.month || 6) > now.getFullYear() * 12 + now.getMonth() + 1);
  });
  if (/\bfresher\b/i.test(text) && monthsWorked < 12) return "student";
  if (monthsWorked >= 60) return "senior";
  if (stillStudying && monthsWorked < 24) return "student";
  if (monthsWorked >= 6) return "early";
  // Jobs without dates tell us nothing, so look at when the last degree ended.
  const lastDegree = Math.max(0, ...degrees.map((degree) => degree.span?.end?.year ?? 0));
  const paidJobs = jobs.filter((job) => !job.internship).length;
  if (paidJobs >= 2 && lastDegree && now.getFullYear() - lastDegree > 6) return "senior";
  return paidJobs >= 2 || (paidJobs === 1 && lastDegree && now.getFullYear() - lastDegree > 1) ? "early" : "student";
}

function detectRegion(outline: Outline, text: string): Region {
  if (outline.place) return outline.place.india ? "india" : "international";
  const phone = findPhone(text)?.replace(/\D/g, "") ?? "";
  if (/^(?:91)?[6-9]\d{9}$/.test(phone)) return "india";
  const clues = text.match(/₹|\blakhs?\b|\bcrores?\b|\bCGPA\b|\bB\.?Tech\b|\bCBSE\b|\bSSC\b|\bHSC\b|\bGST\b|\bINR\b|\bIndia\b/gi)?.length ?? 0;
  return clues >= 2 ? "india" : "international";
}

export function detectProfile(outline: Outline, text: string, now: Date): Profile {
  return { level: detectLevel(outline, text, now), region: detectRegion(outline, text), field: detectField(outline, text) };
}

export const LEVEL_NAMES: Record<Level, string> = {
  student: "a student or fresher",
  early: "someone with 1 to 5 years of work",
  senior: "someone with more than 5 years",
};
export const REGION_NAMES: Record<Region, string> = { india: "India", international: "other countries" };
