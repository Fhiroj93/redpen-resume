/** Personal details that do not help anyone choose you. Common in India, a problem in many other countries. */
export interface PersonalDetail {
  name: string;
  match: RegExp;
  /** Never write this on a résumé, in any country. */
  danger?: boolean;
}

export const PERSONAL_DETAILS: PersonalDetail[] = [
  { name: "identity number", match: /^\W*(?:aadha?ar|pan|passport|voter ?id|driving licen[cs]e|ssn|social security)\s*(?:card)?\s*(?:no|number|num|#)?\.?\s*[:\-–].*\d/i, danger: true },
  { name: "bank details", match: /\b(?:account number|ifsc)\b/i, danger: true },
  { name: "date of birth", match: /^\W*(?:date of birth|d\.?\s?o\.?\s?b|birth ?date|born on)\b/i },
  { name: "age", match: /^\W*age\s*[:\-–]/i },
  { name: "father's name", match: /^\W*(?:father|mother|parent|guardian|husband|spouse|wife)(?:['’]?s)?(?:['’])?\s*(?:name|occupation)?\s*[:\-–]/i },
  { name: "gender", match: /^\W*(?:gender|sex)\s*[:\-–]/i },
  { name: "marital status", match: /^\W*(?:marital|martial)\s*status\b/i },
  { name: "nationality", match: /^\W*nationality\s*[:\-–]/i },
  { name: "religion or caste", match: /^\W*(?:religion|caste|community|category)\s*[:\-–]/i },
  { name: "blood group", match: /^\W*blood\s*group\b/i },
  { name: "height and weight", match: /^\W*(?:height|weight)\s*[:\-–]/i },
];

/** An address people made at school: cool_rohan143@. Only whole parts count, because Prince and Lucky are real names. */
export const SCHOOL_EMAIL = /(?:^|[._-])(?:cool|cute|sexy|crazy|killer|hero|boss|dude|babe|stylish|smarty?|handsome|naughty|devil|rowdy|rockstar|lover|gamer|ninja|hacker|topper|royal)(?=[._\d-]|$)|(?:143|420|007)(?!\d)/i;

/** The formal ending many Indian colleges still teach. */
export const DECLARATION = /\b(?:i\s+)?(?:do\s+)?(?:here ?by|solemnly)\s+(?:declare|affirm|certify|confirm)\b|\btrue to the best of my knowledge\b/i;
/** Lines that only make sense on a signed paper form. */
export const SIGNATURE = /^\W*(?:place|date|signature|yours (?:sincerely|faithfully|truly))\s*[:,\-–]?\s*(?:[A-Z][a-z]+)?\W*$/i;
export const REFERENCES_LINE = /\breferences?\s+(?:are\s+|is\s+|will be\s+|can be\s+|shall be\s+)?(?:available|provided|furnished|given)?\s*(?:up)?on\s+request\b/i;
