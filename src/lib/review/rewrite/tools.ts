import { findSkills, isTool } from "../../resume/skills";
import { INSIDE, TOOL_EXCEPTIONS, TOOL_VERBS, USES } from "../data/collocations";
import { readsWell } from "../grammar";
import { verbOf, type Tense } from "../verbs";
import { afterObject } from "./people";
import { finish, fromInfinitive } from "./start";

/** Lines that name a tool where the work should be: "Used React for front end", "Worked with Figma". */

const inside = (tool: string) => INSIDE.test(tool.trim()) || tool.split(/\s*,\s*|\s+and\s+/).every((part) => INSIDE.test(part.trim()));
const withTool = (tool: string) => `${inside(tool) ? "in" : "with"} ${tool.trim()}`;

/** "Build the front end" -> "Built the front end" */
function say(made: string, tense: Tense): string {
  const [first, ...rest] = made.split(" ");
  const verb = tense === "past" ? verbOf(first, "base")?.past : undefined;
  return [verb ? verb.charAt(0).toUpperCase() + verb.slice(1) : first, ...rest].join(" ");
}

/** "React for front end and Node for back end" -> "Built the front end in React and the back end in Node" */
function fromUses(text: string, tense: Tense): string | null {
  const pairs = text.replace(/[.;]\s*$/, "").split(/\s*,\s*(?:and\s+)?(?=[^,]+?\s+for\s)|\s+and\s+(?=[^,]+?\s+for\s)/i);
  const said = pairs.map((pair) => {
    const match = pair.match(/^(.+?)\s+(?:for|as|in)\s+(.+)$/i);
    const use = match && findSkills(match[1]).length ? USES.find(({ what }) => what.test(match[2].trim())) : undefined;
    return match && use ? `${say(use.made, tense)} ${withTool(match[1])}` : null;
  });
  if (!said.every((part) => part !== null)) return null;
  const [first, ...others] = said;
  // "Built the front end in React and built the back end in Node" says "built" once too often.
  const verb = first.match(/^\S+/)?.[0] ?? "";
  const list = [first, ...others.map((part) => (part.startsWith(`${verb} `) ? part.slice(verb.length + 1) : part.charAt(0).toLowerCase() + part.slice(1)))];
  return list.length < 2 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** The line after "Used" or "Using", with the work in front and the tools behind it. */
export function toolsLast(text: string, tense: Tense): string | null {
  const goal = text.match(/^(.{1,60}?)\s+(?:to|in order to)\s+(.+)$/i);
  if (goal && findSkills(goal[1]).length) {
    const start = fromInfinitive(goal[2], tense);
    const line = start && afterObject(finish(start), withTool(goal[1]));
    return line && readsWell(line) ? line : null;
  }
  const line = fromUses(text, tense);
  return line && readsWell(line) ? line : null;
}

/** "React and Redux" -> "Built [what] with React and Redux". Null when the line is about more than tools. */
export function whatWithTools(text: string, tense: Tense): string | null {
  const list = text.replace(/[.;]\s*$/, "").trim();
  const parts = list.split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*|\s*\/\s*/i).filter(Boolean);
  const hits = parts.map((part) => findSkills(part).find((hit) => isTool(hit) && hit.written.some((word) => word.toLowerCase() === part.toLowerCase())));
  if (!parts.length || !hits.every((hit) => hit !== undefined) || /\b(?:design|development|programming|testing|analysis|learning|engineering|management|marketing)\b/i.test(list)) return null;
  const say = hits.map((hit) => TOOL_EXCEPTIONS[hit.name] ?? TOOL_VERBS[hit.group]);
  if (!say.every((item) => item !== undefined)) return null;
  const [[verb, link]] = say;
  const base = tense === "present" ? verbOf(verb, "past")?.base : undefined;
  return `${base ? base.charAt(0).toUpperCase() + base.slice(1) : verb} [what] ${link} ${list}`;
}
