import type { Edit } from "../../sheet/edit";
import type { Block } from "../../sheet/types";
import { DECLARATION, PERSONAL_DETAILS, REFERENCES_LINE, SCHOOL_EMAIL, SIGNATURE } from "../data/personal";
import { draftSummary } from "../summary";
import { anchor, check, count, mark, wholeBlock } from "../tools";
import type { Check, Context, Findings, Mark, Rule } from "../types";

/** What should be on the page and what can go: personal details, old formalities, the objective, links, and where education stands. */

const removeAll = (blocks: Block[]): Edit[] => blocks.map((block) => ({ type: "remove", block: block.id }));

/** Removes the lines, and the heading too when nothing is left under it. */
function removeWithHeading(context: Context, blocks: Block[]): Edit[] {
  const gone = new Set(blocks.map((block) => block.id));
  const empty = context.outline.sections.filter((section) => section.blocks.length && section.blocks.every((block) => gone.has(block.id)));
  const covered = new Set(empty.flatMap((section) => section.blocks.map((block) => block.id)));
  return [...removeAll(empty.map((section) => section.heading)), ...removeAll(blocks.filter((block) => !covered.has(block.id)))];
}

function personalFindings(context: Context): Findings {
  const { sheet, profile } = context;
  const lines = sheet.blocks.filter((block) => block.role !== "heading" && block.role !== "name");
  const found = lines.flatMap((block) => {
    const detail = PERSONAL_DETAILS.find(({ match }) => match.test(block.text));
    return detail ? [{ block, detail }] : [];
  });
  const formal = lines.filter((block) => DECLARATION.test(block.text));
  const signatures = lines.filter((block) => SIGNATURE.test(block.text));
  const marks: Mark[] = [];

  const danger = found.filter(({ detail }) => detail.danger);
  if (danger.length) {
    const blocks = danger.map(({ block }) => block);
    marks.push(mark({
      rule: "danger", score: "experience", shape: "strike", anchors: blocks.slice(0, 4).map(wholeBlock), key: "danger", quote: danger.map(({ detail }) => detail.name).join(", "),
      note: "Take this off today", title: "This can be used to steal your identity",
      why: `A résumé is copied to many people you do not know. An ${danger[0].detail.name} on it can be misused. A real employer asks for it only after you accept the job.`,
      choices: [{ label: "Remove it", edits: removeWithHeading(context, blocks) }], weight: 99, tone: "fix",
    }));
  }

  const personal = found.filter(({ detail }) => !detail.danger);
  if (personal.length) {
    const blocks = personal.map(({ block }) => block);
    const names = [...new Set(personal.map(({ detail }) => detail.name))];
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    const abroad = profile.region === "international";
    marks.push(mark({
      rule: "personal", score: "experience", shape: "strike", anchors: blocks.slice(0, 6).map(wholeBlock), key: "personal", quote: list,
      note: abroad ? "Leave these out" : "You can leave these out", title: abroad ? "Personal details to leave out" : "Personal details nobody needs yet",
      why: abroad
        ? `In many countries employers must not choose by ${list}, so they prefer not to see it. Leaving it out protects you and them.`
        : `Many Indian résumés list ${list}, and some government forms ask for it. Most private companies do not need it before they hire you, and it takes space from your work.`,
      choices: [{ label: blocks.length > 1 ? `Remove ${blocks.length} lines` : "Remove it", edits: removeWithHeading(context, blocks) }], weight: abroad ? 66 : 47, tone: "fix",
    }));
  }

  if (formal.length) {
    const blocks = [...formal, ...signatures];
    marks.push(mark({
      rule: "declaration", score: "experience", shape: "strike", anchors: blocks.slice(0, 4).map(wholeBlock), key: "declaration", quote: formal[0].text,
      note: "No need to swear", title: "The declaration is not needed",
      why: "It belongs on paper forms with a signature. On a résumé everyone already expects the truth. Use the lines for one more project.",
      choices: [{ label: "Remove it", edits: removeWithHeading(context, blocks) }], weight: 45, tone: "fix",
    }));
  }

  const references = lines.filter((block) => REFERENCES_LINE.test(block.text));
  for (const block of references) {
    marks.push(mark({ rule: "references", score: "experience", shape: "strike", anchors: [wholeBlock(block)], key: "references", quote: block.text, note: "They will ask", title: "Everyone knows this", why: "If they want references, they ask. The line can go.", choices: [{ label: "Cut it", edits: removeWithHeading(context, [block]) }], weight: 43, tone: "fix" }));
  }

  const titles = lines.filter((block) => /^(?:my\s+)?(?:resume|résumé|curriculum vitae|cv|bio-?\s?data)$/i.test(block.text.trim()));
  for (const block of titles) {
    marks.push(mark({ rule: "page-title", score: "experience", shape: "strike", anchors: [wholeBlock(block)], key: "title", quote: block.text, note: "We can see that", title: "No title needed", why: "Your name is the title. The top of the page is the most valuable place on it.", choices: [{ label: "Cut it", edits: removeAll([block]) }], weight: 41, tone: "fix" }));
  }

  const old = personal.length + formal.length + references.length + titles.length + danger.length * 3;
  return {
    checks: [check("experience", "personal", profile.region === "international" ? "No private details" : "Space is used for your work", 10, 1 - old * (profile.region === "international" ? 0.2 : 0.1), old ? `${count(old, "line")} about private details or formalities.` : "Nothing private, nothing old-fashioned.")],
    marks,
  };
}

function emailFindings({ outline }: Context): Findings {
  const { email } = outline;
  const block = email ? outline.contact.find((line) => line.text.includes(email)) : undefined;
  if (!email || !block || !SCHOOL_EMAIL.test(email.split("@")[0])) return { checks: [], marks: [] };
  const from = block.text.indexOf(email);
  return {
    checks: [],
    marks: [
      mark({
        rule: "email-name", score: "experience", shape: "circle", anchors: [anchor(block, from, from + email.length)], quote: email, note: "A plainer address?", title: "This address sounds like a nickname",
        why: "It works, but it is the first thing a stranger reads about you. Your name is enough. A new address is free and can forward to this one.",
        question: "Is something like firstname.lastname still free?", weight: 49, tone: "ask",
      }),
    ],
  };
}

/** "To obtain a challenging position in a reputed organization..." */
const OBJECTIVE = /^(?:\W*)(?:to (?:obtain|get|secure|seek|find|pursue|work|be|build|enhance|utili[sz]e|use|make|join|grow|start|begin|give|excel|achieve|contribute|become|have|explore)|seeking|looking for|searching for|aspiring|i want|i wish|i am (?:looking|seeking)|my (?:goal|aim|objective|ambition) is|intend to|willing to work|want to)\b/i;
const OBJECTIVE_WORDS = /\b(?:challenging|reputed|reputable|esteemed|renowned|leading|progressive|growth[- ]oriented|professional growth|growth|position|opportunity|organi[sz]ation|career|environment|company|concern)\b/i;

function openingFindings(context: Context): Findings {
  const { outline, english } = context;
  const blocks = [...outline.intro, ...outline.sections.filter((section) => section.kind === "summary").flatMap((section) => section.blocks)].filter((block) => block.text.length > 24);
  if (!blocks.length || !english) return { checks: [], marks: [] };
  const wish = blocks.find((block) => OBJECTIVE.test(block.text) && OBJECTIVE_WORDS.test(block.text));
  if (!wish) return { checks: [check("experience", "opening", "The first lines say what you bring", 10, 1, "They are about what you can do.")], marks: [] };
  const draft = draftSummary(context);
  return {
    checks: [check("experience", "opening", "The first lines say what you bring", 10, 0, "The first lines say what you want.")],
    marks: [
      mark({
        rule: "objective", score: "experience", shape: "strike", anchors: [wholeBlock(wish)], key: "objective", quote: `${wish.text.slice(0, 70)}…`,
        note: "Say what you bring", title: "This says what you want",
        why: "The reader wants to know what you can do for them. This sentence could stand on any résumé. Two facts from your own page are stronger.",
        choices: draft ? [{ label: "Use this", edits: [{ type: "replace", block: wish.id, from: 0, to: wish.text.length, text: draft }], result: draft }] : [], weight: 90, tone: "fix",
      }),
    ],
  };
}

function linkFindings({ outline, source, profile, sheet }: Context): Findings {
  // A nurse or an accountant has no portfolio, and asking for one would only worry them.
  const needsWork = profile.field === "software" || profile.field === "design" || profile.field === "data";
  if (!needsWork) return { checks: [], marks: [] };
  const all = [...outline.links, ...source.links].join(" ");
  const shows = /github\.com|gitlab\.com|bitbucket\.org|behance\.net|dribbble\.com|kaggle\.com|\.io\b|vercel\.app|netlify\.app|portfolio|play\.google\.com|apps\.apple\.com|medium\.com|youtube\.com/i.test(all);
  const checks: Check[] = [check("experience", "links", "A link to your work", 8, shows ? 1 : 0, shows ? "There is one." : "No link to code, designs or a live project.")];
  if (shows) return { checks, marks: [] };
  const target = outline.projects[0]?.head ?? outline.contact.at(-1) ?? sheet.blocks[0];
  if (!target) return { checks, marks: [] };
  const end = target.text.length;
  return {
    checks,
    marks: [
      mark({
        rule: "no-link", score: "experience", shape: "caret", anchors: [anchor(target, end, end)], key: "link", quote: target.text, insert: "link?", note: "Where can I see it?", title: "No link to your work",
        why: "A working link proves more than ten adjectives. GitHub, a live page, a short video or a PDF of your designs: any of these will do.",
        question: "What is the address?", choices: [{ label: "Add the link", edits: [{ type: "replace", block: target.id, from: end, to: end, text: " | [your link]" }], result: `${target.text} | [your link]` }], weight: profile.level === "student" ? 60 : 38, tone: "ask",
      }),
    ],
  };
}

/** Students show their degree early. Later on, work comes first. */
function placeFindings({ outline, profile }: Context): Findings {
  const kinds = outline.sections.map((section) => section.kind);
  const education = kinds.indexOf("education");
  const work = kinds.indexOf("experience");
  if (education === -1 || work === -1) return { checks: [], marks: [] };
  const paid = outline.jobs.some((job) => !job.internship);
  const wrong = profile.level !== "student" && paid && education < work;
  const checks = [check("experience", "education", "Education is in the right place", 6, wrong ? 0.2 : 1, wrong ? "It stands above your work." : "Yes.")];
  if (!wrong) return { checks, marks: [] };
  const heading = outline.sections[education].heading;
  const after = outline.sections[kinds.lastIndexOf("experience") + 1]?.heading.id ?? null;
  return {
    checks,
    marks: [
      mark({
        rule: "education-place", score: "experience", shape: "bracket", anchors: [wholeBlock(heading)], key: "place", quote: heading.text, note: "Work goes first now", title: "Your work matters more than your degree now",
        why: "After the first year or two of work, readers look at your jobs first. Education can follow in a line or two.",
        choices: [{ label: "Move it below", edits: [{ type: "moveSection", heading: heading.id, before: after }] }], weight: 48, tone: "fix",
      }),
    ],
  };
}

/** School marks help for a year or two after school. After that they only take space. */
function schoolFindings({ outline, profile }: Context): Findings {
  if (profile.level !== "senior") return { checks: [], marks: [] };
  const school = outline.degrees.filter((degree) => /\b(?:ssc|hsc|10th|12th|class (?:x|xii|10|12)|intermediate|matriculation|higher secondary|secondary school|high school)\b/i.test([degree.head, ...degree.details].map((block) => block?.text ?? "").join(" ")));
  const blocks = school.flatMap((entry) => [entry.head, entry.dates, ...entry.details, ...entry.lines].filter((block) => block !== undefined));
  if (!blocks.length || school.length === outline.degrees.length) return { checks: [], marks: [] };
  return {
    checks: [],
    marks: [mark({ rule: "school", score: "experience", shape: "strike", anchors: blocks.slice(0, 4).map(wholeBlock), key: "school", quote: school.map((entry) => entry.head?.text ?? "").join(", "), note: "School can go now", title: "School results from long ago", why: "With your years of work, nobody chooses you for a school mark. Your degree is enough.", choices: [{ label: "Remove it", edits: removeAll(blocks) }], weight: 34, tone: "fix" })],
  };
}

export const content: Rule = (context): Findings => {
  const parts = [personalFindings(context), emailFindings(context), openingFindings(context), linkFindings(context), placeFindings(context), schoolFindings(context)];
  return { checks: parts.flatMap((part) => part.checks), marks: parts.flatMap((part) => part.marks) };
};
