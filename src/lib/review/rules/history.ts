import type { Entry } from "../../sheet/outline";
import { endIndex, nowIndex, startIndex } from "../../sheet/dates";
import type { Edit } from "../../sheet/edit";
import { anchor, check, count, mark, wholeBlock } from "../tools";
import type { Check, Context, Findings, Mark, Rule } from "../types";

/** The story the jobs tell: order, dates, gaps, and how much is said about each one. */

const nameOf = (entry: Entry) => entry.head?.text.split(/\s*[,|–—]\s*/)[0] ?? "this job";
const ends = (entry: Entry, now: Date) => (entry.current ? nowIndex(now) + 1 : entry.span?.end ? endIndex(entry.span.end) : entry.span?.start ? endIndex(entry.span.start) : undefined);

function orderFindings({ outline, now }: Context): { checks: Check[]; marks: Mark[] } {
  const dated = outline.jobs.filter((job) => job.head && ends(job, now) !== undefined);
  if (dated.length < 2) return { checks: [], marks: [] };
  const wrong = dated.findIndex((job, index) => index > 0 && (ends(job, now) as number) > (ends(dated[index - 1], now) as number));
  if (wrong === -1) return { checks: [check("experience", "order", "Newest job first", 14, 1, "The order is right.")], marks: [] };
  const job = dated[wrong];
  const target = dated.find((other) => (ends(other, now) as number) < (ends(job, now) as number)) as Entry;
  const blocks = [job.head, job.dates, ...job.details, ...job.lines].filter((block) => block !== undefined);
  const edits: Edit[] = blocks.map((block) => ({ type: "move", block: block.id, before: target.id }));
  return {
    checks: [check("experience", "order", "Newest job first", 14, 0.3, `${nameOf(job)} is newer than the job above it.`)],
    marks: [
      mark({
        rule: "order", score: "experience", shape: "bracket", anchors: [wholeBlock(job.head as NonNullable<Entry["head"]>)], key: "order", quote: job.head?.text ?? "",
        note: "Newest first. Move up", title: "This job is newer than the one above", why: "Readers expect the newest job at the top, and some software assumes it.",
        choices: [{ label: "Move it up", edits }], weight: 80, tone: "fix",
      }),
    ],
  };
}

function gapFindings({ outline, now, profile }: Context): { checks: Check[]; marks: Mark[] } {
  const spans = outline.jobs
    .filter((job) => job.head && job.span?.start && (job.current || job.span.end))
    .map((job) => ({ job, from: startIndex(job.span?.start as { year: number; month: number }), to: ends(job, now) as number }))
    .sort((a, b) => b.to - a.to);
  if (spans.length < 2 || profile.level === "student") return { checks: [], marks: [] };
  let earliest = spans[0].from;
  let newer = spans[0].job;
  let longest: { months: number; newer: Entry; older: Entry } | null = null;
  for (const { job, from, to } of spans.slice(1)) {
    const months = earliest - to - 1;
    if (months >= 7 && months > (longest?.months ?? 0)) longest = { months, newer, older: job };
    if (from < earliest) [earliest, newer] = [from, job];
  }
  if (!longest) return { checks: [check("experience", "gaps", "No long gaps without a word", 8, 1, "The dates follow each other.")], marks: [] };
  const { months, older } = longest;
  const length = months >= 18 ? `${Math.round(months / 12)} years` : `${months} months`;
  const block = longest.newer.dates ?? longest.newer.head;
  return {
    checks: [check("experience", "gaps", "No long gaps without a word", 8, 0.5, `About ${length} between ${nameOf(older)} and ${nameOf(longest.newer)}.`)],
    marks: block
      ? [
          mark({
            rule: "gap", score: "experience", shape: "underline", anchors: [wholeBlock(block)], key: "gap", quote: block.text,
            note: `${length} before this?`, title: "A gap people will ask about",
            why: "Gaps are normal: study, family, illness, looking for the right job. One short line takes the question away. You do not have to give private details.",
            question: `What did you do in the ${length} before this job? A course, care for family, freelance work?`, weight: 36, tone: "ask",
          }),
        ]
      : [],
  };
}

function detailFindings({ outline, profile }: Context): { checks: Check[]; marks: Mark[] } {
  const jobs = outline.jobs.filter((job) => job.head);
  if (!jobs.length) return { checks: [], marks: [] };
  const checks: Check[] = [];
  const marks: Mark[] = [];
  const undated = jobs.filter((job) => !job.span);
  checks.push(check("experience", "dates", "Every job has dates", 14, 1 - undated.length / jobs.length, undated.length ? `No dates for ${undated.map(nameOf).slice(0, 3).join(", ")}.` : "They do."));
  for (const job of undated.slice(0, 2)) {
    const head = job.head as NonNullable<Entry["head"]>;
    marks.push(mark({ rule: "no-dates", score: "experience", shape: "caret", anchors: [anchor(head, head.text.length, head.text.length)], key: "dates", quote: head.text, insert: "when?", note: "When was this?", title: "This job has no dates", why: "Without dates nobody can work out your experience. Month and year are enough.", question: "When did you start and stop? For example: Jan 2024 – Mar 2025.", weight: 70, tone: "ask" }));
  }

  const [latest, ...older] = jobs;
  const most = Math.max(0, ...older.map((job) => job.lines.length));
  const thin = !latest.lines.length || (latest.lines.length < 3 && most >= latest.lines.length + 2);
  checks.push(check("experience", "latest", "Your newest job says the most", 14, thin ? (latest.lines.length ? 0.4 : 0) : 1, thin ? `${count(latest.lines.length, "line")} about ${nameOf(latest)}, ${most ? `up to ${most} about older jobs` : "and nothing more"}.` : "It does."));
  if (thin) {
    const head = latest.head as NonNullable<Entry["head"]>;
    marks.push(mark({ rule: "thin-latest", score: "experience", shape: "bracket", anchors: [wholeBlock(head)], key: "thin", quote: head.text, note: latest.lines.length ? "More about this one" : "What did you do here?", title: "Your newest job needs the most detail", why: "It is the best sign of what you can do now, so readers spend their time here. Three to five lines are good.", question: "What are you most proud of in this job? Who noticed?", weight: 64, tone: "ask" }));
  }

  const crowded = older.filter((job) => job.lines.length > 7).length + (latest.lines.length > 9 ? 1 : 0);
  const empty = older.filter((job) => !job.lines.length && profile.level !== "senior").length;
  checks.push(check("experience", "amount", "A good amount about each job", 8, 1 - (crowded + empty) * 0.35, crowded ? `${count(crowded, "job")} with so many lines that the best ones get lost.` : empty ? `${count(empty, "job")} without a single line about the work.` : "Three to six lines is about right."));
  return { checks, marks };
}

/** Long sentences without bullet points are hard to scan. */
function bulletFindings({ outline }: Context): { checks: Check[]; marks: Mark[] } {
  const entries = [...outline.jobs, ...outline.projects].filter((entry) => entry.lines.filter((line) => line.role === "text").length >= 3);
  if (!entries.length) return { checks: [], marks: [] };
  const plain = entries.flatMap((entry) => entry.lines.filter((line) => line.role === "text"));
  const [first] = plain;
  return {
    checks: [],
    marks: [
      mark({
        rule: "bullets", score: "experience", shape: "bracket", anchors: plain.slice(0, 3).map(wholeBlock), key: "bullets", quote: first.text,
        note: "Make these a list", title: "Sentences without bullet points", why: "People scan down the left edge of a page. A small dot at the start of each line shows them where to look.",
        choices: [{ label: "Add bullet points", edits: plain.map((block) => ({ type: "role", block: block.id, role: "bullet" })) }], weight: 34, tone: "fix",
      }),
    ],
  };
}

export const history: Rule = (context): Findings => {
  const parts = [orderFindings(context), gapFindings(context), detailFindings(context), bulletFindings(context)];
  return { checks: parts.flatMap((part) => part.checks), marks: parts.flatMap((part) => part.marks) };
};
