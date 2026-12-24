import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFPage } from "pdf-lib";
import { handText } from "../marks/hand-text";
import { placeNotes } from "../marks/layout";
import { seeded } from "../marks/random";
import { drawShape, type TextRun } from "../marks/shapes";
import { outline } from "../marks/stroke";
import type { Anchor, Mark } from "../review/types";
import { sheetText } from "../sheet/edit";
import type { Sheet } from "../sheet/types";
import { checkLetters, cleanForPrint, describe, drawText, embed, embedFaces, GRAPHITE, measurable, plainSigns, RED, type LoadedFont, type LoadFont } from "./pdf";
import { PAGE, type FaceName, type PrintStyle } from "./styles";
import { typeset, wrap, type SetLine, type SetPage } from "./typeset";

/** The page with all marks on it, to send to a friend, a teacher or a mentor. The marks come from the same code as on the screen. */

const COLUMN = { x: 44, width: 326, spacing: 1.78 };
const RULE = COLUMN.x + COLUMN.width + 20;
const NOTES = { x: RULE + 12, width: PAGE.width - RULE - 12 - 26, size: 16, leading: 14 };
const HAND = "redpen-hand.ttf";
/** The marks are designed for text with an x-height of 7.6 units. Everything is drawn at that size and then scaled. */
const DESIGN = 7.6;

type Fonts = Record<FaceName, LoadedFont>;

/** Where the marked words stand on one page. */
function runsOn(page: SetPage, { block, from, to }: Anchor, fonts: Fonts): { runs: TextRun[]; scale: number } {
  const lines = page.lines.filter((line) => line.block === block && (to > from ? line.from < to && line.to > from : line.from <= from && line.to >= from));
  const picked = to > from ? lines : lines.slice(-1);
  const scale = picked.length ? (fonts[picked[0].face].metrics.xHeight * picked[0].size) / DESIGN : 1;
  const runs = picked.map((line) => {
    const { font, metrics } = fonts[line.face];
    const at = (index: number) => line.x + font.widthOfTextAtSize(line.text.slice(0, Math.max(0, index - line.from)), line.size);
    const size = line.size / scale;
    return { left: at(from) / scale, right: at(Math.min(to, line.to)) / scale, baseline: line.y / scale, xHeight: metrics.xHeight * size, capHeight: metrics.capHeight * size, descent: metrics.descent * size };
  });
  return { runs, scale };
}

interface MarginNote {
  wanted: number;
  height: number;
  lines: string[];
}

function drawMark(page: PDFPage, set: SetPage, mark: Mark, fonts: Fonts, hand: LoadedFont): MarginNote | null {
  const random = seeded(mark.id);
  const places = mark.anchors.map((anchor) => ({ ...runsOn(set, anchor, fonts), isPoint: anchor.from === anchor.to, insert: anchor.insert })).filter(({ runs }) => runs.length);
  if (!places.length) return null;
  const isCut = mark.shape === "strike" && !mark.anchors.some(({ insert }) => insert);
  const groups = mark.shape === "bracket" ? [{ ...places[0], runs: places.flatMap(({ runs }) => runs) }] : places;
  groups.forEach(({ runs, scale, isPoint }, index) => {
    for (const stroke of drawShape(isPoint && mark.shape === "strike" ? "caret" : mark.shape, runs, random, isCut && index === groups.length - 1)) {
      page.drawSvgPath(outline(stroke), { x: 0, y: PAGE.height, scale, color: RED, borderWidth: 0 });
    }
  });
  let end = 0;
  for (const { insert, runs, scale, isPoint } of places) {
    if (!insert) continue;
    const words = handText(insert);
    const width = hand.font.widthOfTextAtSize(words, 15);
    const x = Math.max(end, Math.min(runs[0].left * scale - (isPoint ? width * 0.3 : 0), RULE - 6 - width));
    page.drawText(words, { x, y: PAGE.height - (runs[0].baseline - DESIGN * 2.1) * scale, size: 15, font: hand.font, color: RED });
    end = x + width + 5;
  }
  const y = places[0].runs[0].baseline * places[0].scale;
  const text = handText(mark.note);
  const lines = wrap(text, NOTES.width, (part) => hand.font.widthOfTextAtSize(part, NOTES.size)).map(({ from, to }) => text.slice(from, to));
  return { wanted: y - 10, height: lines.length * NOTES.leading, lines };
}

/** The last pages: every note in full sentences. */
function drawList(pdf: PDFDocument, marks: Mark[], fonts: Fonts, style: PrintStyle) {
  const width = PAGE.width - PAGE.side * 2;
  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.top + 14;
  page.drawText("The notes in full", { x: PAGE.side, y: PAGE.height - y, size: 20, font: fonts.display.font, color: GRAPHITE });
  y += 22;
  const write = (original: string, face: FaceName, color = GRAPHITE, indent = 0) => {
    const text = [...plainSigns(original)].filter((letter) => fonts[face].has(letter)).join("");
    for (const { from, to } of wrap(text, width - indent, (part) => fonts[face].font.widthOfTextAtSize(part, style.size))) {
      if (y + style.leading > PAGE.height - PAGE.bottom) {
        page = pdf.addPage([PAGE.width, PAGE.height]);
        y = PAGE.top;
      }
      y += style.leading;
      page.drawText(text.slice(from, to), { x: PAGE.side + indent, y: PAGE.height - y, size: style.size, font: fonts[face].font, color });
    }
  };
  for (const mark of marks) {
    const better = mark.choices.find((choice) => choice.result)?.result;
    // A note stays in one piece.
    const letters = mark.quote.length + mark.why.length + (mark.question?.length ?? 0) + (better?.length ?? 0);
    if (y + style.leading * (3 + letters / 80) > PAGE.height - PAGE.bottom) {
      page = pdf.addPage([PAGE.width, PAGE.height]);
      y = PAGE.top;
    }
    write(mark.title, "bold");
    if (mark.quote) write(`“${mark.quote}”`, "regular", RED);
    write([mark.why, mark.question].filter(Boolean).join(" "), "regular");
    if (better) write(`Better: ${better}`, "regular", GRAPHITE, 12);
    y += 9;
  }
}

export async function toMarkedPdf(original: Sheet, marks: Mark[], style: PrintStyle, load: LoadFont): Promise<Uint8Array> {
  const sheet = cleanForPrint(original);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [fonts, hand] = await Promise.all([embedFaces(pdf, load, style), embed(pdf, load, HAND)]);
  checkLetters(sheetText(sheet), fonts.regular);

  for (const set of typeset(sheet, style, measurable(fonts), COLUMN)) {
    const page = pdf.addPage([PAGE.width, PAGE.height]);
    page.drawLine({ start: { x: RULE, y: 0 }, end: { x: RULE, y: PAGE.height }, thickness: 0.8, color: RED, opacity: 0.6 });
    drawText(page, set.lines as SetLine[], set.bullets, fonts, style.size);
    for (const rule of set.rules) page.drawLine({ start: { x: rule.x, y: PAGE.height - rule.y }, end: { x: rule.x + rule.width, y: PAGE.height - rule.y }, thickness: 0.7, color: GRAPHITE });
    const notes = marks.flatMap((mark) => drawMark(page, set, mark, fonts, hand) ?? []).sort((a, b) => a.wanted - b.wanted);
    placeNotes(notes, -1, 5).forEach((top, index) => {
      notes[index].lines.forEach((line, row) => {
        page.drawText(line, { x: NOTES.x, y: PAGE.height - (top + 12 + row * NOTES.leading), size: NOTES.size, font: hand.font, color: RED });
      });
    });
  }
  const said = marks.filter((mark) => mark.tone !== "good");
  if (said.length) drawList(pdf, said, fonts, style);
  describe(pdf, sheet, "marked-up résumé");
  return pdf.save();
}
