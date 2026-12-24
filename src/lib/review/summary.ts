import { findSkills, isTool } from "../resume/skills";
import type { Context } from "./types";

/** Writes two plain sentences from facts that are already on the page. Anything we do not know stays a [blank]. */

const SUBJECTS: [RegExp, string][] = [
  [/computer science|\bcse\b/i, "computer science"],
  [/information technology/i, "information technology"],
  [/data science/i, "data science"],
  [/artificial intelligence/i, "AI"],
  [/electronics and communication|\bece\b/i, "electronics"],
  [/electrical|\beee\b/i, "electrical engineering"],
  [/mechanical/i, "mechanical engineering"],
  [/civil/i, "civil engineering"],
  [/computer applications|\bbca\b|\bmca\b/i, "computer applications"],
  [/commerce|\bb\.?com\b|\bm\.?com\b/i, "commerce"],
  [/business administration|\bbba\b|\bmba\b/i, "business"],
  [/nursing|\bgnm\b/i, "nursing"],
  [/pharm/i, "pharmacy"],
  [/biotechnology/i, "biotechnology"],
  [/design/i, "design"],
];

const joinWords = (words: string[]) => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** Words that turn a title into a plain description: "Online Food Ordering System" is not a brand name. */
const THING = /\b(?:systems?|apps?|applications?|websites?|tools?|platforms?|portals?|bots?|chatbots?|dashboards?|games?|models?|trackers?|detectors?|predictors?|calculators?|clones?|stores?|robots?|cars?|machines?|circuits?|recognition|detection|prediction|analysis|classification|recommendation|management)\b/i;

/** Things a person can build. A study or an analysis is not built. */
const BUILT = /\b(?:systems?|apps?|applications?|websites?|tools?|platforms?|portals?|bots?|chatbots?|dashboards?|games?|trackers?|detectors?|predictors?|calculators?|clones?|stores?|robots?|cars?|machines?|circuits?)\b/i;

/** "Attendance Management System using Face Recognition" -> "an attendance management system" */
function describeProject(title: string): string | null {
  const name = title.split(/\s+(?:using|with|for|based on|by|in|through)\s+|\s*[-–:(|,[]\s*/i)[0].trim();
  if (!name || name.length > 60 || name.split(/\s+/).length > 6) return null;
  const plain = name
    .split(/\s+/)
    .map((word) => (/^[A-Z][a-z]+$/.test(word) && !findSkills(word).length ? word.toLowerCase() : word))
    .join(" ");
  if (/^(?:an?|the)\s/i.test(plain) || /(?:recognition|detection|prediction|analysis|classification|recommendation|management|s)$/i.test(plain)) return plain;
  return `${/^[aeiou]/i.test(plain) ? "an" : "a"} ${plain}`;
}

/** Degrees people say by their short name: "MBA student". */
const SHORT_DEGREE = /\b(?:MBA|PGDM|BBA|MCA|BCA|B\.?Com|M\.?Com|LLB|CA)\b/;

function studentSummary({ outline, now, profile }: Context, tools: string[]): string {
  const degree = outline.degrees[0];
  const source = [degree?.head, ...(degree?.details ?? [])].map((block) => block?.text ?? "").join(" ");
  const subject = source.match(SHORT_DEGREE)?.[0] ?? SUBJECTS.find(([pattern]) => pattern.test(source))?.[1] ?? "[Your subject]";
  const end = degree?.span?.end;
  const monthsLeft = end ? end.year * 12 + (end.month || 6) - (now.getFullYear() * 12 + now.getMonth() + 1) : -1;
  const who = monthsLeft > 12 ? "student" : monthsLeft >= 0 ? "student in the final year" : "graduate";
  const first = `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${who}.`;

  const built = outline.projects.flatMap((project) => (project.head && (profile.field === "software" || profile.field === "data" ? THING : BUILT).test(project.head.text) ? [describeProject(project.head.text)] : [])).filter((name) => name !== null).slice(0, 2);
  const internship = outline.jobs.find((job) => job.internship)?.head?.text.match(/^([^,|–—]+?)\s*(?:,|\||–|—|\bat\b)\s*([^,|–—]+)/);
  const list = joinWords(tools);
  const second = built.length ? `Built ${joinWords(built)}${list ? ` with ${list}` : ""}.` : internship ? `${internship[1]} at ${internship[2].trim()}${list ? `, using ${list}` : ""}.` : `[What you made or did]${list ? ` with ${list}` : ""}.`;
  return `${first} ${second} Looking for a [role] job from [month].`;
}

export function draftSummary(context: Context): string | null {
  const { outline, profile, lines } = context;
  const text = lines.map((line) => line.block.text).join("\n");
  const tools = findSkills(text)
    .filter((hit) => isTool(hit) && /[A-Z]/.test(hit.written[0]))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((hit) => hit.written[0]);
  if (profile.level === "student") return studentSummary(context, tools);

  const title = outline.title?.text ?? outline.jobs[0]?.head?.text.split(/\s*[,|–—]\s*/)[0];
  if (!title) return null;
  const years = Math.floor(outline.monthsWorked / 12);
  const time = years >= 1 ? `${years} ${years === 1 ? "year" : "years"}` : `${outline.monthsWorked} months`;
  return `${title} with ${time} of experience${tools.length ? ` in ${joinWords(tools)}` : ""}. [Your best result, with a number].`;
}
