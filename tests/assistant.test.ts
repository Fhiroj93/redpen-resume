import { describe, expect, it } from "vitest";
import { withoutInventions } from "@/lib/assistant/guard";
import { changeMark, versionsMark } from "@/lib/assistant/marks";
import { applyEdits } from "@/lib/sheet/edit";
import type { Block } from "@/lib/sheet/types";

const line = "Helped with the billing module and wrote 40 test cases in Selenium";
const page = `Kaveri Software, Pune\n${line}\nSkills: Java, Selenium, MySQL`;

describe("inventions of the model", () => {
  it("turns numbers that are not in the line into blanks", () => {
    expect(withoutInventions("Wrote 40 test cases in Selenium and found 25% more bugs", line, page)).toBe("Wrote 40 test cases in Selenium and found [number]% more bugs");
    expect(withoutInventions("Tested the billing module for 10k users", line, page)).toBe("Tested the billing module for [number] users");
  });

  it("throws away effects that nobody mentioned, but keeps them as a question", () => {
    expect(withoutInventions("Tested the billing module to ensure quality", line, page)).toBeNull();
    expect(withoutInventions("Tested the billing module, reducing errors by [number]", line, page)).toBe("Tested the billing module, reducing errors by [number]");
    expect(withoutInventions("Improved the billing module", "Improvement of the billing module", page)).toBe("Improved the billing module");
  });

  it("throws away lines with tools or names that are nowhere on the page", () => {
    expect(withoutInventions("Tested the billing module with Cypress", line, page)).toBeNull();
    expect(withoutInventions("Tested the billing module for Infosys", line, page)).toBeNull();
    expect(withoutInventions("Tested the billing module of Kaveri with [name of the tool]", line, page)).toBe("Tested the billing module of Kaveri with [name of the tool]");
  });
});

describe("suggestions of the AI as marks", () => {
  const block: Block = { id: "b1", role: "bullet", text: line };
  const use = (mark: ReturnType<typeof changeMark>, choice = 0) => applyEdits({ blocks: [block] }, mark.choices[choice].edits).blocks[0].text;

  it("draws a small change on the line and gives exactly that line", () => {
    const text = "Tested the billing module and wrote 40 test cases in Selenium";
    const mark = changeMark(block, { block: "b1", text, note: "Name the work", reason: "“Helped” hides what you did." }, "Google Gemini");
    expect(mark.shape).toBe("strike");
    expect(mark.anchors).toEqual([{ block: "b1", from: 0, to: 11, insert: "Tested" }]);
    expect(use(mark)).toBe(text);
  });

  it("only underlines when the change is too big to draw", () => {
    const text = "Wrote 40 Selenium test cases that caught [number] billing errors before release";
    const mark = changeMark(block, { block: "b1", text, note: "", reason: "Lead with the count." }, "Google Gemini");
    expect(mark.shape).toBe("underline");
    expect(use(mark)).toBe(text);
  });

  it("offers every version as a choice", () => {
    const mark = versionsMark(block, [{ idea: "Shorter", text: "Tested the billing module" }, { idea: "Other verb", text: "Checked the billing module" }], "OpenAI");
    expect(mark.choices.map((_, index) => use(mark, index))).toEqual(["Tested the billing module", "Checked the billing module"]);
    expect(mark.onlyFor).toEqual({ block: "b1", text: line });
  });
});
