import { ROLE_WORDS } from "../resume/words";
import { INDIAN_PLACES, OTHER_PLACES } from "../review/data/places";

export const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
/** A web address. Short names such as "B.Tech" and "M.Com" are degrees, so a bare domain needs three letters before the dot. */
export const LINK = /(?:https?:\/\/|www\.)[^\s|,;)>\]]+|(?<![\w.@])(?:[a-z0-9-]+\.)*[a-z0-9-]{3,}\.(?:com|in|io|dev|me|org|net|app|co|ai|tech|site|xyz|page|github\.io)(?:\/[^\s|,;)>\]]*)?/i;
const LINK_WORD = /\b(?:linkedin|github|portfolio|website|behance|dribbble|leetcode|hackerrank|codechef|kaggle|medium)\b/i;

/** Other long numbers that are not a phone number, and that nobody should put on a résumé. */
const OTHER_NUMBER = /\b(?:aadha?ar|pan|passport|account|a\/c|ifsc|voter|licen[cs]e|d\.?o\.?b|birth|roll|reg(?:istration|d)?)\b[^\n]{0,24}$/i;

export function findPhone(text: string): string | undefined {
  for (const match of text.matchAll(/(?:\+|\(|\b)\d[\d\s().-]{7,18}\d/g)) {
    if (OTHER_NUMBER.test(text.slice(0, match.index))) continue;
    const digits = match[0].replace(/\D/g, "");
    const isYears = /^(19|20)\d{2}\D+(19|20)\d{2}$/.test(match[0].trim());
    if (digits.length >= 9 && digits.length <= 15 && !isYears) return match[0].trim();
  }
  return undefined;
}

/** The place in a contact line, for example "Hyderabad, India" or "Pune". */
export function findPlace(text: string): { place: string; india: boolean } | undefined {
  for (const part of text.split(/\s*[|•·\n]\s*|\s{2,}/)) {
    const plain = part.replace(/^(?:address|location|place|city|based in)\s*[:\-–]\s*/i, "").replace(/[\s-]*\b\d{5,6}\b\.?/, "").trim();
    if (!plain || plain.length > 140 || EMAIL.test(plain)) continue;
    const words = plain.split(/\s*,\s*|\s+-\s+/).map((word) => word.toLowerCase().replace(/[().]/g, "").trim());
    if (words.some((word) => INDIAN_PLACES.has(word))) return { place: plain, india: true };
    if (words.some((word) => OTHER_PLACES.has(word))) return { place: plain, india: false };
  }
  return undefined;
}

export function isPlace(text: string): boolean {
  if (text.length > 70 || ROLE_WORDS.test(text)) return false;
  return Boolean(findPlace(text)) || /^[A-Z][A-Za-z.' -]{1,24},\s*[A-Z][A-Za-z.' -]{1,24}(?:,\s*[A-Z][A-Za-z.' -]{1,24})?$/.test(text);
}

export function isContactLine(text: string): boolean {
  if (text.length > 220) return false;
  if (EMAIL.test(text) || findPhone(text)) return true;
  if (/^(?:phone|mobile|mob|tel|contact(?: no| number)?|e-?mail|address|linkedin|github|portfolio|website)\s*[:\-–]/i.test(text)) return true;
  const isShort = text.split(/\s+/).length <= 8;
  return isShort && (LINK.test(text) || (LINK_WORD.test(text) && /[|•·,/]|^\S+$/.test(text)));
}
