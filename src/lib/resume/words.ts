/** Patterns that several parts of the reader share. */

/** A bullet symbol, dash or number at the start of a line. */
export const BULLET = /^\s*(?:[•*▸►‣◦○✓✔➔➤→]|[-–—](?=\s)|o(?=\s+[A-Z])|\d{1,2}[.)](?=\s))\s*/;

/** Words that show a line is a job title. */
export const ROLE_WORDS =
  /\b(engineer|developer|intern|internship|trainee|analyst|manager|lead|head|director|designer|consultant|architect|administrator|specialist|associate|assistant|officer|executive|scientist|researcher|teacher|tutor|instructor|professor|freelance|freelancer|founder|co-founder|coordinator|representative|accountant|nurse|writer|editor|marketer|strategist|supervisor|technician|programmer|tester|recruiter|president|secretary|volunteer|ambassador|mentor|contributor|fellow|apprentice|owner|partner|advisor)\b/i;
