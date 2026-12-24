/**
 * The handwriting font only has the letters of plain English. This swaps the rest for something it can write,
 * so a note never shows a letter from another font in the middle of a word.
 */
const SWAPS: Record<string, string> = { "–": "-", "—": "-", "…": "...", "₹": "Rs ", "€": "EUR ", "•": "-", "→": "->", "\u00a0": " " };

export function handText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\x20-\x7e‘’“”£©°×]/gu, (letter) => SWAPS[letter] ?? "");
}
