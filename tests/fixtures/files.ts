import { Document, Header, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import JSZip from "jszip";
import mammoth from "mammoth";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readDocx, readPdf } from "@/lib/documents/read-document";

/** Résumés that only make sense as real files: a design in two columns and a Word page built with tables. All people are invented. */

type Row = [text: string, size?: number, bold?: boolean, gap?: number];

const LEFT: Row[] = [
  ["Contact", 11, true], ["hello@example.com"], ["+91 90040 11223"], ["Mumbai, India"], ["behance.net/zoyapatel"],
  ["Skills", 11, true, 14], ["Figma"], ["Illustrator"], ["Photoshop"], ["After Effects"], ["Typography"],
  ["Education", 11, true, 14], ["B.Des, Visual"], ["Communication"], ["Sahyadri Design School"], ["2017 - 2021"],
  ["Languages", 11, true, 14], ["English, Gujarati, Hindi"],
];
const RIGHT: Row[] = [
  ["Profile", 11, true], ["Creative and passionate graphic designer who loves making brands come alive. I have"], ["worked with small food companies for four years."],
  ["Experience", 11, true, 14],
  ["Graphic Designer", 10, true], ["Papaya Studio, Mumbai"], ["Jul 2023 - Present"],
  ["\u2022 Responsible for packaging design of 14 food brands sold in 600 stores"], ["\u2022 Worked on social media posts"], ["\u2022 Redrew the logo of a tea company and wrote the guide its printers use"],
  ["Junior Designer", 10, true, 10], ["Blue Lotus Media, Pune"], ["Aug 2021 - Jun 2023"],
  ["\u2022 Designed posters and menus for restaurants"], ["\u2022 Various photo editing works"], ["\u2022 Coordinated with printers"],
  ["Projects", 11, true, 14], ["Street signs of Pune", 10, true], ["\u2022 Drew a typeface from 40 hand-painted shop signs"],
];

/** A page in two columns, the way design tools make them. The left column goes into the file first. */
async function twoColumns(name: string, title: string, left: Row[], right: Row[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const strong = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595, 842]);
  page.drawRectangle({ x: 0, y: 0, width: 190, height: 842, color: rgb(0.93, 0.93, 0.93) });
  page.drawText(name, { x: 215, y: 780, size: 26, font: strong });
  if (title) page.drawText(title, { x: 215, y: 760, size: 12, font: regular });
  for (const [rows, x] of [[left, 28], [right, 215]] as const) {
    let y = 720;
    for (const [text, size = 9.5, bold = false, gap = 0] of rows) {
      y -= gap;
      page.drawText(text, { x: text.startsWith("\u2022") ? x + 6 : x, y, size, font: bold ? strong : regular });
      y -= size * 1.45;
    }
  }
  return pdf.save();
}

export const designerPdf = () => twoColumns("ZOYA PATEL", "Graphic Designer", LEFT, RIGHT);

const STUDENT_LEFT: Row[] = [
  ["Contact", 11, true], ["karthik.mallela@example.com"], ["98765 01234"], ["Guntur, Andhra Pradesh"],
  ["Technical Skills", 11, true, 14], ["C, Java, Python, Javascript,"], ["HTML, CSS, ReactJS, NodeJS,"], ["MySql, MongoDB, Git, Github,"], ["VS Code, MS Office"],
  ["Strengths", 11, true, 14], ["Hard working, Quick learner,"], ["Team player"],
  ["Languages Known", 11, true, 14], ["Telugu, English, Hindi"],
  ["Personal Details", 11, true, 14], ["Father's Name: M. Venkata Reddy"], ["Date of Birth: 14-08-2004"], ["Gender: Male"], ["Marital Status: Single"],
];
const STUDENT_RIGHT: Row[] = [
  ["Career Objective", 11, true], ["To obtain a challenging position in a reputed organization where I can utilize"], ["my skills and knowledge for the growth of the company as well as myself."],
  ["Education", 11, true, 14],
  ["B.Tech in Computer Science and Engineering", 10, true], ["Vignana Valley Institute of Technology, Guntur"], ["2022 - 2026"],
  ["Intermediate (MPC)", 10, true, 6], ["Sri Vidya Junior College, Guntur, 92%"], ["2020 - 2022"],
  ["Projects", 11, true, 14],
  ["Online Food Ordering System", 10, true], ["\u2022 Developed a web application for ordering food online"], ["\u2022 Used React for front end and Node for back end"], ["\u2022 Responsible for designing the database"],
  ["Attendance Management System using Face Recognition", 10, true, 8], ["\u2022 In this project I have used Python and OpenCV to mark attendance"], ["\u2022 Reduced the time taken for attendance from 10 minutes to 2 minutes for a"], ["class of 60 students"],
  ["Internship", 11, true, 14],
  ["Web Development Intern, Codeline Solutions", 10, true], ["May 2025 - July 2025"], ["\u2022 Worked on the company website"], ["\u2022 Learned about REST API and Git"], ["\u2022 Involved in fixing bugs"],
  ["Certifications", 11, true, 14], ["\u2022 Python for Everybody, Coursera"], ["\u2022 NPTEL course on Data Structures"],
  ["Declaration", 11, true, 14], ["I hereby declare that the above information is true to the best of my knowledge."],
];

/** The sample on the site. It has the mistakes teachers see most often, in a layout many students download. */
export const studentPdf = () => twoColumns("KARTHIK REDDY MALLELA", "", STUDENT_LEFT, STUDENT_RIGHT);

const cell = (text: string, bold = false) => new TableCell({ children: text.split("\n").map((line) => new Paragraph({ children: [new TextRun({ text: line, bold })] })) });
const row = (...texts: string[]) => new TableRow({ children: texts.map((text, index) => cell(text, index === 0)) });

export async function officeDocx(): Promise<Uint8Array> {
  const heading = (text: string) => new Paragraph({ children: [new TextRun({ text, bold: true, size: 26 })] });
  const bullet = (text: string) => new Paragraph({ text, bullet: { level: 0 } });
  const document = new Document({
    sections: [
      {
        headers: { default: new Header({ children: [new Paragraph("Ramesh Kumar Yadav"), new Paragraph("ramesh.yadav@example.com | +91 94150 22334 | Lucknow, Uttar Pradesh")] }) },
        children: [
          new Paragraph({ children: [new TextRun({ text: "RAMESH KUMAR YADAV", bold: true, size: 32 })] }),
          new Paragraph("Office Administrator"),
          heading("WORK EXPERIENCE"),
          new Paragraph({ children: [new TextRun({ text: "Office Administrator, Awadh Print House", bold: true })] }),
          new Paragraph("March 2019 - Present"),
          bullet("Responsible for data entry of purchase orders in Tally"),
          bullet("Maintaining stock register and office files"),
          bullet("Handled petty cash of Rs 40,000 a month"),
          bullet("Coordinate with vendors for timely delivery"),
          heading("EDUCATION"),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [row("Course", "Board / University", "Year", "Percentage"), row("B.A.", "University of Lucknow", "2018", "61%"), row("Intermediate", "UP Board", "2015", "68%"), row("High School", "UP Board", "2013", "71%")],
          }),
          heading("SKILLS"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row("Computer", "MS Word, MS Excel, Tally, Internet"), row("Typing", "English 40 wpm, Hindi 30 wpm")] }),
          heading("PERSONAL DETAILS"),
          new Paragraph("Father's Name: Shri Mohan Lal Yadav"),
          new Paragraph("Date of Birth: 05/08/1997"),
        ],
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(document));
}

export const readDesigner = async () => readPdf(pdfjs as never, await designerPdf(), "resume final (2).pdf");
export const readStudent = async () => readPdf(pdfjs as never, await studentPdf(), "Sample résumé");
export const readOffice = async () => readDocx(mammoth as never, JSZip as never, await officeDocx(), "Ramesh Kumar Yadav.docx");
