import { describe, expect, it } from "vitest";
import { asDrawn } from "@/lib/review/diff";
import { readsWell } from "@/lib/review/grammar";
import { applyEdits } from "@/lib/sheet/edit";
import type { ReadDocument } from "@/lib/documents/read-document";
import { fixture, fixtureNames, pageOf, reviewOf, singleLines } from "./helpers";
import { readDesigner, readOffice, readStudent } from "./fixtures/files";

/**
 * A wrong correction costs more trust than ten missed ones. So every sentence we offer is applied here, on every
 * sample résumé and on hundreds of single lines, and the list of all of them is kept in fixtures/replacements.txt.
 * When a rule changes, that file changes. Read it line by line before you accept it with `vitest -u`.
 */

const REWRITES = ["weak-opening", "verb-form", "tense", "tools-first", "first-person", "passive", "no-number", "repeat"];

interface Offer {
  rule: string;
  before: string;
  after: string;
  /** The line as the pencil leaves it on the page, when words are cut and written. */
  drawn: string | null;
}

function offersFor(document: ReadDocument): Offer[] {
  const { sheet, result } = reviewOf(document);
  return result.marks.flatMap((mark) => {
    const block = sheet.blocks.find((item) => item.id === mark.anchors[0]?.block);
    if (!block || !["bullet", "text"].includes(block.role)) return [];
    return mark.choices.flatMap((choice, index) => {
      const after = applyEdits(sheet, choice.edits).blocks.find((item) => item.id === block.id)?.text;
      if (after === undefined || after === block.text) return [];
      const parts = mark.anchors.filter((item) => item.block === block.id);
      const isPlain = mark.shape === "strike" && index === 0 && !parts.some((item) => item.insert?.includes("?"));
      return [{ rule: mark.rule, before: block.text, after, drawn: isPlain && REWRITES.includes(mark.rule) ? asDrawn(block.text, parts.map(({ from, to, insert = "" }) => ({ from, to, text: insert }))) : null }];
    });
  });
}

describe("every offered replacement", async () => {
  const documents = [...fixtureNames.map(fixture), await readStudent(), await readDesigner(), await readOffice(), ...singleLines.map((line) => pageOf(line))];
  const offers = documents.flatMap(offersFor);
  const rewrites = offers.filter(({ rule }) => REWRITES.includes(rule));

  it("is a whole sentence that starts with its verb", () => {
    expect(rewrites.length).toBeGreaterThan(200);
    expect(rewrites.filter(({ after }) => !readsWell(after)).map(({ before, after }) => `${before} -> ${after}`)).toEqual([]);
  });

  it("is exactly what the pencil writes on the page", () => {
    const plain = (text: string) => text.toLowerCase();
    expect(offers.filter(({ drawn, after }) => drawn !== null && plain(drawn) !== plain(after)).map(({ drawn, after }) => `${drawn} | ${after}`)).toEqual([]);
  });

  it("has been read by a person", async () => {
    const list = [...new Set(offers.filter(({ rule }) => rule !== "spacing" && rule !== "full-stops").map(({ before, after }) => `${before}\n  ${after}`))];
    await expect(`${list.join("\n")}\n`).toMatchFileSnapshot("fixtures/replacements.txt");
  });

  it("asks when no word is safe", () => {
    for (const line of ["Worked on the night shift", "Participated in blood donation camp", "Helped my father run our shop", "Contributed to open source projects", "Responsible for sales"]) {
      const mark = reviewOf(pageOf(line)).result.marks.find((item) => item.rule === "weak-opening");
      expect(mark?.shape, line).toBe("underline");
      expect(mark?.choices, line).toEqual([]);
      expect(mark?.question, line).toMatch(/\?/);
    }
  });
});
