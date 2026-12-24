import { readsWell } from "../grammar";
import { joinVerbs } from "./joined";
import { readVerb, type Tense } from "../verbs";

/** "Monthly reports were prepared for the board" -> "Prepared monthly reports for the board" */
export function toActive(tense: Tense, subject: string, participles: string, rest: string): string | null {
  const verbs = participles.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map((word) => readVerb(word).find((item) => item.form === "participle")?.verb);
  if (!verbs.every((verb) => verb !== undefined)) return null;
  // A long subject has a verb of its own somewhere, and the new sentence would be hard to read.
  if (subject.split(/\s+/).length > 8) return null;
  const tail = rest.replace(/\s+by (?:me|us|our team|the team)\b/i, "");
  const line = `${joinVerbs(verbs, tense)} ${subject.replace(/^A(n?) /, "a$1 ")}${tail}`.replace(/\s+/g, " ").replace(/\s+([.,;])/g, "$1").trim();
  return readsWell(line) ? line : null;
}
