import type { ReadDocument, TextLine } from "../documents/read-document";
import { headingKind, typicalSize, type SectionKind } from "../resume/headings";
import { parseResume } from "../resume/parse";
import { splitSections, type Section } from "../resume/sections";
import { isTableHeader } from "../resume/tables";
import { ROLE_WORDS } from "../resume/words";
import { PERSONAL_DETAILS } from "../review/data/personal";
import { isContactLine, isPlace } from "./contact";
import { entriesToBlocks } from "./entries";
import { joinLines, type Item } from "./join";
import type { Block, BlockRole, Sheet } from "./types";

type NewBlock = Omit<Block, "id">;

/** Sections made of jobs, degrees or projects, each with a title line and some lines under it. */
const ENTRY_SECTIONS = new Set<SectionKind>(["experience", "education", "projects", "volunteering", "publications"]);
/** Sections that are often a column of single words. They read better as one line. */
const LIST_SECTIONS = new Set<SectionKind>(["skills", "languages", "interests"]);

/**
 * Puts the column with the jobs before the side column. The reader returns the left column first,
 * which on many designs is only contact details and skills. What stands above the first heading of the
 * side column goes to the very top: that is the name, the job title or the address.
 */
function mainColumnFirst(lines: TextLine[]): TextLine[] {
  const result: TextLine[] = [];
  const sides: TextLine[] = [];
  const size = typicalSize(lines);
  for (const page of new Set(lines.map((line) => line.page))) {
    const onPage = lines.filter((line) => line.page === page);
    const right = onPage.filter((line) => line.column === 1);
    if (!right.length) {
      result.push(...onPage);
      continue;
    }
    const start = Math.min(...right.map((line) => line.x));
    const crossing = onPage.filter((line) => line.column === 0 && line.right > start + 6);
    const left = onPage.filter((line) => line.column === 0 && !crossing.includes(line));
    const weigh = (group: TextLine[]) => group.reduce((sum, line) => sum + line.text.length + (/^(work |professional )?(experience|employment)/i.test(line.text) ? 2000 : 0), 0);
    const [main, side] = weigh(right) > weigh(left) ? [right, left] : [left, right];
    const heading = side.findIndex((line) => headingKind(line, size));
    const above = page > 1 ? 0 : heading === -1 ? side.length : heading;
    result.push(...crossing, ...side.slice(0, above), ...main);
    sides.push(...side.slice(above));
  }
  return [...result, ...sides];
}

/** "E X P E R I E N C E" is one word for a reader and ten letters for a machine. */
const headingText = (title: string) => title.replace(/[:\s]+$/, "").replace(/^(?:\S ){3,}\S$/, (spaced) => spaced.replace(/ /g, ""));

const cell = (text: string) => text.replace(/\s{2,}/g, " ").trim();

/** "Kafka •••○○" says nothing to a program and little to a person. The skill stays, the dots go. */
const withoutRating = (item: Item): Item => ({ ...item, text: item.text.replace(/\s*[•●○◦◉★☆■□▪▫]{3,}/g, "") });
/** A small envelope in front of an address. Many fonts have no such sign, and a program cannot read it. */
const withoutIcons = (block: NewBlock): NewBlock => ({ ...block, text: block.text.replace(/[\p{So}\uFE0F]+\s*/gu, "") });

function listToBlocks(lines: Item[]): NewBlock[] {
  const items = lines.map(withoutRating).filter((item) => item.text);
  const single = items.every((item) => item.text.split(/\s+/).length <= 5 && !/[:,;|]/.test(item.text));
  if (items.length >= 3 && single) return [{ role: "text", text: items.map((item) => cell(item.text)).join(", ") }];
  return items.map((item) => {
    // A table row such as "Languages  Python, Java" becomes "Languages: Python, Java".
    const row = item.text.match(/^([^,:]{3,26}?)\s{2,}(\S.*)$/);
    return { role: item.bullet ? "bullet" : "text", text: row ? `${row[1]}: ${cell(row[2])}` : cell(item.text) } as NewBlock;
  });
}

function sectionToBlocks(section: Section, document: ReadDocument): NewBlock[] {
  const isList = LIST_SECTIONS.has(section.kind);
  const items = joinLines(section.lines, document, section.kind === "contact" ? "single" : isList ? "list" : "sentences");
  if (ENTRY_SECTIONS.has(section.kind) || items.some((item) => isTableHeader(item.text))) return entriesToBlocks(items);
  if (isList) return listToBlocks(items);
  return items.map((item) => ({ role: item.bullet ? "bullet" : "text", text: cell(item.text) }));
}

const PAGE_TITLE = /^(?:my\s+)?(?:resume|résumé|curriculum vitae|cv|bio-?\s?data)$/i;

/** Lines above the first heading: name, job title, contact details and sometimes a short summary. */
function topToBlocks(lines: TextLine[], name: string | undefined, document: ReadDocument): NewBlock[] {
  const blocks: NewBlock[] = [];
  let nameFound = false;
  for (const item of joinLines(lines, document)) {
    let text = item.text;
    if (name && !nameFound && text.startsWith(name)) {
      nameFound = true;
      text = text.slice(name.length).replace(/^[\s|•·,–—-]+/, "");
      if (!text) continue;
    }
    const role: BlockRole = isContactLine(text) || isPlace(text) ? "contact" : text.length > 90 ? "text" : text.split(/\s+/).length <= 12 && !blocks.some((block) => block.role === "title") && (ROLE_WORDS.test(text) || !blocks.length) ? "title" : "text";
    blocks.push({ role, text: role === "contact" ? text.replace(/\s{2,}/g, " | ") : cell(text) });
  }
  return blocks;
}

/** Joins several short contact lines, as found in side columns, into lines a reader can scan. */
function tidyContact(blocks: NewBlock[]): NewBlock[] {
  if (blocks.length < 3 || blocks.some((block) => block.text.length > 60)) return blocks;
  const lines: string[] = [];
  for (const { text } of blocks) {
    const last = lines.at(-1);
    if (last && last.length + text.length < 78) lines[lines.length - 1] = `${last} | ${text}`;
    else lines.push(text);
  }
  return lines.map((text) => ({ role: "contact", text }));
}

/** Some files break the name over two lines: "FARHAN" and "QURESHI". */
function wholeName(name: string | undefined, lines: TextLine[]): string | undefined {
  const index = lines.findIndex((line) => line.text.trim() === name);
  const next = lines[index + 1];
  if (!name || index === -1 || !next || name.includes(" ")) return name;
  const matches = /^\p{Lu}[\p{L}'.-]+$/u.test(next.text.trim()) && Math.abs(next.size - lines[index].size) < 1 && (next.size > 13 || next.text === next.text.toUpperCase());
  return matches ? `${name} ${next.text.trim()}` : name;
}

const isNamePart = (text: string, name: string) => name.includes(" ") && name.split(" ").length === 2 && name.split(" ").includes(text.trim());

/** "BIO-DATA" or "Resume" above the name. It is set aside first, or it would be taken for the name. */
function setTitleAside(document: ReadDocument): { document: ReadDocument; titles: string[] } {
  const titles = document.lines.slice(0, 3).filter((line) => PAGE_TITLE.test(line.text.trim()));
  if (!titles.length) return { document, titles: [] };
  const lines = document.lines.filter((line) => !titles.includes(line));
  return { document: { ...document, lines, text: lines.map((line) => line.text).join("\n") }, titles: titles.map((line) => cell(line.text)) };
}

/** Rebuilds a résumé as one clean column of blocks. Every line of the original is kept somewhere. */
export function buildSheet(original: ReadDocument): Sheet {
  const { document, titles } = setTitleAside(original);
  const lines = document.signals.multiColumn && document.kind === "pdf" ? mainColumnFirst(document.lines) : document.lines;
  const name = wholeName(parseResume(document).name, lines);
  const sections = splitSections(lines.filter((line) => !name || !isNamePart(line.text, name)));
  const top: NewBlock[] = [];
  const body: NewBlock[] = [];

  sections.forEach((section, index) => {
    if (!section.title) {
      top.push(...topToBlocks(section.lines, name, document));
      return;
    }
    let blocks = sectionToBlocks({ ...section, lines: name ? section.lines.filter((line) => line.text.trim() !== name) : section.lines }, document);
    if (section.kind === "contact") {
      const contact = blocks.filter((block) => (isContactLine(block.text) && !PERSONAL_DETAILS.some(({ match }) => match.test(block.text))) || isPlace(block.text));
      top.push(...contact.map((block) => ({ role: "contact" as const, text: block.text })));
      blocks = blocks.filter((block) => !contact.includes(block));
      if (!blocks.length) return;
    }
    if (blocks.length || index > 0) body.push({ role: "heading", kind: section.kind, text: headingText(section.title) }, ...blocks);
  });

  // Word headers are invisible to many programs. Bring that text down onto the page.
  const hidden = document.signals.headerFooterText
    .split("\n")
    .map((line) => cell(line))
    .filter((line) => line && line.toLowerCase() !== name?.toLowerCase() && !/^page\s*\d*/i.test(line) && !document.text.includes(line));
  top.push(...hidden.map((text) => ({ role: isContactLine(text) ? "contact" : "text", text }) as NewBlock));

  const contact = tidyContact(top.filter((block) => block.role === "contact").map(withoutIcons));
  const title = top.filter((block) => block.role === "title");
  const rest = top.filter((block) => block.role !== "contact" && block.role !== "title");
  // The name may have been cut out above, or found inside a longer line. Either way it goes first.
  const all: NewBlock[] = [...titles.map((text) => ({ role: "text" as const, text })), ...(name ? [{ role: "name" as const, text: name }] : []), ...title, ...contact, ...rest, ...body];
  return { blocks: all.filter((block) => block.text || block.role === "heading").map((block, index) => ({ id: `b${index + 1}`, ...block })) };
}
