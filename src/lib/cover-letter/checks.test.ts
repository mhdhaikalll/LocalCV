import { describe, expect, it } from "vitest";
import { buildTailoredExample } from "@/lib/examples";
import { getResume, resolveResume } from "@/lib/model";
import { createEmptyCoverLetter, type CoverLetter } from "@/lib/schema/cover-letter";
import { checkLetter, namesRole, unsupportedNumbers, type LetterCheck } from ".";

const workspace = buildTailoredExample("accounting");
const resume = resolveResume(workspace.profile, getResume(workspace, workspace.activeResumeId)!);
const JOB = { company: "Contoh Foods", jobTitle: "Assistant Finance Manager" };

const FILLER = "I close on time and explain what the numbers mean to the people who use them. ";
const good: CoverLetter = {
  ...createEmptyCoverLetter(),
  subject: "Application for Assistant Finance Manager",
  greeting: "Dear Ms Chen,",
  paragraphs: ["The Assistant Finance Manager role at Contoh Foods fits me.", FILLER.repeat(15).trim()],
};

const failures = (patch: Partial<CoverLetter>, job = JOB, pages?: number) =>
  checkLetter({ ...good, ...patch }, resume, job, pages)
    .filter((check) => !check.passed)
    .map((check) => check.id);

describe("the letter checks", () => {
  it("all pass for a good letter", () => {
    expect(failures({}, JOB, 1)).toEqual([]);
  });

  it.each<[LetterCheck["id"], Partial<CoverLetter>]>([
    ["company", { paragraphs: ["The Assistant Finance Manager role fits me.", good.paragraphs[1]] }],
    ["role", { paragraphs: ["Contoh Foods fits me.", good.paragraphs[1]] }],
    ["length", { paragraphs: [good.paragraphs[0]] }],
    ["length", { paragraphs: [...good.paragraphs, good.paragraphs[1], good.paragraphs[1]] }],
    ["greeting", { greeting: "To whom it may concern," }],
    ["greeting", { greeting: "Dear Sir / Madam," }],
    ["greeting", { greeting: "" }],
    ["opening", { paragraphs: ["I am writing to apply.", ...good.paragraphs] }],
    ["claims", { paragraphs: [...good.paragraphs, "I saved RM3 million."] }],
    ["placeholders", { paragraphs: [...good.paragraphs, "I admire [Company]."] }],
    ["placeholders", { greeting: "Dear [Name]," }],
  ])("%s", (id, patch) => {
    expect(failures(patch)).toEqual([id]);
  });

  it("asks for the job when there is none, and for one page once measured", () => {
    expect(failures({}, { company: "", jobTitle: "" })).toEqual(["company", "role"]);
    expect(failures({}, JOB, 2)).toEqual(["page"]);
  });
});

describe("numbers in a letter", () => {
  const missing = (text: string, names?: string) => unsupportedNumbers({ paragraphs: [text] }, resume, names);
  it("are known when they are anywhere on the resume or in the job's name", () => {
    expect(missing("RM210,000 in 2020, 4% and RM80 million.")).toEqual([]);
    expect(missing("I like 7-Eleven.", "7-Eleven")).toEqual([]);
    expect(missing("Up 87%, 87% and 1234.")).toEqual(["87", "1234"]);
  });
  it("do not count the phone number as a fact", () => {
    expect(missing("I served 0000 people.")).toEqual(["0000"]);
  });
});

describe("naming the role", () => {
  it("allows light rewording and another order", () => {
    expect(namesRole("My backend engineering work as a senior.", "Senior Backend Engineer")).toBe(true);
    expect(namesRole("A manager for finance, assistant for now.", "Assistant Finance Manager")).toBe(true);
    expect(namesRole("Graphic designer", "Assistant Finance Manager")).toBe(false);
  });
});
