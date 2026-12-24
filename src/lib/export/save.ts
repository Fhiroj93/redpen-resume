import { handText } from "../marks/hand-text";
import type { Mark } from "../review/types";
import type { Sheet } from "../sheet/types";
import type { PrintStyle } from "./styles";

/** Makes the file people asked for and hands it to the browser. The code for each kind of file is loaded only when it is needed. */

export type FileKind = "pdf" | "docx" | "markdown" | "marked";

const load = async (file: string) => {
  const response = await fetch(`/fonts/${file}`);
  if (!response.ok) throw new Error(`The font ${file} did not load.`);
  return response.arrayBuffer();
};

/** "Karthik Reddy Mallela" -> "karthik-reddy-mallela-resume.pdf": no spaces and no accents, because some upload forms refuse them. */
export function fileNameFor(sheet: Sheet, kind: FileKind): string {
  const name = sheet.blocks.find((block) => block.role === "name")?.text ?? "";
  const plain = handText(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const end = { pdf: "resume.pdf", docx: "resume.docx", markdown: "resume.md", marked: "resume-marked-up.pdf" }[kind];
  return plain ? `${plain}-${end}` : end;
}

export async function makeFile(kind: FileKind, sheet: Sheet, style: PrintStyle, marks: Mark[]): Promise<Blob> {
  const pdf = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "application/pdf" });
  switch (kind) {
    case "pdf":
      return pdf(await (await import("./pdf")).toPdf(sheet, style, load));
    case "marked":
      return pdf(await (await import("./marked-pdf")).toMarkedPdf(sheet, marks, style, load));
    case "docx":
      return (await import("./docx")).toDocx(sheet, style);
    case "markdown":
      return new Blob([(await import("./markdown")).toMarkdown(sheet)], { type: "text/markdown" });
  }
}

export function handOver(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start the download a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
