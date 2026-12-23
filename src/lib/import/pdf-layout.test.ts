import { describe, expect, it } from "vitest";
import { layoutPdf, type PdfItem, type PdfPage } from "./pdf-layout";

const WIDTH = 5;
/** Text at a place on the page, five points to a letter. */
const at = (x: number, y: number, text: string, more: Partial<PdfItem> = {}): PdfItem => ({
  text, x, y, width: text.length * WIDTH, size: 10, bold: false, italic: false, ...more,
});
const page = (...items: PdfItem[]): PdfPage => ({ items, links: [] });
const texts = (...pages: PdfPage[]) => layoutPdf(pages).map((column) => column.map(({ text }) => text));

describe("lines", () => {
  it("wrapped lines are joined, separate ones are not", () => {
    const full = "Led the move from spreadsheets to SAP and trained twelve colleagues so that";
    expect(texts(page(at(50, 700, "• "), at(60, 700, full), at(60, 688, "reporting was quicker."), at(50, 676, "• Closed the books")))).toEqual([
      [`${full} reporting was quicker.`, "Closed the books"],
    ]);
  });

  it("dates at the right edge stay on their line, behind a gap", () => {
    expect(texts(page(at(50, 700, "Accountant"), at(400, 700, "2019 – 2021"), at(50, 688, "Acme")))).toEqual([["Accountant\t2019 – 2021", "Acme"]]);
  });

  it("the file's own structure settles what belongs together", () => {
    const line = "Audited sixteen companies in trading, property and manufacturing over three";
    const parts = (a: string, b: string) => page(at(60, 700, line, { block: a, list: 1 }), at(60, 688, "Years of growth", { block: b, list: 1 }));
    expect(texts(parts("1", "1"))[0]).toHaveLength(1);
    expect(texts(parts("1", "2"))[0]).toHaveLength(2);
  });
});

describe("columns", () => {
  it("are read one after the other, under a full-width header", () => {
    const wide = "Aina Contoh, accountant, reachable on most days by telephone";
    expect(
      texts(page(at(50, 760, wide), at(50, 700, "SKILLS"), at(250, 700, "EXPERIENCE"), at(50, 688, "SAP"), at(250, 688, "Accountant at Acme"), at(50, 676, "Excel"), at(250, 676, "Closed the books"))),
    ).toEqual([[wide], ["SKILLS", "SAP", "Excel"], ["EXPERIENCE", "Accountant at Acme", "Closed the books"]]);
  });

  it("headings in the margin are not a column", () => {
    expect(
      texts(page(at(50, 700, "Experience"), at(200, 700, "Accountant at Acme"), at(200, 688, "Closed the books"), at(50, 650, "Education"), at(200, 650, "BSc Accounting"))),
    ).toEqual([["Experience", "Accountant at Acme", "Closed the books", "Education", "BSc Accounting"]]);
  });
});

describe("page edges", () => {
  const point = (n: number) => `J${n}P1 Prepared the monthly accounts for four entities with RM60 million revenue`;
  it("page numbers and repeated headers go, points never do", () => {
    const sheet = (n: number, ...items: PdfItem[]) => page(at(50, 800, "Aina Contoh"), ...items, at(50, 20, `Page ${n} of 2`));
    expect(texts(sheet(1, at(50, 700, point(1))), sheet(2, at(50, 700, point(2))))).toEqual([["Aina Contoh", `${point(1)} ${point(2)}`]]);
    expect(texts(page(at(50, 100, point(1))), page(at(50, 780, point(2))))).toEqual([[`${point(1)} ${point(2)}`]]);
  });
});
