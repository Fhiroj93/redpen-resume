import { findSkills, isHardSkill, isTool, type SkillGroup, type SkillHit } from "../../resume/skills";
import type { Block } from "../../sheet/types";
import { SHOWN_BY, withImplied } from "../data/implied";
import { WEAK_SKILLS } from "../data/wording";
import { anchor, check, count, mark, phrasePattern, wholeBlock } from "../tools";
import type { Context, Field, Findings, Level, Mark, Rule } from "../types";

/** Compares the skills people list with the skills their work shows. */

const WEAK = WEAK_SKILLS.trim()
  .split("\n")
  .map((row) => {
    const [words, fields, why] = row.split(" | ").map((part) => part.trim());
    return { pattern: phrasePattern(words.split("/")), fields: fields === "all" ? null : (fields.split(",") as Field[]), why };
  });

/** Group names that fit on a résumé. */
const GROUP_NAMES: Partial<Record<SkillGroup, string>> = {
  "Programming languages": "Languages", "Web frontend": "Frontend", "Backend and APIs": "Backend", Mobile: "Mobile", Databases: "Databases", "Cloud and DevOps": "Cloud",
  "Data and AI": "Data", "Testing and quality": "Testing", "Computer science": "Computer science", Security: "Security", "Tools and ways of working": "Tools", Design: "Design",
  "Marketing and sales": "Marketing", "Business and finance": "Finance", "People and support": "People", "Healthcare and science": "Clinical", Engineering: "Engineering", "Soft skills": "Working with people",
};

interface Listed {
  block: Block;
  hit: SkillHit;
  from: number;
  to: number;
}

function listedSkills(blocks: Block[]): Listed[] {
  const seen = new Set<string>();
  return blocks.flatMap((block) =>
    findSkills(block.text).flatMap((hit) => {
      if (seen.has(hit.name)) return [];
      seen.add(hit.name);
      return [{ block, hit, from: hit.index, to: hit.index + hit.written[0].length }];
    }),
  );
}

function weakMarks(blocks: Block[], field: Field): Mark[] {
  const marks: Mark[] = [];
  for (const block of blocks) {
    // "Operating systems" is a course. "Windows" in a list is not a skill.
    for (const { pattern, fields, why } of WEAK) {
      if (fields && !fields.includes(field)) continue;
      for (const match of block.text.matchAll(pattern)) {
        const before = block.text.slice(0, match.index);
        const after = block.text.slice(match.index + match[0].length);
        if (!/(?:^|[,;:|/•&(]|\band)\s*$/i.test(before) || !/^\s*(?:$|[,;|/•&).]|and\b)/i.test(after)) continue;
        // Take the comma with it, so the list stays clean.
        const comma = after.match(/^\s*[,;|/]\s*/)?.[0].length ?? 0;
        const lead = comma ? 0 : (before.match(/\s*[,;|/]\s*$/)?.[0].length ?? 0);
        const from = match.index;
        const to = from + match[0].length;
        marks.push(
          mark({
            rule: "weak-skill", score: "skills", shape: "strike", anchors: [anchor(block, from, to)], quote: match[0],
            note: "Cut this one", title: `“${match[0]}” does not help you`, why,
            choices: [{ label: "Cut it", edits: [{ type: "replace", block: block.id, from: from - lead, to: to + comma, text: "" }] }], weight: 46, tone: "fix",
          }),
        );
      }
    }
  }
  return marks;
}

/** How many skills may stand without proof before an editor says something. Long careers do not fit on two pages. */
const PATIENCE: Record<Level, { missing: number; share: number }> = { student: { missing: 2, share: 0.75 }, early: { missing: 2, share: 0.65 }, senior: { missing: 4, share: 0.45 } };

/** Listed, but no job, project or summary mentions it. */
function unproven(listed: Listed[], shown: Set<string>, level: Level): { marks: Mark[]; hard: Listed[]; missing: Listed[] } {
  const hard = listed.filter(({ hit }) => isHardSkill(hit) && !["Tools and ways of working", "Computer science"].includes(hit.group));
  const missing = hard.filter(({ hit }) => !shown.has(hit.name));
  const limit = PATIENCE[level];
  if (missing.length < limit.missing || 1 - missing.length / hard.length > limit.share) return { marks: [], hard, missing };
  const top = missing.slice(0, 3);
  const names = top.map(({ hit }) => hit.written[0]);
  return {
    hard,
    missing,
    marks: [
      mark({
        rule: "claimed", score: "skills", shape: "underline", anchors: top.map(({ block, from, to }) => anchor(block, from, to)), key: "claimed", quote: names.join(", "),
        note: "Claimed, not shown", title: `${count(missing.length, "skill")} without a line that proves ${missing.length === 1 ? "it" : "them"}`,
        why: `Nothing in your jobs or projects mentions ${names.join(" or ")}. In an interview these are the first questions.`,
        question: `Where did you use ${names[0]}? Add it to that line. If you cannot remember, take it off the list.`,
        weight: 52, tone: "ask",
      }),
    ],
  };
}

/** The row that already holds skills of the same kind. "References on request" and "Team player" are not such rows. */
function bestRow(names: string[], listed: Listed[], blocks: Block[]): Block | undefined {
  const groups = new Set(findSkills(names.join(", ")).map((hit) => hit.group));
  const points = (block: Block) => listed.filter((item) => item.block === block).reduce((sum, { hit }) => sum + (groups.has(hit.group) ? 3 : isHardSkill(hit) ? 1 : 0), 0);
  return [...blocks].sort((a, b) => points(b) - points(a)).find((block) => points(block) > 0);
}

function unlisted(context: Context, listed: Listed[], blocks: Block[]): { mark: Mark | null; names: string[] } {
  const have = withImplied(listed.map(({ hit }) => hit.name));
  // GST and TDS are taxes. Nobody has to add "Taxation" to them.
  for (const { hit } of listed) for (const [skill, words] of SHOWN_BY) if (words.test(hit.name)) have.add(skill);
  const text = context.lines.map((line) => line.block.text).join("\n");
  const names = findSkills(text)
    .filter((hit) => !have.has(hit.name) && (isTool(hit) || hit.group === "Testing and quality"))
    .map((hit) => (hit.written[0].length > 3 && hit.written[0] === hit.written[0].toLowerCase() ? hit.name : hit.written[0]))
    .slice(0, 4);
  if (!names.length) return { mark: null, names };
  const last = bestRow(names, listed, blocks);
  if (!last) return { mark: null, names };
  const end = last.text.trimEnd().length;
  const text2 = `${/[,:]$/.test(last.text.trimEnd()) ? " " : ", "}${names.join(", ")}`;
  return {
    names,
    mark: mark({
      rule: "unlisted", score: "skills", shape: "caret", anchors: [anchor(last, end, end)], key: names.join(","), quote: names.join(", "), insert: names.slice(0, 2).join(", "),
      note: "You use these too", title: "Shown in your work, missing from the list",
      why: `Your lines mention ${names.join(", ")}, but the skills section does not. Recruiters often search that section first.`,
      choices: [{ label: "Add to the list", edits: [{ type: "replace", block: last.id, from: end, to: end, text: text2 }] }], weight: 40, tone: "fix",
    }),
  };
}

function softMark(listed: Listed[]): { mark: Mark | null; total: number } {
  const soft = listed.filter(({ hit }) => hit.group === "Soft skills");
  if (soft.length < 2) return { mark: null, total: soft.length };
  const words = soft.slice(0, 4).map(({ hit }) => hit.written[0]);
  return {
    total: soft.length,
    mark: mark({
      rule: "soft-skills", score: "skills", shape: "wave", anchors: soft.slice(0, 4).map(({ block, from, to }) => anchor(block, from, to)), key: "soft", quote: words.join(", "),
      note: "Show these in a line", title: "Personal qualities in the skills list",
      why: "Nobody can check these, and everyone lists them. They are believed when a line about your work shows them.",
      question: `When did your ${words[0].toLowerCase()} last make a difference? Write that as a bullet point.`, weight: 38, tone: "ask",
    }),
  };
}

/** One long row of skills becomes a few short rows with names. */
function groupMark(listed: Listed[], blocks: Block[]): Mark | null {
  const flat = blocks.find((block) => !/^[^,:]{2,30}:/.test(block.text) && block.text.split(",").length >= 12);
  if (!flat) return null;
  const rows = new Map<string, string[]>();
  let rest = flat.text;
  for (const { block, hit } of listed) {
    if (block !== flat) continue;
    const name = GROUP_NAMES[hit.group] ?? "Other";
    const item = flat.text.split(/\s*,\s*/).find((part) => part.includes(hit.written[0])) ?? hit.written[0];
    if (!rest.includes(item)) continue;
    rest = rest.replace(item, "");
    rows.set(name, [...(rows.get(name) ?? []), item.replace(/[.;]$/, "").trim()]);
  }
  const left = rest.split(",").map((part) => part.replace(/[.;]$/, "").trim()).filter(Boolean);
  if (left.length) rows.set("Also", left);
  const lines = [...rows].map(([name, items]) => `${name}: ${items.join(", ")}`);
  if (lines.length < 2) return null;
  const [first, ...others] = lines;
  return mark({
    rule: "group-skills", score: "skills", shape: "bracket", anchors: [wholeBlock(flat)], key: "group", quote: `${flat.text.slice(0, 60)}…`,
    note: "Group these", title: `${flat.text.split(",").length} skills in one row`,
    why: "Nobody reads a row this long. Three or four short groups can be scanned in a second.",
    choices: [
      {
        label: "Group them",
        edits: [{ type: "replace", block: flat.id, from: 0, to: flat.text.length, text: first }, ...others.reverse().map((text) => ({ type: "insert" as const, after: flat.id, block: { role: flat.role, text } }))],
        result: lines.join(" / "),
      },
    ],
    weight: 36, tone: "fix",
  });
}

export const skills: Rule = (context): Findings => {
  const { outline, profile, lines } = context;
  const blocks = outline.sections.filter((section) => section.kind === "skills").flatMap((section) => section.blocks);
  if (!blocks.length) {
    return { checks: [check("skills", "section", "There is a skills section", 20, 0, "We did not find one. Recruiters often look there first. Six to twelve skills are enough.")], marks: [] };
  }
  const listed = listedSkills(blocks);
  const work = [...lines.map((line) => line.block), ...outline.jobs.flatMap((job) => [job.head, ...job.details]), ...outline.projects.flatMap((project) => [project.head, ...project.details, ...project.lines]), ...outline.intro, ...outline.sections.filter((section) => section.kind === "summary").flatMap((section) => section.blocks)];
  const told = work.map((block) => block?.text ?? "").join("\n");
  const shown = withImplied([...findSkills(told).map((hit) => hit.name), ...SHOWN_BY.filter(([, words]) => words.test(told)).map(([skill]) => skill)]);
  const proof = unproven(listed, shown, profile.level);
  const weak = weakMarks(blocks, profile.field);
  const extra = unlisted(context, listed, blocks);
  const soft = softMark(listed);
  const group = groupMark(listed, blocks);
  const proven = proof.hard.length - proof.missing.length;
  return {
    checks: [
      check("skills", "section", "There is a skills section", 20, 1, `${count(listed.length, "skill")} we recognise.`),
      ...(proof.hard.length ? [check("skills", "shown", "Your work shows the skills you list", 35, (proven / proof.hard.length) * 1.4, `${proven} of ${proof.hard.length} appear in a job or project.${proof.missing.length ? ` Not shown: ${proof.missing.slice(0, 6).map(({ hit }) => hit.written[0]).join(", ")}.` : ""}`)] : []),
      check("skills", "listed", "The list has what your work shows", 15, 1 - extra.names.length * 0.3, extra.names.length ? `Used in your work but not listed: ${extra.names.join(", ")}.` : "Nothing important is missing."),
      check("skills", "grouped", "Easy to scan", 10, group ? 0.2 : 1, group ? "One long row. Groups are easier to read." : "Short or grouped."),
      check("skills", "current", "Nothing trivial or out of date", 10, 1 - weak.length * 0.35, weak.length ? `Could go: ${weak.map((item) => item.quote).join(", ")}.` : "Clean."),
      check("skills", "soft", "Personal qualities are shown, not listed", 10, soft.total < 2 ? 1 : 1 - soft.total * 0.25, soft.total < 2 ? "Fine." : `${soft.total} of them are only listed.`),
    ],
    marks: [...proof.marks, ...weak, ...(extra.mark ? [extra.mark] : []), ...(soft.mark ? [soft.mark] : []), ...(group ? [group] : [])],
  };
};
