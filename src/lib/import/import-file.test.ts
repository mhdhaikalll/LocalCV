import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildExample } from "@/lib/examples";
import {
  createWorkspace,
  isBlankWorkspace,
  resolveResume,
  serializeBackup,
  setHidden,
  toPlain,
  type Resume,
} from "@/lib/model";
import { readImportFile, workspaceFromFound } from "./import-file";

const current = (discipline: Resume["discipline"]) => buildExample(discipline).resumes[0];

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

/** A Word file from paragraphs; "**bold**" and tabs are understood. */
async function docx(lines: string[]): Promise<File> {
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const run = (text: string, bold: boolean) =>
    `<w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}${text.split("\t").map((part) => `<w:t xml:space="preserve">${escape(part)}</w:t>`).join("<w:tab/>")}</w:r>`;
  const body = lines
    .map((line) => `<w:p>${line.split("**").map((part, i) => (part ? run(part, i % 2 === 1) : "")).join("")}</w:p>`)
    .join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document ${NS}><w:body>${body}</w:body></w:document>`);
  return new File([await zip.generateAsync({ type: "arraybuffer" })], "resume.docx");
}

const RESUME = [
  "**Aina Contoh**", "aina@example.com | 012-345 6789 | Ipoh, Perak",
  "**EDUCATION**", "**Universiti Contoh**\t2015 – 2019", "Bachelor of Accounting (Hons)", "CGPA: 3.70",
  "**EXPERIENCE**", "**Accountant**\tMar 2021 – Present", "Teratai Holdings Sdn Bhd, Ipoh", "• Closed the books in five days",
  "**Audit Associate**\t2019 – 2021", "Bakti & Partners", "• Audited 16 companies",
  "**HOBBY CORNER**", "Badminton",
];

async function found(lines: string[]) {
  const read = await readImportFile(await docx(lines));
  if (read.exact) throw new Error("not a backup");
  return read;
}

describe("a Word file", () => {
  it("becomes jobs, courses and points, in the field's order and look", async () => {
    const resume = current("accounting");
    resume.design.fontFamily = "Georgia";
    resume.design.sections = { "example-skills": { bullet: "dash" } };
    const { found: read, warnings } = await found(RESUME);
    const { profile, resumes } = workspaceFromFound(read, resume);
    expect(warnings).toEqual([]);
    expect(profile.contact).toMatchObject({ name: "Aina Contoh", email: "aina@example.com", phone: "012-345 6789", location: "Ipoh, Perak" });
    expect(resumes[0]).toMatchObject({ discipline: "accounting", stage: "mid" });
    expect(resumes[0].design).toMatchObject({ fontFamily: "Georgia", sections: {} });

    const { sections } = resolveResume(profile, resumes[0]);
    const roles = sections.map(({ role }) => role);
    expect(roles.indexOf("experience")).toBeLessThan(roles.indexOf("education"));
    const jobs = profile.sections.find(({ role }) => role === "experience")!;
    expect(jobs.kind === "entries" && jobs.items.map((job) => [toPlain(job.title), job.organisation, job.location, job.points.length])).toEqual([
      ["Accountant", "Teratai Holdings Sdn Bhd", "Ipoh", 1],
      ["Audit Associate", "Bakti & Partners", "", 1],
    ]);
  });

  it("keeps text that fits nowhere, out of print", async () => {
    const { found: read } = await found(["**Aina Contoh**", "aina@example.com", "Accountant", "Marital status: Single", ...RESUME.slice(2)]);
    expect(read.leftover).toEqual(["Marital status: Single"]);
    const { profile, resumes } = workspaceFromFound(read, current("general"));
    expect(JSON.stringify(profile)).toContain("Marital status: Single");
    expect(JSON.stringify(resolveResume(profile, resumes[0]).sections)).not.toContain("Marital status");
  });

  it("says what it could not find", async () => {
    const { warnings } = await found(["Something", "else entirely"]);
    expect(warnings.join(" ")).toMatch(/email.*Experience or Education/);
  });
});

describe("a file that cannot be read", () => {
  it.each([
    ["notes.txt", /cannot be read/],
    ["old.doc", /\.docx/],
    ["broken.docx", /could not be opened/],
    ["backup.json", /\w+ \w+/],
  ])("%s is explained", async (name, message) => {
    await expect(readImportFile(new File(["{"], name))).rejects.toThrow(message);
  });

  it("an empty Word file is explained", async () => {
    await expect(readImportFile(await docx([""]))).rejects.toThrow(/No text was found/);
  });
});

describe("a backup", () => {
  it("comes back exactly", async () => {
    const workspace = buildExample("hr");
    setHidden(workspace, workspace.activeResumeId, "example-experience-1-point-2", true);
    const read = await readImportFile(new File([serializeBackup(workspace)], "Backup.JSON"));
    expect(read).toEqual({ workspace, exact: true });
  });
});

describe("a blank workspace", () => {
  it("is one with nothing written in it", () => {
    const workspace = createWorkspace();
    expect(isBlankWorkspace(workspace)).toBe(true);
    workspace.profile.contact.phone = "0";
    expect(isBlankWorkspace(workspace)).toBe(false);
    expect(isBlankWorkspace(buildExample("general"))).toBe(false);
  });
});
