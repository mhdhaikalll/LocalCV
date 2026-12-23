import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { applyPack, setLanguage } from "@/lib/disciplines";
import { buildExample, EXAMPLES } from "@/lib/examples";
import { readImportFile, workspaceFromFound } from "@/lib/import/import-file";
import * as model from "@/lib/model";
import type { DisciplineId, ResolvedResume, Workspace } from "@/lib/model";
import { chooseTemplate, entryText, layoutResume, TEMPLATE_LIST } from "@/lib/render";
import { createEmptyCoverLetter } from "@/lib/schema/cover-letter";
import { letterDocx, packDocx, resumeDocx, type DocxPart } from ".";

const PHOTO = { data: new Uint8Array([137, 80, 78, 71]), sizePt: 76 };
const FIELDS = Object.keys({ it: 0, hr: 0, accounting: 0, marketing: 0, engineering: 0, general: 0 }) as DisciplineId[];

const resolve = (ws: Workspace): ResolvedResume => model.resolveResume(ws.profile, ws.resumes[0]);
const part = (parts: DocxPart[], path: string) => parts.find((p) => p.path === path)!.content as string;
const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");

function example(field: DisciplineId, change?: (ws: Workspace, resume: model.Resume) => void): Workspace {
  const ws = buildExample(field);
  change?.(ws, ws.resumes[0]);
  return ws;
}

/** Text of each paragraph, in order. */
function paragraphs(parts: DocxPart[]): string[] {
  const doc = parse(part(parts, "word/document.xml"));
  return [...doc.getElementsByTagName("w:p")].map((p) =>
    [...p.getElementsByTagName("*")]
      .map((node) => (node.tagName === "w:t" ? node.textContent : node.tagName === "w:tab" && node.parentElement?.tagName === "w:r" ? "\t" : ""))
      .join(""),
  );
}

/** Everything the page prints, as a set of texts to look for. */
function printed(resume: ResolvedResume): string[] {
  const { sections, dateFormat, language } = layoutResume(resume);
  const plain = model.toPlain;
  return sections.flatMap(({ pieces }) =>
    pieces.flatMap((piece) => {
      switch (piece.kind) {
        case "heading": return [piece.title];
        case "text": return [plain(piece.item.text)];
        case "point": return [plain(piece.point.text)];
        case "entry": {
          const text = entryText(piece.entry, piece.style, dateFormat, language);
          return [plain(text.heading?.text ?? []), plain(text.subheading?.text ?? []), text.dates, text.below, ...text.facts, plain(piece.entry.summary)];
        }
        case "skills": return piece.groups.flatMap((g) => [g.title, ...g.skills.map((s) => s.text)]);
        case "credential": return [piece.item.name, piece.item.issuer, piece.item.note];
        case "list": return piece.items.map((item) => item.text);
        case "references": return piece.items.flatMap((r) => [r.name, r.role, r.company, r.email, r.phone]);
      }
    }),
  ).filter(Boolean);
}

/** What Word needs to open a file without offering to repair it. */
function expectSound(parts: DocxPart[]) {
  for (const { path, content } of parts) {
    if (typeof content !== "string") continue;
    expect(parse(content).getElementsByTagName("parsererror").length, path).toBe(0);
  }
  const doc = parse(part(parts, "word/document.xml"));
  const ids = (tag: string, attribute: string, file: string) =>
    new Set([...parse(part(parts, file)).getElementsByTagName(tag)].map((n) => n.getAttribute(attribute)));
  const used = (tag: string, attribute: string) =>
    [...doc.getElementsByTagName(tag)].map((node) => node.getAttribute(attribute));
  const relationships = ids("Relationship", "Id", "word/_rels/document.xml.rels");
  for (const id of [...used("w:hyperlink", "r:id"), ...used("a:blip", "r:embed")]) expect(relationships).toContain(id);
  const lists = ids("w:num", "w:numId", "word/numbering.xml");
  for (const id of used("w:numId", "w:val")) expect(lists).toContain(id);
  const styles = ids("w:style", "w:styleId", "word/styles.xml");
  for (const id of used("w:pStyle", "w:val")) expect(styles).toContain(id);
  // Every cell, and the page itself, ends with a paragraph.
  for (const cell of doc.getElementsByTagName("w:tc")) expect(cell.lastElementChild!.tagName).toBe("w:p");
  expect([...doc.getElementsByTagName("w:body")[0].children].at(-2)!.tagName).toBe("w:p");
  for (const node of doc.getElementsByTagName("w:tbl")) expect(node.nextElementSibling!.tagName).not.toBe("w:sectPr");
}

describe.each(TEMPLATE_LIST.map(({ id }) => id))("%s as Word", (id) => {
  it.each(FIELDS)("%s: is sound and has everything the page has", (field) => {
    const resume = resolve(example(field, (ws, { id: resumeId }) => chooseTemplate(ws, resumeId, id)));
    const parts = resumeDocx(resume, PHOTO);
    expectSound(parts);
    const all = paragraphs(parts).join("\n");
    for (const text of [resume.contact.name, resume.contact.email, ...printed(resume)]) expect(all).toContain(text);
  });
});

describe("style", () => {
  const xmlOf = (ws: Workspace) => part(resumeDocx(resolve(ws)), "word/document.xml");

  it("starts numbering again for each job", () => {
    const parts = resumeDocx(resolve(example("it", (_, r) => (r.design.allSections = { bullet: "number" }))));
    expectSound(parts);
    const doc = parse(part(parts, "word/document.xml"));
    const lists = [...doc.getElementsByTagName("w:numId")].map((n) => n.getAttribute("w:val"));
    // Two jobs of 4 and 2 points, and a project of 1.
    expect(lists.map((list) => lists.indexOf(list))).toEqual([0, 0, 0, 0, 4, 4, 6]);
  });

  it("counts on past a point without a number, as the page does", () => {
    const ws = example("it", (_, r) => (r.design.allSections = { bullet: "number" }));
    ws.resumes[0].design.points["example-experience-1-point-2"] = { bullet: "disc" };
    const numbering = part(resumeDocx(resolve(ws)), "word/numbering.xml");
    expect(numbering).toContain('<w:startOverride w:val="3"/>');
  });

  it("keeps bold, italic, underline and safe links, and drops unsafe ones", () => {
    const ws = example("it");
    ws.resumes[0].overrides["example-summary-1"] = [
      { text: "Bold", bold: true }, { text: " it ", italic: true, underline: true },
      { text: "site", href: "https://example.com/?a=1&b=2" }, { text: "bad", href: "javascript:alert(1)" },
    ];
    const parts = resumeDocx(resolve(ws));
    expectSound(parts);
    const xml = part(parts, "word/document.xml");
    expect(xml).toContain('<w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Bold</w:t>');
    expect(xml).toContain('<w:i/><w:u w:val="single"/>');
    const links = part(parts, "word/_rels/document.xml.rels");
    expect(links).toContain("https://example.com/?a=1&amp;b=2");
    expect(links).not.toContain("javascript");
    expect(xml).toContain("bad");
  });

  it("survives characters XML cannot hold", () => {
    const ws = example("hr");
    ws.profile.contact.name = 'A\u0000\u000b "& <b>\ud800 \u{1f600}';
    const parts = resumeDocx(resolve(ws));
    expectSound(parts);
    expect(paragraphs(parts)[0]).toBe('A "& <b> \u{1f600}');
  });

  it("starts a page where the user asked for one, and only there", () => {
    const ws = example("it");
    expect(xmlOf(ws)).not.toContain("pageBreakBefore");
    ws.resumes[0].design.entries["example-experience-2"] = { startOnNewPage: true };
    expect(xmlOf(ws).match(/pageBreakBefore/g)).toHaveLength(1);
  });

  it("uses the paper, margins and a font Word has", () => {
    const parts = resumeDocx(resolve(example("it", (_, r) => {
      Object.assign(r.design, { pageSize: "Letter", margins: 40, marginY: 50 });
    })));
    expect(part(parts, "word/document.xml")).toContain('<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1000" w:right="800"');
    expect(part(parts, "word/styles.xml")).toContain('w:ascii="Arial"');
    expect(part(parts, "word/styles.xml")).not.toContain("Inter");
  });

  it("puts dates on their own line in a narrow column", () => {
    const ws = example("engineering", (w, r) => chooseTemplate(w, r.id, "two-column"));
    expect(paragraphs(resumeDocx(resolve(ws)))).toContain("2014 – 2018");
  });

  it("lets two columns start on the first page, however long they are", () => {
    const ws = example("engineering", (w, r) => chooseTemplate(w, r.id, "two-column"));
    const doc = parse(part(resumeDocx(resolve(ws)), "word/document.xml"));
    const cells = [...doc.getElementsByTagName("w:tc")];
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      const [first, second] = [...cell.getElementsByTagName("w:p")].map((p) => p.getElementsByTagName("w:keepNext")[0]);
      expect(first.getAttribute("w:val")).toBe("0");
      expect(second?.getAttribute("w:val") ?? null).toBeNull();
    }
    expect(cells[1].getElementsByTagName("w:keepNext").length).toBeGreaterThan(5);
  });

  it("holds nothing about a resume with nothing in it", () => {
    const ws = model.createWorkspace();
    const parts = resumeDocx(resolve(ws));
    expectSound(parts);
    expect(paragraphs(parts)).toEqual(["Your Name", ""]);
  });
});

describe("the letter", () => {
  it("has every part in order, on the same letterhead", () => {
    const letter = {
      ...createEmptyCoverLetter(), date: "2026-12-23", subject: "Accountant", greeting: "Dear Puan Contoh,",
      paragraphs: ["First.\nSecond line.", "  ", "Third."], signOff: "Yours sincerely,",
    };
    letter.recipient = { ...letter.recipient, name: "Puan Contoh", address: "Contoh Foods\nShah Alam" };
    const parts = letterDocx(letter, resolve(example("accounting")));
    expectSound(parts);
    expect(paragraphs(parts).slice(3)).toEqual([
      "23 December 2026", "Puan Contoh", "Contoh Foods", "Shah Alam", "Accountant", "Dear Puan Contoh,",
      "First.Second line.", "Third.", "Yours sincerely,", EXAMPLES.accounting.name,
    ]);
  });
});

describe("a Word file read back by the importer", () => {
  const facts = ({ contact, sections }: model.Profile) => ({
    contact: [contact.name, contact.email, contact.phone, contact.location],
    entries: sections.flatMap((s) =>
      s.kind === "entries"
        ? s.items.map((e) => [
            s.role, model.toPlain(e.title), e.organisation, e.location, e.start?.year, e.start?.month, e.end?.year, e.current,
            ...e.fields.filter((f) => f.value).map((f) => `${f.key}=${f.value}`), ...e.points.map((p) => model.toPlain(p.text)),
          ].join(" | "))
        : [],
    ).sort(),
  });

  const readBack = async (ws: Workspace) => {
    const bytes = await packDocx(resumeDocx(resolve(ws)));
    expect(Object.keys((await JSZip.loadAsync(bytes)).files)[0]).toBe("[Content_Types].xml");
    const read = await readImportFile(new File([bytes], "resume.docx"));
    if (read.exact) throw new Error("not a backup");
    return workspaceFromFound(read.found, ws.resumes[0]);
  };

  it.each(FIELDS)("%s: finds the same jobs, dates, facts and points", async (field) => {
    const ws = example(field);
    expect(facts((await readBack(ws)).profile)).toEqual(facts(ws.profile));
  });

  it("knows its Malay headings and labels", async () => {
    const ws = example("hr", (w, r) => {
      setLanguage(w, r.id, "ms");
      applyPack(w, r.id, { discipline: "hr", track: "payroll", stage: "mid" });
      r.design.dateFormat = "month-year";
    });
    const back = await readBack(ws);
    expect(facts(back.profile)).toEqual(facts(ws.profile));
    expect(back.resumes[0].language).toBe("ms");
  });
});
