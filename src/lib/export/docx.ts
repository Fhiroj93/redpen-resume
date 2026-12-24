import { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, TabStopType, TextRun, type ParagraphChild } from "docx";
import { EMAIL, LINK } from "../sheet/contact";
import type { Block, Sheet } from "../sheet/types";
import { PAGE, type PrintStyle } from "./styles";

/** Writes a Word file with real headings and real lists: no tables, no text boxes, nothing in the header. */

const twips = (points: number) => Math.round(points * 20);
const halfPoints = (points: number) => Math.round(points * 2);

/** Web and email addresses become links, the rest stays plain text. */
function runs(text: string, options: { bold?: boolean; size?: number } = {}): ParagraphChild[] {
  const parts: ParagraphChild[] = [];
  let at = 0;
  for (const match of text.matchAll(new RegExp(`${EMAIL.source}|${LINK.source}`, "gi"))) {
    if (match.index > at) parts.push(new TextRun({ text: text.slice(at, match.index), ...options }));
    const address = match[0];
    const link = address.includes("@") ? `mailto:${address}` : /^https?:/i.test(address) ? address : `https://${address}`;
    parts.push(new ExternalHyperlink({ link, children: [new TextRun({ text: address, ...options })] }));
    at = match.index + address.length;
  }
  if (at < text.length) parts.push(new TextRun({ text: text.slice(at), ...options }));
  return parts;
}

function paragraph(block: Block, dates: Block | null, style: PrintStyle): Paragraph {
  const width = PAGE.width - PAGE.side * 2;
  const line = { line: twips(style.leading), lineRule: "atLeast" as const };
  const alignment = style.centred ? AlignmentType.CENTER : AlignmentType.LEFT;
  switch (block.role) {
    case "name":
      return new Paragraph({ heading: HeadingLevel.TITLE, alignment, spacing: { after: 40 }, children: [new TextRun({ text: block.text, bold: true, size: halfPoints(style.name_.size) })] });
    case "title":
      return new Paragraph({ alignment, spacing: line, children: runs(block.text, { size: halfPoints(style.size + 1) }) });
    case "contact":
      return new Paragraph({ alignment, spacing: line, children: runs(block.text) });
    case "heading":
      return new Paragraph({
        heading: HeadingLevel.HEADING_1,
        keepNext: true,
        spacing: { before: twips(style.heading.before), after: twips(style.heading.after) },
        ...(style.heading.rule === "none" ? {} : { border: { [style.heading.rule === "below" ? "bottom" : "top"]: { style: BorderStyle.SINGLE, size: 6, space: 2, color: "26282D" } } }),
        children: [new TextRun({ text: block.text, bold: true, allCaps: style.heading.upper, size: halfPoints(style.heading.size) })],
      });
    case "entry":
      return new Paragraph({
        keepNext: true,
        spacing: { ...line, before: twips(4) },
        tabStops: [{ type: TabStopType.RIGHT, position: twips(width) }],
        children: [...runs(block.text, { bold: true }), ...(dates ? [new TextRun({ text: `\t${dates.text}` })] : [])],
      });
    case "bullet":
      return new Paragraph({ numbering: { reference: "dots", level: 0 }, spacing: line, children: runs(block.text) });
    default:
      return new Paragraph({ spacing: line, children: runs(block.text) });
  }
}

export async function toDocx(sheet: Sheet, style: PrintStyle): Promise<Blob> {
  const blocks = sheet.blocks.filter((block) => block.text.trim());
  const name = blocks.find((block) => block.role === "name")?.text;
  const children: Paragraph[] = [];
  blocks.forEach((block, index) => {
    // Dates were already written at the end of the line above.
    if (block.role === "dates" && blocks[index - 1]?.role === "entry") return;
    const next = blocks[index + 1];
    children.push(paragraph(block, block.role === "entry" && next?.role === "dates" ? next : null, style));
  });
  const document = new Document({
    title: name ? `${name}, résumé` : "Résumé",
    creator: name ?? "",
    styles: { default: { document: { run: { font: style.wordFont, size: halfPoints(style.size), color: "26282D" } }, title: { run: { font: style.wordFont, color: "26282D" } }, heading1: { run: { font: style.wordFont, color: "26282D" } } } },
    numbering: { config: [{ reference: "dots", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: twips(14), hanging: twips(12) } } } }] }] },
    sections: [
      {
        properties: { page: { size: { width: twips(PAGE.width), height: twips(PAGE.height) }, margin: { left: twips(PAGE.side), right: twips(PAGE.side), top: twips(PAGE.top), bottom: twips(PAGE.bottom) } } },
        children,
      },
    ],
  });
  return Packer.toBlob(document);
}
