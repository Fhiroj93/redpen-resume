import type { SectionKind } from "../resume/headings";

/**
 * The résumé on the desk is a flat list of blocks. Each block is one line of text with a role.
 * A flat list keeps editing simple: split, merge, move and change role are all one small step,
 * and no text can get lost inside a structure we guessed wrong.
 */
export type BlockRole =
  | "name"
  /** Job title or one-line description under the name. */
  | "title"
  | "contact"
  | "heading"
  /** First line of a job, a degree or a project. */
  | "entry"
  /** Dates that belong to the entry above. Shown at the right edge of its line. */
  | "dates"
  /** Company, college, place: any other short line of an entry. */
  | "detail"
  | "bullet"
  | "text";

export interface Block {
  id: string;
  role: BlockRole;
  text: string;
  /** Which kind of section a heading opens. */
  kind?: SectionKind;
}

export interface Sheet {
  blocks: Block[];
}

export const ROLE_NAMES: Record<BlockRole, string> = {
  name: "Name",
  title: "Line under the name",
  contact: "Contact details",
  heading: "Section heading",
  entry: "Job, degree or project",
  dates: "Dates",
  detail: "Company, college or place",
  bullet: "Bullet point",
  text: "Plain text",
};

export const KIND_NAMES: Record<SectionKind, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
  publications: "Publications",
  volunteering: "Volunteering and activities",
  languages: "Languages",
  interests: "Interests",
  references: "References",
  contact: "Contact",
  other: "Something else",
};
