import { describe, expect, it } from "vitest";
import { sampleFrom } from "@/lib/samples/student";
import { readStudent } from "./fixtures/files";

/**
 * The sample on the site is a real PDF that was read once, so visitors do not wait for the PDF reader.
 * Change the sample in fixtures/files.ts, then run `pnpm vitest run tests/samples.test.ts -u` to write the file again.
 */
describe("the sample on the site", () => {
  it("is what our reader makes of the PDF", async () => {
    const document = await readStudent();
    const lines = document.lines.map(({ text, page, x, y, right, size, bold, column }) => [text, page, Math.round(x), Math.round(y), Math.round(right), size, bold ? 1 : 0, column]);
    await expect(`${JSON.stringify(lines, null, 0).replaceAll("],[", "],\n[")}\n`).toMatchFileSnapshot("../src/lib/samples/student.json");
    const sample = sampleFrom(lines as never);
    expect(sample.text).toBe(document.text);
    expect(sample.signals).toEqual(document.signals);
  });
});
