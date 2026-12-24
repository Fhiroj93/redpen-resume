import { readFileSync, readdirSync } from "node:fs";
import { readPlainText, type ReadDocument } from "@/lib/documents/read-document";
import { review, type Review } from "@/lib/review";
import { sourceOf } from "@/lib/review/context";
import { buildSheet } from "@/lib/sheet/build";
import type { Sheet } from "@/lib/sheet/types";

export const NOW = new Date(2026, 0, 15);
const FOLDER = "tests/fixtures";

export const fixture = (name: string) => readPlainText(readFileSync(`${FOLDER}/${name}.txt`, "utf8"), `${name}.txt`);
export const fixtureNames = readdirSync(FOLDER).filter((name) => name.endsWith(".txt") && name !== "replacements.txt").map((name) => name.slice(0, -4));
export const singleLines = readFileSync(`${FOLDER}/lines/lines.txt`, "utf8").trim().split(/\r?\n/);

/** A small page with one old job, so that every line is in the past tense. */
export const pageOf = (...lines: string[]): ReadDocument =>
  readPlainText(`Asha Rao\nHyderabad | asha.rao@example.com | +91 98480 12345\n\nExperience\nOperations Associate, Example Traders\nJan 2019 - Mar 2022\n${lines.map((line) => `- ${line}`).join("\n")}\n\nEducation\nB.Com, Osmania University, 2018\n`, "lines.txt");

export function reviewOf(document: ReadDocument, options: { advert?: string } = {}): { sheet: Sheet; result: Review } {
  const sheet = buildSheet(document);
  return { sheet, result: review(sheet, sourceOf(document), { now: NOW, ...options }) };
}
