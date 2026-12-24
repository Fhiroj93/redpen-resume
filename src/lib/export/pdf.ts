import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { EMAIL, LINK } from "../sheet/contact";
import { sheetText } from "../sheet/edit";
import type { Sheet } from "../sheet/types";
import { PAGE, type FaceName, type PrintStyle } from "./styles";
import { typeset, type SetLine } from "./typeset";

/** Makes a PDF with real, selectable text in reading order. It is built in the browser, so the résumé is not sent anywhere. */

/** Reads a font file by name. The browser fetches it, the tests read it from disk. */
export type LoadFont = (file: string) => Promise<ArrayBuffer | Uint8Array>;

export const GRAPHITE = rgb(0x26 / 255, 0x28 / 255, 0x2d / 255);
export const RED = rgb(0xd3 / 255, 0x22 / 255, 0x1a / 255);

/** Our fonts cover Latin letters. A name in Hindi or Tamil needs a font we do not have. */
export class MissingLettersError extends Error {
  constructor(readonly letters: string) {
    super(`The PDF fonts do not have these letters: ${letters}`);
  }
}

/** Some signs have a simple twin that every font has. */
export const plainSigns = (text: string) => text.replace(/[\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[\u200b-\u200f\ufeff]/g, "").replace(/[➔➜➤]/g, "→").replace(/\t/g, " ");

export interface Metrics {
  xHeight: number;
  capHeight: number;
  descent: number;
}

export interface LoadedFont {
  font: PDFFont;
  /** As shares of the font size. */
  metrics: Metrics;
  has: (letter: string) => boolean;
}

export async function embed(pdf: PDFDocument, load: LoadFont, file: string): Promise<LoadedFont> {
  const bytes = new Uint8Array(await load(file));
  const raw = fontkit.create(bytes);
  // Joined letters such as "fi" are one sign in a PDF, and some programs read them as nothing.
  const font = await pdf.embedFont(bytes, { subset: true, features: { liga: false, clig: false, dlig: false } });
  const em = raw.unitsPerEm;
  return {
    font,
    metrics: { xHeight: (raw.xHeight || em * 0.46) / em, capHeight: (raw.capHeight || em * 0.66) / em, descent: Math.abs(raw.descent) / em },
    has: (letter) => raw.hasGlyphForCodePoint(letter.codePointAt(0) ?? 0),
  };
}

/** Throws before anything is drawn, so nobody downloads a résumé with holes in it. */
export function checkLetters(text: string, font: LoadedFont) {
  const missing = [...new Set(text.replace(/\s/g, ""))].filter((letter) => !font.has(letter));
  if (missing.length) throw new MissingLettersError(missing.slice(0, 6).join(" "));
}

export async function embedFaces(pdf: PDFDocument, load: LoadFont, style: PrintStyle): Promise<Record<FaceName, LoadedFont>> {
  const files = [...new Set(Object.values(style.files))];
  const loaded = new Map(await Promise.all(files.map(async (file) => [file, await embed(pdf, load, file)] as const)));
  const pick = (name: FaceName) => loaded.get(style.files[name]) as LoadedFont;
  return { regular: pick("regular"), bold: pick("bold"), display: pick("display") };
}

export const measurable = (fonts: Record<FaceName, LoadedFont>) => {
  const face = (name: FaceName) => ({ width: (text: string, size: number) => fonts[name].font.widthOfTextAtSize(text, size) });
  return { regular: face("regular"), bold: face("bold"), display: face("display") };
};

export function cleanForPrint(sheet: Sheet): Sheet {
  return { blocks: sheet.blocks.map((block) => ({ ...block, text: plainSigns(block.text).trimEnd() })) };
}

/** Makes an address clickable without changing how it looks. */
function addLink(page: PDFPage, line: SetLine, font: PDFFont, match: RegExpMatchArray) {
  const address = match[0];
  const url = address.includes("@") ? `mailto:${address}` : /^https?:/i.test(address) ? address : `https://${address}`;
  const x = line.x + font.widthOfTextAtSize(line.text.slice(0, match.index), line.size);
  const y = PAGE.height - line.y;
  const annotation = page.doc.context.register(
    page.doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, y - line.size * 0.25, x + font.widthOfTextAtSize(address, line.size), y + line.size * 0.8],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    }),
  );
  page.node.addAnnot(annotation);
}

export function drawText(page: PDFPage, lines: SetLine[], bullets: { x: number; y: number }[], fonts: Record<FaceName, LoadedFont>, size: number) {
  let next = 0;
  for (const line of lines) {
    // The dot goes into the file right before its line, so the reading order stays right.
    const bullet = bullets[next];
    if (bullet && bullet.y === line.y && line.x > bullet.x) {
      page.drawText("•", { x: bullet.x, y: PAGE.height - bullet.y, size, font: fonts.regular.font, color: GRAPHITE });
      next++;
    }
    const { font } = fonts[line.face];
    page.drawText(line.text, { x: line.x, y: PAGE.height - line.y, size: line.size, font, color: GRAPHITE });
    for (const match of line.text.matchAll(new RegExp(`${EMAIL.source}|${LINK.source}`, "gi"))) addLink(page, line, font, match);
  }
}

export function describe(pdf: PDFDocument, sheet: Sheet, what: string) {
  const name = sheet.blocks.find((block) => block.role === "name")?.text;
  pdf.setTitle(name ? `${name}, ${what}` : what, { showInWindowTitleBar: true });
  if (name) pdf.setAuthor(name);
  pdf.setCreator("Redpen");
  pdf.setProducer("Redpen");
  pdf.catalog.set(PDFName.of("Lang"), PDFString.of("en"));
}

export async function toPdf(original: Sheet, style: PrintStyle, load: LoadFont): Promise<Uint8Array> {
  const sheet = cleanForPrint(original);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fonts = await embedFaces(pdf, load, style);
  checkLetters(sheetText(sheet), fonts.regular);
  for (const { lines, rules, bullets } of typeset(sheet, style, measurable(fonts))) {
    const page = pdf.addPage([PAGE.width, PAGE.height]);
    drawText(page, lines, bullets, fonts, style.size);
    for (const rule of rules) page.drawLine({ start: { x: rule.x, y: PAGE.height - rule.y }, end: { x: rule.x + rule.width, y: PAGE.height - rule.y }, thickness: 0.7, color: GRAPHITE });
  }
  describe(pdf, sheet, "résumé");
  return pdf.save();
}
