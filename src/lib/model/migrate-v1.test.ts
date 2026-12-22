import { describe, expect, it } from "vitest";
import {
  createDefaultSettings,
  createEmptyCoverLetter,
  createEmptyDocument,
  sanitizeDocument,
} from "@/lib/schema";
import { LEGACY_STORAGE_PAYLOAD, LEGACY_STORED_DOCUMENT } from "@/lib/schema/legacy-payload.fixture";
import { buildSampleDocument } from "@/components/landing/sample";
import { visibleSections } from "@/lib/templates/style-context";
import { dateNeedsReview } from "./dates";
import { migrateV1, parseV1Storage, type V1State } from "./migrate-v1";
import { resolveResume } from "./resolve";
import { WorkspaceSchema, type Workspace } from "./schema";

/** Values that describe structure rather than something the user wrote. */
const STRUCTURAL = new Set(["id", "version", "sectionOrder", "sectionVisibility"]);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    if (value.trim()) out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, out));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (!STRUCTURAL.has(key)) collectStrings(item, out);
    }
  }
  return out;
}

/** Every string must survive, as often as it occurred. A range may be split. */
function lostStrings(before: unknown, after: Workspace): string[] {
  const available = collectStrings({ profile: after.profile });
  const take = (text: string) => {
    const index = available.indexOf(text);
    if (index === -1) return false;
    available.splice(index, 1);
    return true;
  };
  return collectStrings(before).filter(
    (text) => !take(text) && !(text.includes(" – ") && text.split(" – ").every(take)),
  );
}

/** Everything v1 can hold, plus values v1's own sanitizer throws away. */
const MESSY_DOCUMENT = {
  version: 1,
  contact: {
    name: "Nur Aina", headline: "HR Executive", email: "half-typed@", phone: "012-345 6789",
    location: "Penang", website: "not a url", linkedin: "linkedin.com/in/aina",
    github: "https://github.com/aina", photo: "data:image/png;base64,AAAA",
    photoZoom: 2, photoOffsetX: 10, photoOffsetY: -500,
  },
  summary: "HR & payroll.\nSecond line with <tags>.",
  experience: [
    {
      id: "x1", role: "HR Executive", company: "ABC Sdn Bhd", location: "Penang",
      startDate: "Mac 2021", endDate: "Dis 2022", isCurrent: true,
      bullets: ["Ran payroll for 300 staff", "", "Ran payroll for 300 staff", "  padded  "],
    },
    { id: "x1", role: "Intern", company: "XYZ", startDate: "mid-2019", endDate: "present", bullets: [] },
  ],
  education: [
    { id: "e1", school: "USM", degree: "BA", field: "Management", cgpa: "3.5/4.0", startDate: 2016, endDate: "2019", bullets: ["Dean's list"] },
  ],
  projects: [{ id: "p1", name: "HRIS move", description: "Moved to Workday", link: "example.com/x", bullets: ["Cut errors 40%"] }],
  skills: [{ id: "s1", category: "Systems", items: ["Workday", "SAP"] }, { id: "s2", category: "Empty", items: [] }],
  certifications: [{ id: "c1", name: "CIPD", issuer: "CIPD", date: "2020", link: "https://v.example.com" }],
  extracurriculars: [
    { id: "a1", organization: "Red Crescent", role: "Lead", date: "2017 – 2018", bullets: ["Trained 20"] },
    { id: "a2", name: "Debate Club", startDate: "2015", endDate: "2016", bullets: [] },
  ],
  additional: { heading: "Volunteer Work", entries: [{ id: "d1", title: "Mentor", subtitle: "NGO", date: "every summer", bullets: ["Weekly"] }] },
  references: [
    { id: "r1", name: "Ref One", role: "Manager", company: "ABC", email: "one@example.com" },
    { id: "r2", name: "Ref Two", email: "bad email" },
    { id: "r3", name: "Ref Three" },
  ],
  languages: ["Malay", "English"],
  interests: ["Hiking"],
  sectionOrder: ["skills", "bogus", "summary", "skills"],
  sectionVisibility: { interests: false },
};

const FIXTURES: Record<string, unknown> = {
  "stored v1 document": LEGACY_STORED_DOCUMENT,
  "landing sample": buildSampleDocument(),
  "messy document": MESSY_DOCUMENT,
  "empty document": createEmptyDocument(),
};

describe("migrateV1", () => {
  for (const [name, document] of Object.entries(FIXTURES)) {
    it(`loses no text: ${name}`, () => {
      const copy = structuredClone(document);
      const workspace = migrateV1({ document });
      expect(lostStrings(document, workspace)).toEqual([]);
      expect(WorkspaceSchema.safeParse(workspace).success).toBe(true);
      expect(document).toEqual(copy);
    });

    it(`prints the same sections in the same order: ${name}`, () => {
      const { profile, resumes } = migrateV1({ document });
      const v1Roles = visibleSections(sanitizeDocument(document)).map(
        (id) => ({ extracurriculars: "activities", additional: "additional" })[id] ?? id,
      );
      const additional = profile.sections.find((s) => ["awards", "activities", "custom"].includes(s.role) && s.title !== "Extracurricular Activities");
      const v2Roles = resolveResume(profile, resumes[0]).sections.map((s) =>
        s.id === additional?.id ? "additional" : s.role,
      );
      expect(v2Roles).toEqual(v1Roles);
    });
  }

  it("the lossless check itself notices a missing string", () => {
    const workspace = migrateV1({ document: MESSY_DOCUMENT });
    workspace.profile.contact.email = "";
    expect(lostStrings(MESSY_DOCUMENT, workspace)).toEqual(["half-typed@"]);
  });

  it("understands dates and flags the ones it cannot read", () => {
    const experience = migrateV1({ document: MESSY_DOCUMENT }).profile.sections.find((s) => s.role === "experience");
    if (experience?.kind !== "entries") throw new Error("no experience");
    const [current, intern] = experience.items;
    expect(current.start).toEqual({ text: "Mac 2021", year: 2021, month: 3 });
    expect(current.current).toBe(true);
    expect(dateNeedsReview(intern.start)).toBe(true);
    expect(intern.current).toBe(true);
  });

  it("gives duplicated v1 ids new ones", () => {
    const experience = migrateV1({ document: MESSY_DOCUMENT }).profile.sections.find((s) => s.role === "experience")!;
    expect(new Set(experience.items.map((item) => item.id)).size).toBe(2);
  });

  it("creates only a base resume when there is no job post", () => {
    const { resumes, activeResumeId } = migrateV1(LEGACY_STORAGE_PAYLOAD.state);
    expect(resumes).toHaveLength(1);
    expect(resumes[0]).toMatchObject({ kind: "base", id: activeResumeId });
    expect(resumes[0].design).toMatchObject({ templateId: "modern", pageSize: "A4" });
  });

  it("turns a saved job post and letter into a tailored resume", () => {
    const state: V1State = {
      document: LEGACY_STORED_DOCUMENT,
      settings: createDefaultSettings(),
      jobDescription: "We need a Go engineer.",
      coverLetter: { ...createEmptyCoverLetter(), company: "Northwind", jobTitle: "Engineer", paragraphs: ["Hello."] },
    };
    const { resumes, activeResumeId, profile } = migrateV1(state);
    const [base, tailored] = resumes;
    expect(tailored).toMatchObject({
      kind: "tailored",
      name: "Engineer at Northwind",
      target: { company: "Northwind", jobTitle: "Engineer", description: "We need a Go engineer." },
    });
    expect(tailored.coverLetter?.paragraphs).toEqual(["Hello."]);
    expect(base.coverLetter).toBeUndefined();
    expect(activeResumeId).toBe(base.id);
    expect(resolveResume(profile, tailored).sections).toEqual(resolveResume(profile, base).sections);
  });

  it("keeps a letter written without a job post", () => {
    const { resumes } = migrateV1({
      document: LEGACY_STORED_DOCUMENT,
      coverLetter: { ...createEmptyCoverLetter(), paragraphs: ["Hello."] },
    });
    expect(resumes).toHaveLength(1);
    expect(resumes[0].coverLetter?.paragraphs).toEqual(["Hello."]);
  });

  it("falls back per setting, not for all of them", () => {
    const { design } = migrateV1({
      document: LEGACY_STORED_DOCUMENT,
      settings: { templateId: "nope", fontSize: 12, margins: 999 },
    }).resumes[0];
    expect(design).toMatchObject({ templateId: "classic", fontSize: 12, margins: 18, pageSize: "Letter" });
  });

  it("survives junk", () => {
    for (const document of [undefined, null, 5, [], { experience: "x", skills: [null], sectionOrder: 3 }]) {
      expect(WorkspaceSchema.safeParse(migrateV1({ document })).success).toBe(true);
    }
  });
});

describe("parseV1Storage", () => {
  it("unwraps stored data and rejects anything else", () => {
    expect(parseV1Storage(JSON.stringify(LEGACY_STORAGE_PAYLOAD))?.document).toEqual(LEGACY_STORED_DOCUMENT);
    for (const raw of [null, "", "{oops", "null", "{}", '{"state":{}}']) expect(parseV1Storage(raw)).toBeNull();
  });
});
