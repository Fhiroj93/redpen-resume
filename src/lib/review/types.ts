import type { DocumentSignals } from "../documents/read-document";
import type { Edit } from "../sheet/edit";
import type { Entry, Outline, SheetSection } from "../sheet/outline";
import type { Block, Sheet } from "../sheet/types";

export type ScoreId = "machine" | "writing" | "skills" | "experience" | "fit";

/** Advice for a student is wrong for someone with ten years of work, so most rules look at this first. */
export type Level = "student" | "early" | "senior";
export type Region = "india" | "international";
export type Field = "software" | "data" | "design" | "finance" | "health" | "sales" | "teaching" | "engineering" | "office" | "other";

export interface Profile {
  level: Level;
  region: Region;
  field: Field;
}

/** How the pencil marks the words. */
export type MarkShape = "strike" | "underline" | "double" | "wave" | "circle" | "caret" | "bracket" | "tick";

export interface Anchor {
  block: string;
  from: number;
  to: number;
  /** Written above these words. A place without words (`from` equals `to`) gets a caret. */
  insert?: string;
}

/** One way to act on a note. `result` is the new line, with [blanks] for facts only the visitor knows. */
export interface Choice {
  label: string;
  edits: Edit[];
  result?: string;
}

export interface Mark {
  id: string;
  rule: string;
  score: ScoreId;
  shape: MarkShape;
  /** The marked words. Empty for notes about the whole page. */
  anchors: Anchor[];
  quote: string;
  /** Written by hand in the margin. A few words. */
  note: string;
  title: string;
  why: string;
  question?: string;
  choices: Choice[];
  /** For notes that offer a whole new line: they are only right while the line still reads like this. */
  onlyFor?: { block: string; text: string };
  /** The choices can be used one after another, so the note stays until all are used or it is closed. */
  stays?: boolean;
  /** 0 to 100. Decides which notes come first. */
  weight: number;
  tone: "fix" | "ask" | "good";
}

export interface Check {
  id: string;
  score: ScoreId;
  title: string;
  /** What was found, in one sentence. */
  detail: string;
  got: number;
  max: number;
  /** For problems of the uploaded file that our own download does not have. */
  fixedByDownload?: boolean;
}

export interface Findings {
  checks: Check[];
  marks: Mark[];
}

/** One line that describes work, with everything a rule needs to know about it. */
export interface Line {
  block: Block;
  entry: Entry;
  section: SheetSection;
  /** Finished work is told in the past tense, a current job in the present. */
  tense: "past" | "present";
  /** 0 for the newest job. */
  rank: number;
}

/** What we know about the uploaded file, apart from its words. */
export interface Source {
  kind: "pdf" | "docx" | "text";
  fileName: string;
  pages: number;
  links: string[];
  signals: DocumentSignals;
  /** Lines that stood only in the Word header or footer, where many programs do not look. */
  headerOnly: string[];
}

export interface Context {
  sheet: Sheet;
  outline: Outline;
  source: Source;
  profile: Profile;
  /** Lines that describe work in jobs, projects and activities. */
  lines: Line[];
  /** False for résumés in other languages. The writing rules only know English. */
  english: boolean;
  now: Date;
}

export type Rule = (context: Context) => Findings;
