import { findSkills, isTool } from "../resume/skills";

/**
 * The model is told never to add facts, but telling is not enough. This looks for the inventions that do the most harm on a résumé:
 * numbers, effects, tools and names that the visitor never wrote.
 */

/** A number with what belongs to it: 1,200 or 30% or 10k or 5x. */
const NUMBER = /(?<![\p{L}\d[])\d[\d.,]*(?:k|m|x|\+)?(?![\p{L}\d])/giu;
/** A word with a capital letter that does not start a sentence. */
const NAME = /(?<=[^\s.:!?]\s)\p{Lu}[\p{L}\d+#]*/gu;

/** Models love to end a line with an effect that nobody mentioned: "to ensure quality", "improving efficiency". */
const EFFECT = /\b(ensur|improv|enhanc|optimi[sz]|streamlin|increas|reduc|boost|maximi[sz]|minimi[sz]|guarante|accelerat)\w*([^.;]*)/gi;

const plain = (number: string) => number.toLowerCase().replace(/,/g, "").replace(/\.$/, "");

/**
 * Returns the text with a [number] in the place of every number that is not in the old line,
 * or null when the text names something that is nowhere on the page.
 */
export function withoutInventions(text: string, line: string, page: string): string | null {
  const numbers = new Set([...line.matchAll(NUMBER)].map(([number]) => plain(number)));
  const safe = text.replace(NUMBER, (number) => (numbers.has(plain(number)) ? number : "[number]"));

  // With a blank behind it, the effect is a question to the visitor, and that is fine.
  const old = line.toLowerCase();
  if ([...safe.matchAll(EFFECT)].some(([, stem, rest]) => !old.includes(stem.toLowerCase().slice(0, 6)) && !rest.includes("["))) return null;

  const skills = new Set(findSkills(page).map((skill) => skill.name));
  if (findSkills(safe).some((skill) => isTool(skill) && !skills.has(skill.name))) return null;

  const words = new Set(page.toLowerCase().match(/[\p{L}\d+#]+/gu));
  const names = safe.replace(/\[[^\]]*\]/g, "").match(NAME) ?? [];
  return names.every((name) => words.has(name.toLowerCase())) ? safe : null;
}
