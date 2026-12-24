import type { Edit } from "../../sheet/edit";
import type { Block } from "../../sheet/types";
import { findDates, writeSpan, type DateStyle } from "../../sheet/dates";
import { anchor, check, count, mark, wordCount } from "../tools";
import type { Context, Findings, Mark, Rule } from "../types";

/** Small things that should be the same everywhere: full stops, spaces and dates. */

function stopMark({ lines }: Context): { mark: Mark | null; odd: number } {
  const bullets = lines.map((line) => line.block).filter((block) => wordCount(block.text) >= 4 && !/[:!?]$/.test(block.text.trim()));
  const withStop = bullets.filter((block) => /\.$/.test(block.text.trim()));
  const without = bullets.filter((block) => !withStop.includes(block));
  const odd = Math.min(withStop.length, without.length);
  if (bullets.length < 4 || !odd) return { mark: null, odd: 0 };
  const addStops = withStop.length > without.length;
  const few = addStops ? without : withStop;
  const edits: Edit[] = few.map((block) => {
    const end = block.text.trimEnd().length;
    return addStops ? { type: "replace", block: block.id, from: end, to: block.text.length, text: "." } : { type: "replace", block: block.id, from: end - 1, to: block.text.length, text: "" };
  });
  const [first] = few;
  const end = first.text.trimEnd().length;
  return {
    odd,
    mark: mark({
      rule: "full-stops", score: "writing", shape: addStops ? "caret" : "circle", anchors: [anchor(first, addStops ? end : end - 1, end)], key: "stops", quote: addStops ? "no full stop" : ".",
      note: addStops ? "Full stops everywhere" : "Full stops nowhere", title: "Some lines end with a full stop, some do not",
      why: `${addStops ? withStop.length : without.length} lines ${addStops ? "end" : "do not end"} with one, ${few.length} ${addStops ? "do not" : "do"}. Either way is fine. Choose one.`,
      choices: [{ label: `Fix ${few.length === 1 ? "it" : `all ${few.length}`}`, edits }], weight: 24, tone: "fix",
    }),
  };
}

function spaceMark(blocks: Block[]): { mark: Mark | null; total: number } {
  const slips: { block: Block; from: number; to: number; text: string }[] = [];
  for (const block of blocks) {
    if (block.role === "contact") continue;
    for (const match of block.text.matchAll(/(\w)( +)([,;])(?=\s)|([A-Za-z]{2,})(,)([A-Za-z]{2,})|(\S)( {2,})(\S)/g)) {
      if (match[2] !== undefined) slips.push({ block, from: match.index + 1, to: match.index + 1 + match[2].length, text: "" });
      else if (match[5]) slips.push({ block, from: match.index + match[4].length, to: match.index + match[4].length + 1, text: ", " });
      else slips.push({ block, from: match.index + 1, to: match.index + 1 + match[8].length, text: " " });
    }
  }
  if (!slips.length) return { mark: null, total: 0 };
  const [first] = slips;
  return {
    total: slips.length,
    mark: mark({
      rule: "spacing", score: "writing", shape: "caret", anchors: [anchor(first.block, first.from, first.to)], key: "spaces", quote: first.block.text.slice(Math.max(0, first.from - 10), first.to + 10),
      note: "Check the spaces", title: slips.length > 1 ? `${slips.length} places with wrong spacing` : "Wrong spacing",
      why: "One space after a comma, none before it, and never two in a row. Search tools can miss “Java,Python” because it looks like one word.",
      choices: [{ label: slips.length > 1 ? `Fix all ${slips.length}` : "Fix it", edits: slips.map(({ block, from, to, text }) => ({ type: "replace", block: block.id, from, to, text })) }], weight: 26, tone: "fix",
    }),
  };
}

const STYLE_NAMES: Record<DateStyle, string> = { short: "Jan 2024", long: "January 2024", number: "01/2024", year: "2024" };

/** Looks at the dates of jobs. Education often has years only, and that is fine. */
export function dateMark({ outline }: Context): { mark: Mark | null; styles: DateStyle[] } {
  const dated = [...outline.jobs, ...outline.projects].flatMap((entry) => {
    const block = entry.dates;
    const span = block && findDates(block.text)[0];
    return block && span ? [{ block, span }] : [];
  });
  const uses = new Map<DateStyle, number>();
  for (const { span } of dated) for (const style of span.styles) uses.set(style, (uses.get(style) ?? 0) + 1);
  const styles = [...uses.keys()].filter((style) => style !== "year");
  if (styles.length < 2) return { mark: null, styles };
  // With equal numbers, names of months win: 04/2022 can be read in two ways, Apr 2022 cannot.
  const rank = (style: DateStyle) => (uses.get(style) ?? 0) - (style === "number" ? 1.5 : 0);
  const main = styles.sort((a, b) => rank(b) - rank(a))[0];
  const odd = dated.filter(({ span }) => span.styles.some((style) => style !== main && style !== "year"));
  const [first] = odd;
  return {
    styles,
    mark: mark({
      rule: "date-style", score: "machine", shape: "underline", anchors: odd.slice(0, 4).map(({ block }) => anchor(block, 0, block.text.length)), key: "dates", quote: first.block.text,
      note: "One way to write dates", title: "Dates are written in different ways",
      why: `Most of yours look like “${STYLE_NAMES[main]}”. Software works out your years of experience from these, so keep them all the same.`,
      choices: [{ label: odd.length > 1 ? `Change all ${odd.length}` : "Use this", edits: odd.map(({ block, span }) => ({ type: "replace", block: block.id, from: span.from, to: span.to, text: writeSpan(span, main) })), result: writeSpan(first.span, main) }],
      weight: 38, tone: "fix",
    }),
  };
}

export const consistency: Rule = (context): Findings => {
  const stops = stopMark(context);
  // Text taken out of a PDF often has odd spaces that nobody typed.
  const spaces = context.source.kind === "pdf" ? { mark: null, total: 0 } : spaceMark(context.sheet.blocks);
  const problems = stops.odd + spaces.total;
  return {
    checks: [check("writing", "consistent", "Full stops and spaces", 4, 1 - Math.min(1, problems * 0.2), problems ? [stops.odd ? `${count(stops.odd, "line")} with a different ending` : "", spaces.total ? `${count(spaces.total, "place")} with wrong spacing` : ""].filter(Boolean).join(", ") + "." : "The same everywhere.")],
    marks: [stops.mark, spaces.mark].filter((item) => item !== null),
  };
};
