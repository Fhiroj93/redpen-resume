import type { Sheet } from "../sheet/types";

/** Plain text with a few signs for structure. Good for LinkedIn, forms and version control. */

const escape = (text: string) => text.replace(/^(#{1,6}\s|[-*+]\s|\d+\.\s|>)/, "\\$1").replace(/([*_`])/g, "\\$1");

export function toMarkdown(sheet: Sheet): string {
  const lines: string[] = [];
  let last = "";
  for (const { role, text } of sheet.blocks) {
    if (!text.trim()) continue;
    const isList = role === "bullet";
    // Markdown joins lines that follow each other, so everything except list items gets an empty line before it.
    if (lines.length && !(isList && last === "bullet")) lines.push("");
    if (role === "name") lines.push(`# ${escape(text)}`);
    else if (role === "heading") lines.push(`## ${escape(text)}`);
    else if (role === "entry") lines.push(`### ${escape(text)}`);
    else if (role === "dates") lines.push(`*${escape(text)}*`);
    else lines.push(isList ? `- ${escape(text)}` : escape(text));
    last = role;
  }
  return `${lines.join("\n")}\n`;
}
