import { DocumentError, readDocument, readPlainText, type ReadDocument } from "../documents/read-document";

/** Opens what the visitor gives us, and explains in plain words what went wrong when it cannot be opened. */

export interface Trouble {
  title: string;
  what: string;
  next: string;
}

/** A PDF that is only a photo of a page. Software sees nothing on it. */
export class ScanError extends Error {}
/** Too little text to give any advice on. */
export class TooShortError extends Error {}

const FEWEST_WORDS = 15;

function checked(document: ReadDocument): ReadDocument {
  if (!document.signals.hasTextLayer) throw new ScanError();
  if (document.text.split(/\s+/).length < FEWEST_WORDS) throw new TooShortError();
  return document;
}

export const openFile = async (file: File) => checked(await readDocument(file));
export const openText = (text: string) => checked(readPlainText(text));

export async function openSample(): Promise<ReadDocument> {
  const { studentSample } = await import("../samples/student");
  return studentSample();
}

export function explain(error: unknown, name: string): Trouble {
  if (error instanceof ScanError) {
    return {
      title: "This PDF is a photo.",
      what: "There is no text in it, only a picture of text. A machine that reads résumés sees an empty page.",
      next: "Open the original in Word or Google Docs and save it as a PDF again. Or paste the text here.",
    };
  }
  if (error instanceof TooShortError) {
    return { title: "That is very little text.", what: "There are only a few words in it, so there is nothing to mark yet.", next: "Give me the whole résumé: name, work, education and skills." };
  }
  if (error instanceof DocumentError) {
    if (error.kind === "unsupported") {
      const old = /\.doc$/i.test(name);
      return {
        title: old ? "This is an old Word file." : "I cannot read this kind of file.",
        what: old ? "Files that end in .doc were made for Word 2003." : "I can read PDF, Word (.docx) and plain text.",
        next: old ? "Open it in Word or Google Docs, save it as .docx or PDF, and try that one." : "If it is a photo or a design, export it as a PDF. Or paste the text.",
      };
    }
    const next = { password: "Then choose it again, or paste the text.", empty: "Or paste the text here.", broken: "You can also paste the text here.", "too-large": "You can also paste the text here.", unsupported: "" }[error.kind];
    return { title: "That did not work.", what: error.message, next };
  }
  return { title: "That did not work.", what: "Something went wrong while opening the file.", next: "Try again, or paste the text here." };
}
