import { describe, expect, it } from "vitest";
import { toPlain, type SectionRole } from "@/lib/model";
import { makeBlock, type Block } from "./blocks";
import { readEntries } from "./entries";
import { headingRole } from "./headings";
import { recognise, readSection, type FoundSection } from "./recognise";
import { findDate, isPlace, splitPlace } from "./words";

/** "**bold**" is bold; two spaces or more stand for a wide gap. */
const block = (line: string, look: Partial<Block> = {}) =>
  makeBlock(
    line.replace(/ {2,}/g, "\t").split("**").map((text, i) => ({ text, bold: i % 2 === 1, italic: false })),
    { size: 10, ...look },
  )!;
const blocks = (...lines: string[]) => lines.map((line) => block(line));

const entries = (role: SectionRole, lines: string[], fixes = {}) =>
  readEntries(blocks(...lines), role, fixes).map(({ entry }) =>
    [toPlain(entry.title), entry.organisation, entry.location, entry.start?.text ?? "", entry.current ? "now" : (entry.end?.text ?? ""), entry.points.length].join(" | "),
  );

const section = (role: SectionRole, ...lines: string[]) =>
  readSection({ id: "s", role, title: "", blocks: blocks(...lines) } satisfies FoundSection)!;

describe("dates", () => {
  it.each([
    ["Mar 2021 – Present", "Mar 2021", undefined, true],
    ["01/2013 to 07/2018", "01/2013", "07/2018", false],
    ["Jun – Sep 2017", "Jun 2017", "Sep 2017", false],
    ["Mac 2021 hingga Kini", "Mac 2021", undefined, true],
    ["Since Aug 2019", "Aug 2019", undefined, true],
    ["Oct 2022 – Expected Aug 2025", "Oct 2022", "Expected Aug 2025", false],
    ["2016-2018", "2016", "2018", false],
  ])("%s", (text, start, end, current) => {
    expect(findDate(text)).toMatchObject({ start: { text: start, year: expect.any(Number) }, current, rest: "" });
    expect(findDate(text)!.end?.text).toBe(end);
  });

  it("leaves the text around it whole", () => {
    expect(findDate("Teratai Holdings 1\tJan 2023 – Dec 2023")?.rest).toBe("Teratai Holdings 1");
    expect(findDate("ACCA (2018)")).toMatchObject({ rest: "ACCA", end: { year: 2018 } });
  });

  it("does not date a sentence", () => {
    expect(findDate("Audited the 2019 accounts of two groups")).toBeNull();
    expect(findDate("Won a national award in 2019")).toBeNull();
    expect(findDate("Called 012-2015 6789")).toBeNull();
  });
});

describe("places", () => {
  it("are told from employers", () => {
    expect(isPlace("Shah Alam, Selangor", false)).toBe(true);
    expect(isPlace("Austin, TX", false)).toBe(true);
    expect(isPlace("Grab, Penang", false)).toBe(false);
    expect(splitPlace("Kedai Buku Seri, Ipoh, Perak")).toEqual({ rest: "Kedai Buku Seri", place: "Ipoh, Perak" });
    expect(splitPlace("Universiti Sains Malaysia")).toEqual({ rest: "Universiti Sains Malaysia", place: "" });
  });
});

describe("headings", () => {
  it.each([
    ["WORK EXPERIENCE", "experience"],
    ["Pengalaman Kerja", "experience"],
    ["Education & Training", "education"],
    ["Hobbies and Interests", "interests"],
    ["Professional Qualifications & Memberships", "certifications"],
  ])("%s", (text, role) => expect(headingRole(text)).toBe(role));

  it("are not taken from sentences", () => {
    expect(headingRole("Experience with SAP")).toBeUndefined();
  });
});

describe("jobs", () => {
  const points = ["• Did one thing", "• Did another"];
  it.each([
    ["role and dates, then employer", ["**Accountant**  2019 – 2021", "Acme Sdn Bhd, Ipoh", ...points, "**Clerk**  2017 – 2019", "Bakti, Ipoh", ...points]],
    ["employer and dates, then role", ["**Acme Sdn Bhd**  2019 – 2021", "Accountant  Ipoh", ...points, "**Bakti**  2017 – 2019", "Clerk  Ipoh", ...points]],
    ["one line", ["Accountant | Acme Sdn Bhd | Ipoh | 2019 – 2021", ...points, "Clerk | Bakti | Ipoh | 2017 – 2019", ...points]],
    ["dates on the third line", ["Accountant", "Acme Sdn Bhd, Ipoh", "2019 – 2021", ...points, "Clerk", "Bakti, Ipoh", "2017 – 2019", ...points]],
    ["dates first", ["2019 – 2021", "**Accountant**", "Acme Sdn Bhd, Ipoh", ...points, "2017 – 2019", "**Clerk**", "Bakti, Ipoh", ...points]],
    ["'at'", ["Accountant at Acme Sdn Bhd, Ipoh  2019 – 2021", ...points, "Clerk at Bakti, Ipoh  2017 – 2019", ...points]],
  ])("%s", (_, lines) => {
    expect(entries("experience", lines)).toEqual([
      "Accountant | Acme Sdn Bhd | Ipoh | 2019 | 2021 | 2",
      "Clerk | Bakti | Ipoh | 2017 | 2019 | 2",
    ]);
  });

  it("several roles at one employer all name it", () => {
    expect(
      entries("experience", ["**Acme Berhad  2016 – Present**", "Manager  2021 – Present", ...points, "Executive  2016 – 2020", ...points, "**Bakti  2014 – 2016**", "Clerk  2014 – 2016", ...points]),
    ).toEqual(["Manager | Acme Berhad |  | 2021 | now | 2", "Executive | Acme Berhad |  | 2016 | 2020 | 2", "Clerk | Bakti |  | 2014 | 2016 | 2"]);
  });

  it("can be joined, split and swapped by hand", () => {
    const lines = ["Accountant  2019 – 2021", "Acme Sdn Bhd", "• Did one thing", "Clerk  2017 – 2019", "Bakti"];
    expect(entries("experience", lines)).toHaveLength(2);
    // Joined: the lines of the second become points, so no text is lost.
    expect(entries("experience", lines, { starts: [0] })).toEqual(["Accountant | Acme Sdn Bhd |  | 2019 | 2021 | 3"]);
    expect(entries("experience", lines, { starts: [0, 2, 3] })).toHaveLength(3);
    expect(entries("experience", lines, { swapped: [3] })[1]).toBe("Bakti | Clerk |  | 2017 | 2019 | 0");
  });

  it("facts under the heading go to the fields the editor has", () => {
    const [{ entry }] = readEntries(blocks("BSc Computer Science  2019 – 2023", "Universiti Contoh", "CGPA: 3.65 / 4.00"), "education");
    expect(entry.fields).toEqual([{ key: "cgpa", label: "CGPA", value: "3.65 / 4.00" }]);
  });
});

describe("other sections", () => {
  it("skills keep their groups, and brackets stay whole", () => {
    const { items } = section("skills", "Tools: SAP, Excel (pivot tables, macros)", "**Languages** Go, Python");
    expect(items).toMatchObject([
      { title: "Tools", skills: [{ text: "SAP" }, { text: "Excel (pivot tables, macros)" }] },
      { title: "Languages", skills: [{ text: "Go" }, { text: "Python" }] },
    ]);
  });

  it("a list of awards is one entry each", () => {
    expect(entries("awards", ["• Team of the Year, 2022", "• Dean's List"])).toEqual(["Team of the Year |  |  |  | 2022 | 0", "Dean's List |  |  |  |  | 0"]);
  });

  it("two referees side by side are two people", () => {
    const { items } = section("references", "Aminah Contoh  Lee Contoh", "Director, Acme  Partner, Bakti", "a@example.com  l@example.com");
    expect(items).toMatchObject([
      { name: "Aminah Contoh", role: "Director", company: "Acme", email: "a@example.com" },
      { name: "Lee Contoh", role: "Partner", company: "Bakti", email: "l@example.com" },
    ]);
  });
});

describe("a whole file", () => {
  it("does not take a bold course or a group of skills for a heading", () => {
    const read = recognise([
      [
        block("**Aina Contoh**", { size: 18 }), block("aina@example.com"),
        block("**EDUCATION**", { size: 12, gap: 1 }), block("**STPM**"), block("SMK Contoh, 2012"),
        block("**SKILLS**", { size: 12, gap: 1 }), block("**Languages**"), block("Go, Python"),
      ],
    ]);
    expect(read.sections.map(({ role }) => role)).toEqual(["education", "skills"]);
    expect(read.leftover).toEqual([]);
  });

  it("reads a letter-spaced name and heading", () => {
    expect(block("F a r a h C o n t o h").text).toBe("Farah Contoh");
  });
});
