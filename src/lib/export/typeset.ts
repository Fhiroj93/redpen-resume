import type { Block, Sheet } from "../sheet/types";
import { PAGE, type FaceName, type PrintStyle } from "./styles";

/** Breaks the résumé into lines and pages. It knows nothing about PDF: it only needs to know how wide words are. */

export interface Face {
  width(text: string, size: number): number;
}
export type Faces = Record<FaceName, Face>;

export interface SetLine {
  block: string;
  /** Which letters of the block stand on this line. */
  from: number;
  to: number;
  text: string;
  x: number;
  /** Distance of the baseline from the top of the page. */
  y: number;
  size: number;
  face: FaceName;
}

export interface SetPage {
  lines: SetLine[];
  /** Thin lines under or over section headings. */
  rules: { x: number; y: number; width: number }[];
  /** Bullet dots, drawn as text so that machines see a list. */
  bullets: { x: number; y: number }[];
}

export interface Column {
  x: number;
  width: number;
  /** 1 is the normal distance between lines. The marked-up copy is double spaced. */
  spacing: number;
}

interface Row {
  from: number;
  to: number;
}

const INDENT = 12;

/** Splits text into rows that fit. A word longer than the row, such as a web address, is broken where it must be. */
export function wrap(text: string, width: number, measure: (text: string) => number): Row[] {
  const rows: Row[] = [];
  let from = 0;
  let end = 0;
  const push = (to: number) => {
    rows.push({ from, to });
    from = to;
    while (text[from] === " ") from++;
    end = from;
  };
  for (const { index, 0: word } of text.matchAll(/\S+/g)) {
    const to = index + word.length;
    if (measure(text.slice(from, to)) <= width) {
      end = to;
      continue;
    }
    if (end > from) push(end);
    while (measure(text.slice(from, to)) > width) {
      let cut = to - 1;
      while (cut > from + 1 && measure(text.slice(from, cut)) > width) cut--;
      push(cut);
    }
    end = to;
  }
  if (end > from || !rows.length) rows.push({ from, to: end });
  return rows;
}

interface Setting {
  /** The name is never double spaced: nobody writes between its lines. */
  spacing?: number;
  face: FaceName;
  size: number;
  leading: number;
  before: number;
  after: number;
  indent: number;
  centred: boolean;
}

function settingOf(block: Block, style: PrintStyle, isFirst: boolean): Setting {
  const plain: Setting = { face: "regular", size: style.size, leading: style.leading, before: 0, after: 0, indent: 0, centred: false };
  switch (block.role) {
    case "name":
      return { ...plain, spacing: 1, face: "display", size: style.name_.size, leading: style.name_.leading, centred: style.centred };
    case "title":
      return { ...plain, size: style.size + 1, after: 2, centred: style.centred };
    case "contact":
      return { ...plain, centred: style.centred };
    case "heading":
      return { ...plain, face: "bold", size: style.heading.size, leading: style.heading.size * 1.35, before: isFirst ? 0 : style.heading.before, after: style.heading.after };
    case "entry":
      return { ...plain, face: "bold", before: 4 };
    case "bullet":
      return { ...plain, indent: INDENT, after: 1 };
    default:
      return plain;
  }
}

const emptyPage = (): SetPage => ({ lines: [], rules: [], bullets: [] });

export function typeset(sheet: Sheet, style: PrintStyle, faces: Faces, column: Column = { x: PAGE.side, width: PAGE.width - PAGE.side * 2, spacing: 1 }): SetPage[] {
  const pages: SetPage[] = [emptyPage()];
  const limit = PAGE.height - PAGE.bottom;
  let y = PAGE.top;
  const page = () => pages[pages.length - 1];
  const turnPage = () => {
    pages.push(emptyPage());
    y = PAGE.top;
  };
  const blocks = sheet.blocks.filter((block) => block.text.trim());

  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    const isUpper = block.role === "heading" && style.heading.upper;
    const text = isUpper ? block.text.toUpperCase() : block.text;
    const setting = settingOf(block, style, index === 0);
    const face = faces[setting.face];
    const measure = (part: string) => face.width(part, setting.size);
    const leading = setting.leading * (setting.spacing ?? column.spacing);

    // Dates share the line with the job they belong to.
    const next = blocks[index + 1];
    const dates = block.role === "entry" && next?.role === "dates" ? next : null;
    const datesWidth = dates ? faces.regular.width(dates.text, style.size) + 14 : 0;
    const besides = dates && datesWidth < column.width * 0.45;

    const left = column.x + setting.indent;
    const rows = wrap(text, column.width - setting.indent - (besides ? datesWidth : 0), measure);

    // A heading or a job title must not stand alone at the end of a page.
    const together = block.role === "heading" ? leading + setting.after + style.leading * column.spacing * 1.2 : block.role === "entry" ? leading * 2.2 : leading;
    if (y > PAGE.top) y += setting.before;
    if (y + Math.max(together, Math.min(rows.length, 2) * leading) > limit) turnPage();
    if (block.role === "heading" && style.heading.rule === "above") {
      page().rules.push({ x: column.x, y, width: column.width });
      y += 4.5;
    }

    rows.forEach((row, line) => {
      if (y + leading > limit) turnPage();
      // The baseline sits a little above the bottom of its row. With double spacing the extra room goes above the words.
      const baseline = y + leading - setting.leading * 0.3;
      const part = text.slice(row.from, row.to);
      const x = setting.centred ? column.x + (column.width - measure(part)) / 2 : left;
      if (block.role === "bullet" && line === 0) page().bullets.push({ x: column.x + 1, y: baseline });
      page().lines.push({ block: block.id, from: row.from, to: row.to, text: part, x, y: baseline, size: setting.size, face: setting.face });
      if (line === 0 && dates && besides) {
        page().lines.push({ block: dates.id, from: 0, to: dates.text.length, text: dates.text, x: column.x + column.width - datesWidth + 14, y: baseline, size: style.size, face: "regular" });
        index++;
      }
      y += leading;
    });

    if (block.role === "heading" && style.heading.rule === "below") page().rules.push({ x: column.x, y: y + 1.5, width: column.width });
    y += setting.after;
  }
  return pages;
}
