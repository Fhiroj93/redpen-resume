import { readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import mammoth from "mammoth";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { readDocx, readPdf, readPlainText, type ReadDocument } from "@/lib/documents/read-document";
import { toDocx } from "@/lib/export/docx";
import { toMarkdown } from "@/lib/export/markdown";
import { MissingLettersError, toPdf } from "@/lib/export/pdf";
import { STYLE_IDS, STYLES } from "@/lib/export/styles";
import { buildSheet } from "@/lib/sheet/build";
import type { Sheet } from "@/lib/sheet/types";

/** What we hand out must be readable for the same parser that reads other people's files. */

const load = (file: string) => readFile(`public/fonts/${file}`);
const names = readdirSync("tests/fixtures").filter((name) => name.endsWith(".txt") && name !== "replacements.txt");
const sheetOf = (name: string) => buildSheet(readPlainText(readFileSync(`tests/fixtures/${name}`, "utf8")));
/** A long line of contact details may take two rows on paper. That is still the same line. */
const words = (sheet: Sheet) =>
  sheet.blocks
    .map(({ role, text }) => `${role}: ${text.replace(/\s+/g, " ").trim()}`)
    .join("\n")
    .replace(/ ?\|?\ncontact: /g, " | ")
    .split("\n");
const backFromPdf = async (bytes: Uint8Array): Promise<ReadDocument> => readPdf(pdfjs as never, bytes, "resume.pdf");

describe("PDF", () => {
  for (const name of names) {
    it(`reads back ${name} line by line`, async () => {
      const sheet = sheetOf(name);
      for (const id of STYLE_IDS) {
        const document = await backFromPdf(await toPdf(sheet, STYLES[id], load));
        expect(document.signals).toMatchObject({ hasTextLayer: true, multiColumn: false, images: 0, tables: 0, iconGlyphs: 0 });
        const wanted = STYLES[id].heading.upper ? words(sheet).map((line) => (line.startsWith("heading") ? line.replace(/: .*/, (text) => text.toUpperCase()) : line)) : words(sheet);
        expect(words(buildSheet(document)), id).toEqual(wanted);
      }
    }, 30_000);
  }

  it("refuses letters it cannot print, and names them", async () => {
    const sheet: Sheet = { blocks: [{ id: "b1", role: "name", text: "अनिता Rao" }] };
    await expect(toPdf(sheet, STYLES.book, load)).rejects.toThrow(MissingLettersError);
  });
});

describe("Word", () => {
  for (const name of names) {
    it(`reads back ${name} line by line`, async () => {
      const sheet = sheetOf(name);
      const file = await toDocx(sheet, STYLES.news);
      const document = await readDocx(mammoth as never, JSZip as never, new Uint8Array(await file.arrayBuffer()), "resume.docx");
      expect(document.signals).toMatchObject({ multiColumn: false, tables: 0, textBoxes: 0, headerFooterText: "" });
      expect(words(buildSheet(document))).toEqual(words(sheet));
    }, 20_000);
  }
});

describe("Markdown", () => {
  it("keeps the structure", () => {
    const sheet: Sheet = {
      blocks: [
        { id: "b1", role: "name", text: "Asha Rao" },
        { id: "b2", role: "heading", text: "Projects" },
        { id: "b3", role: "entry", text: "Bus tracker" },
        { id: "b4", role: "dates", text: "2025" },
        { id: "b5", role: "bullet", text: "Built it with snake_case names" },
        { id: "b6", role: "bullet", text: "Used by 40 people" },
      ],
    };
    expect(toMarkdown(sheet)).toBe("# Asha Rao\n\n## Projects\n\n### Bus tracker\n\n*2025*\n\n- Built it with snake\\_case names\n- Used by 40 people\n");
  });
});
