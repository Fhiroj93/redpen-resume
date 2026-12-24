import { layoutPage, type Fragment, type TextLine } from "./layout";

export type { TextLine } from "./layout";

export interface DocumentSignals {
  /** False when a PDF is only a picture of text, so no software can read it. */
  hasTextLayer: boolean;
  multiColumn: boolean;
  images: number;
  tables: number;
  textBoxes: number;
  /** Characters from icon fonts, which turn into meaningless symbols when copied. */
  iconGlyphs: number;
  /** Text that sits in the Word header or footer, which many parsers skip. */
  headerFooterText: string;
  fonts: string[];
}

export interface ReadDocument {
  kind: "pdf" | "docx" | "text";
  fileName: string;
  fileSize: number;
  pages: number;
  text: string;
  lines: TextLine[];
  links: string[];
  signals: DocumentSignals;
}

export type DocumentErrorKind = "unsupported" | "password" | "empty" | "broken" | "too-large";

const ERROR_MESSAGES: Record<DocumentErrorKind, string> = {
  unsupported: "This file type is not supported. Use a PDF, a Word .docx file or plain text.",
  password: "This PDF is locked with a password. Save a copy without the password and try again.",
  empty: "We could not find any text in this file. If it is a scan or a photo, export it again as a normal PDF.",
  broken: "This file could not be opened. It may be damaged. Try exporting it again.",
  "too-large": "This file is larger than 15 MB. Export a smaller version and try again.",
};

export class DocumentError extends Error {
  constructor(readonly kind: DocumentErrorKind) {
    super(ERROR_MESSAGES[kind]);
    this.name = "DocumentError";
  }
}

const MAX_BYTES = 15 * 1024 * 1024;
const NO_SIGNALS: DocumentSignals = {
  hasTextLayer: true,
  multiColumn: false,
  images: 0,
  tables: 0,
  textBoxes: 0,
  iconGlyphs: 0,
  headerFooterText: "",
  fonts: [],
};

const LIGATURES: Record<string, string> = { ﬀ: "ff", ﬁ: "fi", ﬂ: "fl", ﬃ: "ffi", ﬄ: "ffl" };

export function cleanText(text: string): string {
  return text
    .replace(/[ﬀﬁﬂﬃﬄ]/g, (letter) => LIGATURES[letter])
    .replace(/[\u00a0\u2000-\u200a\u202f]/g, " ")
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, "")
    // Bullet symbols from Word and icon fonts all become one ordinary bullet.
    .replace(/[\uf0b7\uf0a7\uf0d8\u25aa\u25cf\u25e6\u2023\u2219\u25ab\u25a0\u27a2\u2756]/g, "•");
}

function countIcons(text: string): number {
  return text.match(/[\ue000-\uf8ff]/g)?.length ?? 0;
}

function plainLine(text: string, index: number): TextLine {
  return { text, page: 1, x: 0, y: index, right: 0, size: 11, bold: false, column: 0 };
}

export function readPlainText(text: string, fileName = "Pasted text"): ReadDocument {
  const cleaned = cleanText(text).replace(/\r\n?/g, "\n");
  if (!cleaned.trim()) throw new DocumentError("empty");
  const lines = cleaned
    .split("\n")
    .map((line) => line.trimEnd())
    .map((line, index) => plainLine(line.trim(), index))
    .filter((line) => line.text);
  return {
    kind: "text",
    fileName,
    fileSize: text.length,
    pages: 1,
    text: cleaned.trim(),
    lines,
    links: cleaned.match(/https?:\/\/[^\s)>\]]+/g) ?? [],
    signals: { ...NO_SIGNALS, iconGlyphs: countIcons(text) },
  };
}

/* --------------------------------------------------------------------- PDF */

type PdfJs = typeof import("pdfjs-dist");

export async function readPdf(pdfjs: PdfJs, data: Uint8Array, fileName: string): Promise<ReadDocument> {
  const task = pdfjs.getDocument({ data, useSystemFonts: true });
  let pdf: Awaited<typeof task.promise>;
  try {
    pdf = await task.promise;
  } catch (error) {
    throw new DocumentError((error as Error)?.name === "PasswordException" ? "password" : "broken");
  }

  const fileSize = data.byteLength;
  const lines: TextLine[] = [];
  const links = new Set<string>();
  const fonts = new Set<string>();
  let images = 0;
  let iconGlyphs = 0;
  let twoColumnPages = 0;
  const imageOps = new Set<number>([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject]);

  try {
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const [content, operators, annotations] = await Promise.all([
        page.getTextContent(),
        page.getOperatorList(),
        page.getAnnotations(),
      ]);
      images += operators.fnArray.filter((op) => imageOps.has(op)).length;
      for (const annotation of annotations) if (typeof annotation.url === "string") links.add(annotation.url);

      const fontNames = new Map<string, string>();
      const fontName = (id: string): string => {
        let name = fontNames.get(id);
        if (name === undefined) {
          try {
            name = String((page.commonObjs.get(id) as { name?: string } | null)?.name ?? "");
          } catch {
            name = "";
          }
          fontNames.set(id, name);
          if (name) fonts.add(name.replace(/^[A-Z]{6}\+/, "").replace(/[-,](Bold|Italic|Regular|Medium|Light|Oblique|Roman|MT|PS).*$/i, ""));
        }
        return name;
      };

      const fragments: Fragment[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const [, , c, d, x, y] = item.transform as number[];
        iconGlyphs += countIcons(item.str);
        const size = Math.hypot(c, d) || item.height || 10;
        fragments.push({
          text: cleanText(item.str),
          x: x - viewport.viewBox[0],
          y: viewport.viewBox[3] - y,
          width: item.width,
          size,
          bold: /bold|black|heavy|semibold|demi/i.test(fontName(item.fontName)),
        });
      }
      const { lines: pageLines, columns } = layoutPage(fragments, number, viewport.viewBox[2] - viewport.viewBox[0]);
      lines.push(...pageLines);
      if (columns === 2) twoColumnPages++;
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }

  const text = lines.map((line) => line.text).join("\n");
  const hasTextLayer = text.replace(/\s/g, "").length >= 40;
  if (!hasTextLayer && images === 0) throw new DocumentError("empty");
  return {
    kind: "pdf",
    fileName,
    fileSize,
    pages: pdf.numPages,
    text,
    lines,
    links: [...links],
    signals: { ...NO_SIGNALS, hasTextLayer, multiColumn: twoColumnPages > 0, images, iconGlyphs, fonts: [...fonts].sort() },
  };
}

/* -------------------------------------------------------------------- Word */

interface Mammoth {
  convertToHtml(input: object, options?: object): Promise<{ value: string }>;
}
type Zip = typeof import("jszip");

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? whole;
    const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
  });
}

/** A row with one short text in each cell becomes one line. Rows used for layout keep their paragraphs apart. */
function joinTableRows(html: string): string {
  return html.replace(/<tr[^>]*>[\s\S]*?<\/tr>/gi, (row) => {
    const cells = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
    // A page is laid out with two cells. Three or more are a table, and there a cell may have a second line.
    const isData = cells.length > 1 && cells.every((cell) => (cell.match(/<\/(?:p|h[1-6]|li)>/gi)?.length ?? 0) <= (cells.length > 2 ? 3 : 1));
    return isData ? row.replace(/<\/p>\s*<p[^>]*>/gi, " ").replace(/<\/?(?:p|h[1-6])(?:\s[^>]*)?>/gi, "") : row;
  });
}

export function htmlToLines(html: string): TextLine[] {
  const lines: TextLine[] = [];
  const blocks = joinTableRows(html)
    .replace(/<\/(p|h[1-6]|li|tr)>/gi, "$&\u0001")
    .replace(/<br\s*\/?>/gi, "\u0001")
    .replace(/<\/t[dh]>/gi, "  ")
    .split("\u0001");
  for (const block of blocks) {
    const heading = /<h[1-6][\s>]/i.test(block);
    const bullet = /<li[\s>]/i.test(block);
    const text = cleanText(decodeEntities(block.replace(/<[^>]+>/g, ""))).replace(/[^\S\n]{3,}/g, "  ").trim();
    if (!text) continue;
    const strong = [...block.matchAll(/<strong>([\s\S]*?)<\/strong>/gi)].map((match) => match[1].replace(/<[^>]+>/g, "")).join("");
    lines.push({
      ...plainLine(bullet && !text.startsWith("•") ? `• ${text}` : text, lines.length),
      size: heading ? 14 : 11,
      bold: heading || strong.trim().length >= text.length * 0.8,
    });
  }
  return lines;
}

export async function readDocx(mammoth: Mammoth, JSZip: Zip, data: Uint8Array, fileName: string): Promise<ReadDocument> {
  let html: string;
  let parts: { name: string; xml: string }[];
  let media = 0;
  try {
    const arrayBuffer = data.slice().buffer;
    const zip = await JSZip.loadAsync(data);
    media = Object.keys(zip.files).filter((name) => /^word\/media\/.+/.test(name)).length;
    parts = await Promise.all(
      Object.keys(zip.files)
        .filter((name) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(name))
        .map(async (name) => ({ name, xml: await zip.files[name].async("string") })),
    );
    const input = { arrayBuffer, ...(typeof Buffer === "undefined" ? {} : { buffer: Buffer.from(arrayBuffer) }) };
    html = (await mammoth.convertToHtml(input, { ignoreEmptyParagraphs: true })).value;
  } catch {
    throw new DocumentError("broken");
  }

  const body = parts.find((part) => part.name === "word/document.xml")?.xml ?? "";
  const edges = parts
    .filter((part) => part.name !== "word/document.xml")
    .map((part) => decodeEntities(part.xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")).trim())
    .filter(Boolean)
    .join("\n");
  const lines = htmlToLines(html.replace(/<img[^>]*>/gi, ""));
  const text = lines.map((line) => line.text).join("\n");
  if (!text.trim()) throw new DocumentError("empty");
  const columnCount = Math.max(1, ...[...body.matchAll(/<w:cols\b[^>]*w:num="(\d+)"/g)].map((match) => Number(match[1])));
  return {
    kind: "docx",
    fileName,
    fileSize: data.byteLength,
    // Word files do not store a page count, so this is an estimate.
    pages: Math.max(1, Math.round(text.split(/\s+/).length / 480)),
    text,
    lines,
    links: [...html.matchAll(/href="(https?:[^"]+|mailto:[^"]+)"/g)].map((match) => decodeEntities(match[1])),
    signals: {
      ...NO_SIGNALS,
      multiColumn: columnCount > 1,
      images: media,
      tables: body.match(/<w:tbl>/g)?.length ?? 0,
      textBoxes: body.match(/<w:txbxContent>/g)?.length ?? 0,
      iconGlyphs: countIcons(body.replace(/<[^>]+>/g, "").replace(/[\uf0b7\uf0a7\uf0d8]/g, "")),
      headerFooterText: edges,
      fonts: [...new Set([...body.matchAll(/w:ascii="([^"]+)"/g)].map((match) => match[1]))],
    },
  };
}

/* ----------------------------------------------------------------- Browser */

let pdfjsReady: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  pdfjsReady ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), {
      type: "module",
    });
    return pdfjs;
  });
  return pdfjsReady;
}

/** Reads a PDF, Word or text file entirely inside the browser. The file is never uploaded. */
export async function readDocument(file: File): Promise<ReadDocument> {
  if (file.size > MAX_BYTES) throw new DocumentError("too-large");
  const name = file.name.toLowerCase();
  const data = new Uint8Array(await file.arrayBuffer());
  const isPdf = data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46;
  if (isPdf) return readPdf(await loadPdfJs(), data, file.name);
  if (name.endsWith(".docx")) {
    const [mammoth, zip] = await Promise.all([import("mammoth"), import("jszip")]);
    return readDocx((mammoth.default ?? mammoth) as unknown as Mammoth, zip.default, data, file.name);
  }
  if (/\.(txt|md|markdown|text)$/.test(name) || file.type.startsWith("text/")) {
    return { ...readPlainText(new TextDecoder().decode(data), file.name), fileSize: file.size };
  }
  throw new DocumentError(name.endsWith(".pdf") ? "broken" : "unsupported");
}
