/**
 * Three quiet ways to set a résumé. All of them are one column of real text in reading order,
 * because that is what machines read without mistakes. Sizes are in points, on A4 paper.
 */

export type StyleId = "book" | "news" | "letter";
export type FaceName = "regular" | "bold" | "display";

export interface PrintStyle {
  id: StyleId;
  name: string;
  about: string;
  /** Files in public/fonts. */
  files: Record<FaceName, string>;
  /** Word files cannot carry our fonts, so they name one that most computers have. */
  wordFont: string;
  size: number;
  leading: number;
  name_: { size: number; leading: number };
  heading: { size: number; upper: boolean; rule: "below" | "above" | "none"; before: number; after: number };
  centred: boolean;
}

export const PAGE = { width: 595, height: 842, side: 56, top: 54, bottom: 50 };

export const STYLES: Record<StyleId, PrintStyle> = {
  book: {
    id: "book",
    name: "Book",
    about: "A serif with fine lines. Suits most jobs.",
    files: { regular: "newsreader-regular.ttf", bold: "newsreader-bold.ttf", display: "newsreader-bold.ttf" },
    wordFont: "Cambria",
    size: 10.8,
    leading: 15,
    name_: { size: 24, leading: 30 },
    heading: { size: 11.5, upper: false, rule: "below", before: 13, after: 5 },
    centred: false,
  },
  news: {
    id: "news",
    name: "News",
    about: "A clear sans serif with a strong name. Suits technology and design.",
    files: { regular: "schibsted-regular.ttf", bold: "schibsted-bold.ttf", display: "schibsted-black.ttf" },
    wordFont: "Calibri",
    size: 9.8,
    leading: 14.4,
    name_: { size: 27, leading: 32 },
    heading: { size: 12.5, upper: false, rule: "above", before: 15, after: 3 },
    centred: false,
  },
  letter: {
    id: "letter",
    name: "Letter",
    about: "Centred and formal. Suits finance, law and government.",
    files: { regular: "gelasio-regular.ttf", bold: "gelasio-bold.ttf", display: "gelasio-bold.ttf" },
    wordFont: "Georgia",
    size: 10.2,
    leading: 14.8,
    name_: { size: 22, leading: 28 },
    heading: { size: 10.6, upper: true, rule: "below", before: 14, after: 5 },
    centred: true,
  },
};

export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
