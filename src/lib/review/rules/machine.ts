import { ROLE_WORDS } from "../../resume/words";
import { findSkills } from "../../resume/skills";
import { EMAIL, findPhone } from "../../sheet/contact";
import { sheetText } from "../../sheet/edit";
import type { SheetSection } from "../../sheet/outline";
import { KIND_NAMES } from "../../sheet/types";
import { anchor, check, count, mark, wholeBlock, wordCount } from "../tools";
import type { Check, Context, Findings, Mark, Rule } from "../types";
import { dateMark } from "./consistency";

/**
 * Can software copy the words out of the file in the right order and find the basics?
 * Problems of the layout are marked `fixedByDownload`, because the copy people take home does not have them.
 */

const onlyInFile = { fixedByDownload: true };

/** Things we can only see in a real file, not in pasted text. */
function layoutFindings({ source }: Context): Findings {
  const { kind, signals, headerOnly, fileName } = source;
  if (kind === "text") return { checks: [], marks: [] };
  const checks: Check[] = [];
  const marks: Mark[] = [];
  const note = (rule: string, words: string, title: string, why: string, weight: number) => marks.push(mark({ rule, score: "machine", shape: "bracket", anchors: [], key: rule, note: words, title, why, weight, tone: "fix" }));

  if (kind === "pdf") {
    checks.push(check("machine", "text", "The words can be copied", 20, signals.hasTextLayer ? 1 : 0, signals.hasTextLayer ? "This PDF has real text in it, not a picture." : "This PDF is a picture. Software sees nothing in it."));
    checks.push(check("machine", "columns", "One column", 15, signals.multiColumn ? 0.2 : 1, signals.multiColumn ? "Two columns. Some programs read straight across and mix them." : "Read from top to bottom without mixing.", onlyInFile));
    if (signals.multiColumn) note("columns", "Two columns. I made it one", "Your page had two columns", "Some programs read a line straight across both columns, so your job title ends up next to your hobbies. This copy has one column. Open “As a machine reads it” to see the difference.", 52);
  } else {
    const { tables, textBoxes } = signals;
    const hidden = headerOnly.filter((line) => EMAIL.test(line) || findPhone(line));
    checks.push(check("machine", "tables", "No tables", 12, 1 - tables * 0.5, tables ? `${count(tables, "table")}. Some programs read the cells in a strange order.` : "Good.", onlyInFile));
    checks.push(check("machine", "boxes", "No text boxes", 12, 1 - textBoxes * 0.5, textBoxes ? `${count(textBoxes, "text box", "text boxes")}. Many programs skip what is inside.` : "Good.", onlyInFile));
    checks.push(check("machine", "header", "Contact details are on the page", 11, hidden.length ? 0 : 1, hidden.length ? "They are in the Word header, and many programs do not look there." : "Not hidden in the Word header.", onlyInFile));
    if (tables) note("tables", "I took this out of the table", "Your page was built with a table", "A table looks tidy, but some programs read it cell by cell and lose the order. This copy has the same words in one column.", 50);
    if (textBoxes) note("boxes", "I took this out of the box", "Some text was in a text box", "Many programs skip text boxes, so the reader may never see that part. Here it stands on the page like everything else.", 54);
    if (hidden.length) note("header", "I moved your details down here", "Your contact details were in the Word header", "Many programs ignore the header and footer. Then your résumé arrives without a phone number or an email.", 62);
  }

  const icons = signals.iconGlyphs;
  checks.push(check("machine", "icons", "No icon symbols", 5, icons ? 0.2 : 1, icons ? `${count(icons, "symbol")} from an icon font. They become empty boxes when the text is copied.` : "Good.", onlyInFile));
  checks.push(check("machine", "type", "A file type everyone can open", 4, 1, kind === "pdf" ? "PDF." : "Word."));
  const vague = /^(?:my[-_ ]?)?(?:new[-_ ]?)?(?:resume|résumé|cv|document|untitled|doc|file|scan|img|download)[-_ ()\d]*(?:final|new|latest|copy|updated|version|v?\d+)*[-_ ()\d]*\.\w+$/i.test(fileName);
  checks.push(check("machine", "file", "Your name is in the file name", 3, vague ? 0 : 1, vague ? `“${fileName}” looks like everyone else's file in a full folder.` : `“${fileName}” is easy to find again.`, onlyInFile));
  return { checks, marks };
}

/** What a strange heading is probably about, judged by what stands under it. */
function guessKind(section: SheetSection): "experience" | "skills" | "education" | null {
  const text = section.blocks.map((block) => block.text).join("\n");
  const dated = section.entries.filter((entry) => entry.span && entry.head);
  if (dated.length && dated.some((entry) => ROLE_WORDS.test(entry.head?.text ?? "")) && section.entries.some((entry) => entry.lines.length)) return "experience";
  if (/\b(?:b\.?tech|b\.?e|b\.?sc|b\.?com|bachelor|master|m\.?tech|mba|diploma|university|college)\b/i.test(text) && dated.length) return "education";
  return findSkills(text).length >= 4 && wordCount(text) < 60 ? "skills" : null;
}

function headingFindings({ outline }: Context): Findings {
  const { sections } = outline;
  const title = "Section names that software knows";
  if (!sections.length) {
    return {
      checks: [check("machine", "headings", title, 8, 0, "We found no headings at all.")],
      marks: [mark({ rule: "headings", score: "machine", shape: "bracket", anchors: [], key: "none", note: "Where are the headings?", title: "No section headings", why: "Headings such as Experience, Education and Skills tell people and programs where to look.", question: "Click a line on the page and make it a heading.", weight: 70, tone: "ask" })],
    };
  }
  const unusual = sections.flatMap((section) => {
    const kind = section.kind === "other" ? guessKind(section) : null;
    return kind ? [{ section, kind }] : [];
  });
  return {
    checks: [check("machine", "headings", title, 8, 1 - unusual.length * 0.5, unusual.length ? `“${unusual[0].section.heading.text}” may not be recognised.` : `${count(sections.length, "section")}, all with common names.`)],
    marks: unusual.map(({ section, kind }) =>
      mark({
        rule: "heading-name", score: "machine", shape: "circle", anchors: [wholeBlock(section.heading)], quote: section.heading.text, insert: KIND_NAMES[kind],
        note: "Use the plain name", title: "An unusual section name", why: `Software looks for words such as “${KIND_NAMES[kind]}”. A creative heading can hide everything under it.`,
        choices: [{ label: "Use this", edits: [{ type: "replace", block: section.heading.id, from: 0, to: section.heading.text.length, text: KIND_NAMES[kind] }, { type: "role", block: section.heading.id, role: "heading", kind }], result: KIND_NAMES[kind] }], weight: 57, tone: "fix",
      }),
    ),
  };
}

function contactFindings({ outline, sheet, profile }: Context): Findings {
  const { email, phone, place, contact } = outline;
  const checks = [
    check("machine", "email", "An email address", 8, email ? 1 : 0, email ?? "We did not find one."),
    check("machine", "phone", "A phone number", 6, phone ? 1 : 0, phone ?? "We did not find one."),
    check("machine", "place", "Your city", 4, place ? 1 : 0, place ? place.place : "We did not find one."),
  ];
  const line = contact.findLast((block) => block.role === "contact") ?? sheet.blocks.find((block) => block.role === "title" || block.role === "name");
  const missing = [email ? null : "email", phone ? null : "phone", place ? null : "city"].filter((item) => item !== null);
  if (!line || !missing.length) return { checks, marks: [] };
  const end = line.text.length;
  const words = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0];
  const added = missing.map((item) => `[your ${item}]`).join(" | ");
  const isOwnLine = line.role === "contact";
  return {
    checks,
    marks: [
      mark({
        rule: "contact", score: "machine", shape: "caret", anchors: [anchor(line, end, end)], key: missing.join(), quote: line.text, insert: `${missing[0]}?`,
        note: missing.length > 1 || missing[0] !== "city" ? "How do they reach you?" : "Which city?", title: `No ${words} found`,
        why: missing.includes("email") || missing.includes("phone")
          ? "If they like you, this is the one thing they need. Put it as plain text at the top of the page."
          : `Recruiters often search by city${profile.region === "india" ? ", and many jobs are for people nearby" : ""}. The city is enough. Leave the street and house number out.`,
        choices: [{ label: "Add it", edits: isOwnLine ? [{ type: "replace", block: line.id, from: end, to: end, text: ` | ${added}` }] : [{ type: "insert", after: line.id, block: { role: "contact", text: added } }], result: isOwnLine ? `${line.text} | ${added}` : added }],
        weight: missing.includes("email") || missing.includes("phone") ? 95 : 42, tone: "ask",
      }),
    ],
  };
}

/** "LinkedIn" as a blue word hides its address from everyone who prints the page or copies the text. */
function linkFindings({ outline, source, sheet }: Context): Findings {
  const text = sheetText(sheet).toLowerCase();
  const plain = (url: string) => url.replace(/^(?:https?:\/\/)?(?:www\.)?/i, "").replace(/\/$/, "");
  const hidden = source.links.filter((url) => /^https?:/i.test(url)).map(plain).filter((url) => !text.includes(url.toLowerCase()));
  if (!source.links.length && !outline.links.length) return { checks: [], marks: [] };
  const spot = hidden.flatMap((url) => {
    const site = url.match(/linkedin|github|behance|dribbble|kaggle|leetcode/i)?.[0];
    if (!site) return [];
    const word = new RegExp(`\\b${site}\\b(?!\\.)`, "i");
    const block = outline.contact.find((line) => word.test(line.text));
    const from = block?.text.search(word) ?? -1;
    return block && from >= 0 ? [{ url, block, from, to: from + site.length }] : [];
  });
  const checks = [check("machine", "links", "Links are written out", 4, 1 - hidden.length * 0.5, hidden.length ? `${count(hidden.length, "link is", "links are")} hidden behind a word.` : "Good.")];
  if (!spot.length) return { checks, marks: [] };
  const [first] = spot;
  return {
    checks,
    marks: [
      mark({
        rule: "hidden-link", score: "machine", shape: "underline", anchors: spot.map(({ block, from, to }) => anchor(block, from, to)), key: "links", quote: first.block.text.slice(first.from, first.to), insert: first.url,
        note: "Write the address", title: "The address is hidden behind a word", why: "On paper, and in many programs, only the word is left. Then nobody can visit it.",
        choices: [{ label: spot.length > 1 ? `Write all ${spot.length}` : "Write it out", edits: spot.map(({ url, block, from, to }) => ({ type: "replace", block: block.id, from, to, text: url })), result: first.url }], weight: 37, tone: "fix",
      }),
    ],
  };
}

const PAGE_WORDS = 540;
const PAGES = { student: 1, early: 2, senior: 3 };

function sizeCheck({ sheet, source, profile }: Context): Check {
  const words = wordCount(sheetText(sheet));
  const pages = source.kind === "pdf" ? source.pages : Math.max(1, Math.round((words / PAGE_WORDS) * 2) / 2);
  const limit = PAGES[profile.level];
  const share = pages <= limit ? 1 : pages <= limit + 1 ? 0.6 : 0.1;
  const size = source.kind === "pdf" ? count(pages, "page") : `About ${count(pages, "page")} (${words} words)`;
  if (words < 120) return check("machine", "size", "The right length for your experience", 6, 0.3, `Only ${words} words. There is room for more.`);
  return check("machine", "size", "The right length for your experience", 6, share, pages > limit ? `${size}. For your years of work, ${count(limit, "page")} would be easier to read.` : `${size}. That fits.`);
}

export const machine: Rule = (context): Findings => {
  const dates = dateMark(context);
  const parts = [layoutFindings(context), headingFindings(context), contactFindings(context), linkFindings(context)];
  const mixed = dates.styles.length > 1;
  return {
    checks: [
      ...parts.flatMap((part) => part.checks),
      check("machine", "dates", "Dates are written in one way", 6, mixed ? 0.3 : 1, mixed ? "There are different formats. Software works out your years from these." : "The same everywhere."),
      sizeCheck(context),
    ],
    marks: [...parts.flatMap((part) => part.marks), ...(dates.mark ? [dates.mark] : [])],
  };
};
