import { anchor, mark } from "../tools";
import type { Findings, Rule } from "../types";

/** Our suggestions leave [blanks] for facts only the visitor knows. One that is still open must never be sent by accident. */

export const BLANK = /\[[^\][]{1,48}\]/g;

export const blanks: Rule = ({ sheet }): Findings => ({
  checks: [],
  marks: sheet.blocks.flatMap((block) =>
    [...block.text.matchAll(BLANK)].map((match) =>
      mark({
        rule: "blank", score: "writing", shape: "circle", anchors: [anchor(block, match.index, match.index + match[0].length)], key: `${match.index}${match[0]}`, quote: match[0],
        note: "Fill this in", title: "This blank is still open", why: "Only you know the true answer. An honest estimate is better than an exact number you cannot explain.",
        question: `What should stand here instead of ${match[0]}?`, choices: [], weight: 100, tone: "ask",
      }),
    ),
  ),
});
