import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import JSZip from "jszip";
import mammoth from "mammoth";
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { readDocx, readPdf, readPlainText, type ReadDocument } from "@/lib/documents/read-document";
import { headingKind } from "@/lib/resume/headings";
import { parsePoint, parseResume, type Resume } from "@/lib/resume/parse";
import { findSkills, SKILLS } from "@/lib/resume/skills";

type Draw = [text: string, x: number, y: number, size?: number, bold?: boolean];

async function makePdf(pages: Draw[][]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const strong = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const draws of pages) {
    const page: PDFPage = pdf.addPage([595, 842]);
    for (const [text, x, y, size = 10, bold = false] of draws) {
      const font: PDFFont = bold ? strong : regular;
      page.drawText(text, { x: x < 0 ? 595 + x - font.widthOfTextAtSize(text, size) : x, y: 842 - y, size, font });
    }
  }
  return pdf.save();
}
const readTestPdf = async (pages: Draw[][]) => readPdf(pdfjs as never, await makePdf(pages), "resume.pdf");

const ONE_COLUMN: Draw[] = [
  ["Asha Verma", 50, 50, 20, true],
  ["Hyderabad, India  |  +91 98765 43210  |  asha.verma@example.com  |  linkedin.com/in/ashaverma", 50, 70],
  ["SUMMARY", 50, 100, 12, true],
  ["Frontend developer who builds fast, accessible web apps with React and TypeScript.", 50, 116],
  ["EXPERIENCE", 50, 145, 12, true],
  ["Frontend Developer", 50, 162, 10, true],
  ["Jan 2022 - Present", -50, 162],
  ["Bright Labs, Bengaluru", 50, 176],
  ["\u2022 Cut page load time from 4.2s to 1.6s by splitting bundles and lazy loading images across", 60, 192],
  ["12 pages used by 40,000 people", 70, 205],
  ["\u2022 Responsible for fixing bugs", 60, 219],
  ["Web Developer Intern", 50, 242, 10, true],
  ["Jun 2021 - Dec 2021", -50, 242],
  ["Nimbus Tech", 50, 256],
  ["\u2022 Built a REST API with Node.js and Express", 60, 272],
  ["EDUCATION", 50, 300, 12, true],
  ["B.Tech in Computer Science", 50, 316, 10, true],
  ["2018 - 2022", -50, 316],
  ["JNTU Hyderabad", 50, 330],
  ["SKILLS", 50, 358, 12, true],
  ["Languages: JavaScript, TypeScript, Python, C, Go", 50, 374],
  ["Tools: Git, Docker, Figma, PostgreSQL", 50, 388],
];

describe("one-column PDF", () => {
  let document: ReadDocument;
  let resume: Resume;
  beforeAll(async () => {
    document = await readTestPdf([ONE_COLUMN]);
    resume = parseResume(document);
  });
  it("is not mistaken for two columns because of dates on the right", () => {
    expect(document).toMatchObject({ kind: "pdf", pages: 1 });
    expect(document.signals).toMatchObject({ multiColumn: false, hasTextLayer: true });
  });
  it("reads name and contact details", () => {
    expect(resume.name).toBe("Asha Verma");
    expect(resume.contact).toMatchObject({ email: "asha.verma@example.com", phone: "+91 98765 43210", location: "Hyderabad, India", linkedin: "linkedin.com/in/ashaverma" });
  });
  it("reads jobs, dates and wrapped bullets", () => {
    expect(resume.experience).toHaveLength(2);
    expect(resume.experience[0]).toMatchObject({ title: "Frontend Developer", organisation: "Bright Labs, Bengaluru", current: true, start: { year: 2022, month: 1 } });
    expect(resume.experience[0].bullets).toHaveLength(2);
    expect(resume.experience[0].bullets[0]).toContain("images across 12 pages used by 40,000 people");
    expect(resume.experience[1]).toMatchObject({ title: "Web Developer Intern", organisation: "Nimbus Tech", months: 7 });
  });
  it("reads summary, education and skills", () => {
    expect(resume.summary).toMatch(/^Frontend developer who builds/);
    expect(resume.education[0]).toMatchObject({ title: "B.Tech in Computer Science", organisation: "JNTU Hyderabad" });
    expect(resume.listedSkills.map((skill) => skill.name)).toEqual(["JavaScript", "TypeScript", "Python", "C", "Go", "Git", "Docker", "Figma", "PostgreSQL"]);
    expect(resume.skills.map((skill) => skill.name)).toContain("REST APIs");
  });
  it("does not count overlapping months twice", () => {
    const now = new Date();
    expect(resume.experienceMonths).toBe((now.getFullYear() - 2021) * 12 + now.getMonth() - 5 + 1);
  });
});

describe("two-column PDF", () => {
  it("reads the sidebar and the main column separately", async () => {
    const side: Draw[] = ["Contact", "ravi@example.com", "Pune, India", "Top Skills", "Python", "Tableau", "Power BI", "Languages", "English", "Hindi"].map((text, index) => [text, 30, 60 + index * 16]);
    const main: Draw[] = ["Ravi Kulkarni", "Data Analyst at Northwind", "Experience", "Northwind Traders Private Limited", "Data Analyst", "January 2021 - Present", "Built weekly sales dashboards for nine regional managers", "Automated reports and saved six hours of work every week", "Education", "Savitribai Phule Pune University"].map((text, index) => [text, 220, 60 + index * 16, index === 0 ? 20 : 11]);
    const document = await readTestPdf([[...side, ...main]]);
    expect(document.signals.multiColumn).toBe(true);
    const contact = document.text.indexOf("Top Skills");
    expect(contact).toBeLessThan(document.text.indexOf("Ravi Kulkarni"));
    expect(document.text).toContain("Data Analyst at Northwind\nExperience\nNorthwind Traders");
    expect(parseResume(document)).toMatchObject({ name: "Ravi Kulkarni", contact: { email: "ravi@example.com" } });
  });
});

describe("PDF problems", () => {
  it("says a file is empty or damaged", async () => {
    await expect(readTestPdf([[]])).rejects.toMatchObject({ kind: "empty" });
    await expect(readPdf(pdfjs as never, new TextEncoder().encode("%PDF-1.7 nonsense"), "x.pdf")).rejects.toMatchObject({ kind: "broken" });
  });
});

describe("Word file", () => {
  it("reads headings, bullets, tables and text hidden in the header", async () => {
    const file = new Document({
      sections: [
        {
          children: [
            new Paragraph({ children: [new TextRun({ text: "Meera Nair", bold: true, size: 36 })] }),
            new Paragraph("meera@example.com | Kochi, India"),
            new Paragraph({ text: "Work Experience", heading: HeadingLevel.HEADING_1 }),
            new Paragraph({ children: [new TextRun({ text: "Marketing Executive | Coastal Foods | Mar 2020 – Feb 2023", bold: true })] }),
            new Paragraph({ text: "Grew email sign-ups by 38% in six months", bullet: { level: 0 } }),
            new Paragraph({ text: "Technical Skills", heading: HeadingLevel.HEADING_1 }),
            new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("SEO")] }), new TableCell({ children: [new Paragraph("Canva")] })] })] }),
          ],
        },
      ],
    });
    const document = await readDocx(mammoth as never, JSZip as never, new Uint8Array(await Packer.toBuffer(file)), "resume.docx");
    expect(document.signals).toMatchObject({ tables: 1, multiColumn: false });
    const resume = parseResume(document);
    expect(resume.name).toBe("Meera Nair");
    expect(resume.experience).toEqual([expect.objectContaining({ title: "Marketing Executive", organisation: "Coastal Foods", months: 36, bullets: ["Grew email sign-ups by 38% in six months"] })]);
    expect(resume.listedSkills.map((skill) => skill.name)).toEqual(["SEO", "Canva"]);
    await expect(readDocx(mammoth as never, JSZip as never, new Uint8Array([1, 2, 3]), "x.docx")).rejects.toMatchObject({ kind: "broken" });
  });
});

describe("pasted text", () => {
  it("handles symbols, icon fonts and simple layouts", () => {
    const resume = parseResume(readPlainText("KIRAN RAO\nkiran@example.com\n\nInternships\nData Science Intern, Acme Analytics\n05/2023 to 08/2023\n\uf0b7 Trained an XGBoost model that raised recall by 12%\n\nProjects\nCrop Predictor\n- Used Python and scikit-learn\n\nSkills: Python, R, SQL"));
    expect(resume.name).toBe("KIRAN RAO");
    expect(resume.experience[0]).toMatchObject({ title: "Data Science Intern", organisation: "Acme Analytics", months: 4 });
    expect(resume.experience[0].bullets).toEqual(["Trained an XGBoost model that raised recall by 12%"]);
    expect(resume.projects[0]).toMatchObject({ title: "Crop Predictor", bullets: ["Used Python and scikit-learn"] });
    expect(resume.listedSkills.map((skill) => skill.name)).toEqual(["Python", "R", "SQL"]);
  });
  it("rejects empty text", () => expect(() => readPlainText("  \n ")).toThrow());
});

describe("skills", () => {
  const names = (text: string) => findSkills(text).map((skill) => skill.name);
  it("prefers longer names and joins different spellings", () => {
    expect(names("Spring Boot, ReactJS and react.js, Amazon Web Services, CI/CD, C++, C#, .NET Core, Node")).toEqual(["Spring Boot", "React", "AWS", "CI/CD", "C++", "C#", ".NET", "Node.js"]);
  });
  it("does not confuse ordinary words with skills", () => {
    expect(names("I excel at sales and express interest. Go to market fast. We spring into action, react quickly and swift delivery is key. Please rest.")).toEqual([]);
    expect(names("Our notion of quality. The unity of the team. R&D budget. Class C license")).toEqual([]);
  });
  it("counts mentions and remembers the spelling", () => {
    expect(findSkills("Built with Python. Python scripts. JS, JavaScript")).toEqual([expect.objectContaining({ name: "Python", count: 2 }), expect.objectContaining({ name: "JavaScript", count: 2, written: ["JS", "JavaScript"] })]);
  });
  it("does not join words across lines", () => expect(names("Machine\nLearning")).toEqual([]));
  it("has no duplicate names", () => expect(new Set(SKILLS.map((skill) => skill.name)).size).toBe(SKILLS.length));
});

describe("small pieces", () => {
  it("reads dates in different styles", () => {
    expect(parsePoint("Sept. 2021")).toEqual({ year: 2021, month: 9 });
    expect(parsePoint("07/2020")).toEqual({ year: 2020, month: 7 });
    expect(parsePoint("Mar '19")).toEqual({ year: 2019, month: 3 });
    expect(parsePoint("2018")).toEqual({ year: 2018, month: 0 });
  });
  it("recognises headings and ignores sentences", () => {
    const line = (text: string, bold = false, size = 11) => headingKind({ text, bold, size }, 11);
    expect(line("E X P E R I E N C E")).toBe("experience");
    expect(line("Education & Training")).toBe("education");
    expect(line("Relevant Work Experience", true)).toBe("experience");
    expect(line("I have experience in sales.")).toBeNull();
    expect(line("Experience with React and Node", false)).toBeNull();
  });
});
