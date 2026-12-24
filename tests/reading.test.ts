import { Document, Packer, Paragraph, Table, TableCell, TableRow } from "docx";
import JSZip from "jszip";
import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import { layoutPage, type Fragment } from "@/lib/documents/layout";
import { readDocx, readPlainText, type ReadDocument } from "@/lib/documents/read-document";
import { buildSheet } from "@/lib/sheet/build";
import { reviewOf } from "./helpers";

/** Files that many people have and that are easy to read wrongly. The numbers are where a browser puts the words: x, right edge, y, size. */
type Row = [x: number, right: number, y: number, size: number, text: string];

function pdf(rows: Row[]): ReadDocument {
  const fragments = rows.map(([x, right, y, size, text]): Fragment => ({ text, x, y, width: right - x, size, bold: false }));
  const { lines, columns } = layoutPage(fragments, 1, 595);
  const plain = readPlainText("x");
  return { ...plain, kind: "pdf", lines, text: lines.map((line) => line.text).join("\n"), signals: { ...plain.signals, multiColumn: columns === 2 } };
}

const linesOf = (document: ReadDocument) => buildSheet(document).blocks.map(({ role, text }) => `${role}: ${text}`);

const NURSE: Row[] = [
  [45, 174, 61, 18, "Leela Thomas"],
  [45, 105, 103, 12, "Summary"],
  [45, 531, 118, 11, "Registered nurse with 5 years in intensive care. BLS and ACLS certified. Comfortable with ventilated"],
  [45, 231, 130, 11, "patients and electronic health records."],
  [45, 127, 156, 12, "Work history"],
  [45, 416, 172, 11, "Staff Nurse, ICU, St. Brigid Medical Centre, Kochi — April 2021 to present"],
  [61, 414, 185, 11, "Care for 2 to 3 ventilated patients per shift in a 24 bed intensive care unit"],
  [61, 452, 197, 11, "Introduced a turning chart that lowered pressure injuries from 9 to 3 per quarter"],
  [61, 435, 209, 11, "Train newly joined nurses in infection control and medication administration"],
  [45, 448, 227, 11, "Staff Nurse, Medical Ward, Periyar Hospital, Aluva — July 2019 to March 2021"],
  [61, 411, 241, 11, "Gave medication and monitored vital signs for up to 12 patients per shift"],
];

const SENIOR: Row[] = [
  [17, 91, 44, 21, "Marcus"], [17, 107, 62, 21, "Oyelaran"], [17, 127, 85, 10.5, "Staff Backend Engineer"],
  [17, 75, 108, 11, "CONTACT"], [17, 133, 126, 10.5, "✉ marcus@example.org"], [17, 75, 153, 10.5, "⌂ Leeds, UK"],
  [17, 60, 177, 11, "SKILLS"], [17, 66, 195, 10.5, "Go •••••"], [17, 108, 209, 10.5, "PostgreSQL ••••○"], [17, 62, 247, 10.5, "Terraform"],
  [198, 251, 44, 11, "PROFILE"],
  [198, 569, 62, 10.5, "Backend engineer with 11 years of experience building payment systems. Led a"], [198, 245, 74, 10.5, "team of 8."],
  [198, 277, 97, 11, "EXPERIENCE"],
  [198, 365, 113, 10.5, "Staff Engineer, Larkfield Payments"], [198, 284, 126, 10.5, "03/2021 – Present"],
  [212, 563, 141, 10.5, "Cut settlement delay from 26 hours to 40 minutes by replacing nightly batch"], [212, 482, 153, 10.5, "jobs with a Kafka stream handling 3.2 million events a day"],
  [212, 561, 165, 10.5, "Lead migration of 41 services to Kubernetes, reducing hosting cost by 34%"], [212, 484, 177, 10.5, "Mentor 5 engineers, two of whom were promoted to senior"],
  [198, 408, 195, 10.5, "Senior Software Engineer, Northmoor Bank"], [198, 304, 209, 10.5, "June 2016 – Feb 2021"],
  [212, 441, 247, 10.5, "Various duties including code reviews and on-call"],
  [198, 373, 265, 10.5, "Software Developer, Pennine Digital"], [198, 257, 279, 10.5, "2014 – 2015"],
  [212, 452, 289, 10.5, "Built REST APIs in Java for a hotel booking product"],
  [198, 270, 316, 11, "EDUCATION"], [198, 478, 332, 10.5, "BSc Computer Science, University of Bradford, 2010 – 2013"],
];

describe("a PDF that was printed from a website", () => {
  it("gets the bullets back that the browser had only drawn", () => {
    expect(linesOf(pdf(NURSE)).slice(3)).toEqual([
      "heading: Work history",
      "entry: Staff Nurse, ICU, St. Brigid Medical Centre, Kochi",
      "dates: April 2021 to present",
      "bullet: Care for 2 to 3 ventilated patients per shift in a 24 bed intensive care unit",
      "bullet: Introduced a turning chart that lowered pressure injuries from 9 to 3 per quarter",
      "bullet: Train newly joined nurses in infection control and medication administration",
      "entry: Staff Nurse, Medical Ward, Periyar Hospital, Aluva",
      "dates: July 2019 to March 2021",
      "bullet: Gave medication and monitored vital signs for up to 12 patients per shift",
    ]);
  });

  it("keeps the headline, the headings and the jobs of a page with two columns in their places", () => {
    const { sheet, result } = reviewOf(pdf(SENIOR));
    expect(sheet.blocks.map(({ role, text }) => `${role}: ${text}`)).toEqual([
      "name: Marcus Oyelaran",
      "title: Staff Backend Engineer",
      "contact: marcus@example.org",
      "contact: Leeds, UK",
      "heading: PROFILE",
      "text: Backend engineer with 11 years of experience building payment systems. Led a team of 8.",
      "heading: EXPERIENCE",
      "entry: Staff Engineer, Larkfield Payments",
      "dates: 03/2021 – Present",
      "bullet: Cut settlement delay from 26 hours to 40 minutes by replacing nightly batch jobs with a Kafka stream handling 3.2 million events a day",
      "bullet: Lead migration of 41 services to Kubernetes, reducing hosting cost by 34%",
      "bullet: Mentor 5 engineers, two of whom were promoted to senior",
      "entry: Senior Software Engineer, Northmoor Bank",
      "dates: June 2016 – Feb 2021",
      "bullet: Various duties including code reviews and on-call",
      "entry: Software Developer, Pennine Digital",
      "dates: 2014 – 2015",
      "bullet: Built REST APIs in Java for a hotel booking product",
      "heading: EDUCATION",
      "entry: BSc Computer Science, University of Bradford",
      "dates: 2010 – 2013",
      "heading: SKILLS",
      "text: Go, PostgreSQL, Terraform",
    ]);
    expect(result.marks.filter(({ quote }) => quote?.startsWith("Various"))).toMatchObject([{ rule: "weak-opening", question: expect.stringMatching(/\?/) }]);
  });

  it("joins a web address that was broken at the end of a line", () => {
    const [, first, second] = linesOf(pdf([
      [200, 396, 60, 20, "Ananya Reddy Kolluri"],
      [45, 551, 82, 11, "Vijayawada, Andhra Pradesh | +91 90000 12345 | ananya.kolluri@example.com | linkedin.com/in/ananya-kolluri-"],
      [210, 386, 95, 11, "example | github.com/ananya-example"],
    ]));
    expect(first).toBe("contact: Vijayawada, Andhra Pradesh | +91 90000 12345 | ananya.kolluri@example.com | linkedin.com/in/ananya-kolluri-example");
    expect(second).toBe("contact: github.com/ananya-example");
    const [, address] = linesOf(pdf([[17, 131, 46, 24, "Rohan Mehta"], [17, 133, 67, 9.5, "www.linkedin.com/in/rohan-"], [17, 127, 79, 9.5, "mehta-example (LinkedIn)"]]));
    expect(address).toBe("contact: www.linkedin.com/in/rohan-mehta-example (LinkedIn)");
    // This address is complete, so the place below it stays a line of its own.
    expect(linesOf(pdf([[17, 131, 46, 24, "Rohan Mehta"], [17, 133, 67, 9.5, "https://rohan.example.dev/"], [17, 127, 79, 9.5, "Ahmedabad, India"]]))).toHaveLength(3);
  });
});

describe("a table of marks", () => {
  const MARKS = ["entry: B.Tech (CSE)", "dates: 2022 - 2026", "detail: Krishna Valley Institute of Technology, 8.1 CGPA", "entry: Intermediate (MPC)", "dates: 2022", "detail: Sri Vidya Junior College, 94%"];

  it("becomes one entry for each row of a PDF, also when a name takes two lines in its cell", () => {
    const sheet = linesOf(pdf([
      [45, 174, 61, 18, "Ananya Kolluri"],
      [45, 104, 179, 12, "EDUCATION"],
      [95, 128, 200, 10, "Degree"], [240, 279, 200, 10, "Institute"], [396, 416, 200, 10, "Year"], [480, 507, 200, 10, "Score"],
      [49, 110, 220, 10, "B.Tech (CSE)"], [172, 300, 220, 10, "Krishna Valley Institute of"], [380, 431, 220, 10, "2022 - 2026"], [470, 484, 220, 10, "8.1 CGPA"],
      [172, 226, 232, 10, "Technology"],
      [49, 133, 251, 10, "Intermediate (MPC)"], [172, 290, 251, 10, "Sri Vidya Junior College"], [380, 402, 251, 10, "2022"], [470, 490, 251, 10, "94%"],
    ]));
    expect(sheet.slice(2)).toEqual(MARKS);
  });

  it("is read the same way from Word, and a bare number keeps the name of its column", async () => {
    const row = (...cells: string[]) => new TableRow({ children: cells.map((text) => new TableCell({ children: [new Paragraph(text)] })) });
    const table = new Table({
      rows: [
        row("S.No", "Name of the Course", "Institution", "Year of Passing", "Percentage / CGPA"),
        row("1", "B.Tech (CSE)", "Krishna Valley Institute of Technology", "2022 - 2026", "8.1"),
        row("2", "Intermediate (MPC)", "Sri Vidya Junior College", "2022", "94"),
      ],
    });
    const file = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph("Ananya Kolluri"), new Paragraph("EDUCATION"), table] }] }));
    expect(linesOf(await readDocx(mammoth as never, JSZip as never, new Uint8Array(file), "marks.docx")).slice(2)).toEqual(MARKS);
  });
});
