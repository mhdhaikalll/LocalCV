import { isCoverLetterEmpty, sanitizeCoverLetter } from "@/lib/schema/cover-letter";
import { uuid } from "@/lib/uuid";
import { isPresentWord, parseDate, parseDateRange, type DateValue } from "./dates";
import { fromPlain } from "./rich-text";
import {
  ContactSchema,
  DesignSchema,
  type Contact,
  type Design,
  type Entry,
  type Point,
  type Section,
  type SectionPlacement,
  type SectionRole,
  type Workspace,
} from "./schema";
import { createBaseResume, repairWorkspace } from "./workspace";

/**
 * Convert what v1 stored into a v2 workspace.
 *
 * Reads the raw data rather than v1's `sanitizeDocument` output, because that
 * drops values it cannot validate (a half-typed email, a link without a scheme,
 * a third reference). Here every piece of text is carried over, valid or not.
 *
 * Pure: it never touches storage. The caller must leave `rm.resume.v1` alone so
 * the previous build keeps working after a rollback.
 */
export interface V1State {
  document?: unknown;
  settings?: unknown;
  jobDescription?: unknown;
  coverLetter?: unknown;
}

type Raw = Record<string, unknown>;

function record(value: unknown): Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Raw)
    : {};
}

function records(value: unknown): Raw[] {
  return Array.isArray(value) ? value.map(record) : [];
}

/** Numbers appear where a hand-edited backup has `"startDate": 2021`. */
function str(value: unknown): string {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(str).filter((item) => item.trim() !== "") : [];
}

function date(value: unknown): DateValue | undefined {
  const text = str(value);
  return text.trim() === "" ? undefined : parseDate(text);
}

function link(value: unknown): { url: string; label: string } | undefined {
  const url = str(value);
  return url.trim() === "" ? undefined : { url, label: "" };
}

/** Ids are kept, so a migration can be compared with its source. */
function idOf(raw: Raw): string {
  return str(raw.id) || uuid();
}

function points(value: unknown): Point[] {
  return strings(value).map((text) => ({
    id: uuid(),
    text: fromPlain(text),
    level: 0,
    tags: [],
  }));
}

function entry(raw: Raw, values: Partial<Omit<Entry, "id" | "points">>): Entry {
  return {
    id: idOf(raw),
    title: [],
    organisation: "",
    location: "",
    current: false,
    summary: [],
    fields: [],
    points: points(raw.bullets),
    ...values,
  };
}

/** Start, end and "Present" for sections with two date fields. */
function dates(raw: Raw): Pick<Entry, "start" | "end" | "current"> {
  return {
    start: date(raw.startDate),
    end: date(raw.endDate),
    current: raw.isCurrent === true || isPresentWord(str(raw.endDate)),
  };
}

/** Sections with one free-text date, which may hold a range. */
function singleDate(raw: Raw): Pick<Entry, "start" | "end" | "current"> {
  const text = str(raw.date);
  // Early extracurriculars had separate start and end fields.
  if (text.trim() === "") return dates(raw);
  const range = parseDateRange(text);
  return range ?? { start: parseDate(text), current: false };
}

function fields(...items: [key: string, label: string, value: unknown][]): Entry["fields"] {
  return items
    .map(([key, label, value]) => ({ key, label, value: str(value) }))
    .filter((field) => field.value.trim() !== "");
}

const V1_SECTION_IDS = [
  "summary",
  "experience",
  "education",
  "projects",
  "skills",
  "certifications",
  "extracurriculars",
  "additional",
  "references",
  "languages",
  "interests",
] as const;
type V1SectionId = (typeof V1_SECTION_IDS)[number];

/** Where v1's two-column templates put each section. */
const V1_SIDE_RAIL = new Set<V1SectionId>([
  "skills",
  "certifications",
  "languages",
  "interests",
  "education",
]);

const V1_ADDITIONAL_ROLES: Record<string, SectionRole> = {
  awards: "awards",
  "volunteer work": "activities",
};

function buildSection(id: V1SectionId, doc: Raw): Section {
  const base = { id: uuid() };
  switch (id) {
    case "summary": {
      const text = str(doc.summary);
      return {
        ...base,
        role: "summary",
        kind: "text",
        title: "Summary",
        items: text.trim() === "" ? [] : [{ id: uuid(), text: fromPlain(text) }],
      };
    }
    case "experience":
      return {
        ...base,
        role: "experience",
        kind: "entries",
        title: "Experience",
        items: records(doc.experience).map((raw) =>
          entry(raw, {
            title: fromPlain(str(raw.role)),
            organisation: str(raw.company),
            location: str(raw.location),
            ...dates(raw),
          }),
        ),
      };
    case "education":
      return {
        ...base,
        role: "education",
        kind: "entries",
        title: "Education",
        items: records(doc.education).map((raw) =>
          entry(raw, {
            title: fromPlain(str(raw.degree)),
            organisation: str(raw.school),
            fields: fields(
              ["field", "Field of study", raw.field],
              ["cgpa", "CGPA", raw.cgpa],
            ),
            ...dates(raw),
          }),
        ),
      };
    case "projects":
      return {
        ...base,
        role: "projects",
        kind: "entries",
        title: "Projects",
        items: records(doc.projects).map((raw) =>
          entry(raw, {
            title: fromPlain(str(raw.name)),
            summary: fromPlain(str(raw.description)),
            link: link(raw.link),
          }),
        ),
      };
    case "skills":
      return {
        ...base,
        role: "skills",
        kind: "skills",
        title: "Skills",
        items: records(doc.skills).map((raw) => ({
          id: idOf(raw),
          title: str(raw.category),
          skills: strings(raw.items).map((text) => ({ id: uuid(), text })),
        })),
      };
    case "certifications":
      return {
        ...base,
        role: "certifications",
        kind: "credentials",
        title: "Certifications",
        items: records(doc.certifications).map((raw) => ({
          id: idOf(raw),
          name: str(raw.name),
          issuer: str(raw.issuer),
          date: date(raw.date),
          link: link(raw.link),
          note: "",
        })),
      };
    case "extracurriculars":
      return {
        ...base,
        role: "activities",
        kind: "entries",
        title: "Extracurricular Activities",
        items: records(doc.extracurriculars).map((raw) =>
          entry(raw, {
            title: fromPlain(str(raw.role)),
            organisation: str(raw.organization ?? raw.name ?? raw.company),
            ...singleDate(raw),
          }),
        ),
      };
    case "additional": {
      const additional = record(doc.additional);
      const heading = str(additional.heading).trim() || "Additional Information";
      return {
        ...base,
        role: V1_ADDITIONAL_ROLES[heading.toLowerCase()] ?? "custom",
        kind: "entries",
        title: heading,
        items: records(additional.entries).map((raw) =>
          entry(raw, {
            title: fromPlain(str(raw.title)),
            organisation: str(raw.subtitle),
            ...singleDate(raw),
          }),
        ),
      };
    }
    case "references":
      return {
        ...base,
        role: "references",
        kind: "references",
        title: "References",
        items: records(doc.references).map((raw) => ({
          id: idOf(raw),
          name: str(raw.name),
          role: str(raw.role),
          company: str(raw.company),
          email: str(raw.email),
          phone: "",
        })),
      };
    case "languages":
    case "interests":
      return {
        ...base,
        role: id,
        kind: "list",
        title: id === "languages" ? "Languages" : "Interests",
        items: strings(doc[id]).map((text) => ({ id: uuid(), text })),
      };
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function migrateContact(value: unknown): Contact {
  const raw = record(value);
  const keys = [
    "name", "headline", "email", "phone", "location", "website", "linkedin", "github",
  ] as const;
  const src = str(raw.photo);
  return ContactSchema.parse({
    ...Object.fromEntries(keys.map((key) => [key, str(raw[key])])),
    ...(src
      ? {
          photo: {
            src,
            zoom: clamp(raw.photoZoom, 1, 3, 1),
            offsetX: clamp(raw.photoOffsetX, -100, 100, 0),
            offsetY: clamp(raw.photoOffsetY, -100, 100, 0),
          },
        }
      : {}),
  });
}

/** Keep each valid setting; an invalid one falls back on its own. */
function migrateDesign(value: unknown): Design {
  const raw = record(value);
  const kept: Raw = {
    // v1's own default, so a resume without settings keeps its page size.
    pageSize: "Letter",
  };
  for (const [key, schema] of Object.entries(DesignSchema.shape)) {
    if (raw[key] !== undefined && schema.safeParse(raw[key]).success) kept[key] = raw[key];
  }
  return DesignSchema.parse(kept);
}

export function migrateV1(state: V1State): Workspace {
  const doc = record(state.document);

  const requested = strings(doc.sectionOrder).filter((id): id is V1SectionId =>
    (V1_SECTION_IDS as readonly string[]).includes(id),
  );
  const order = [...new Set([...requested, ...V1_SECTION_IDS])];
  const visibility = record(doc.sectionVisibility);

  const sections: Section[] = [];
  const layout: SectionPlacement[] = [];
  for (const id of order) {
    const section = buildSection(id, doc);
    sections.push(section);
    layout.push({
      sectionId: section.id,
      region: V1_SIDE_RAIL.has(id) ? "side" : "main",
      visible: visibility[id] !== false,
    });
  }

  const profile = { contact: migrateContact(doc.contact), sections };
  const base = {
    ...createBaseResume(profile),
    layout,
    design: migrateDesign(state.settings),
  };

  const workspace: Workspace = {
    version: 2,
    profile,
    resumes: [base],
    activeResumeId: base.id,
  };

  const letter = state.coverLetter ? sanitizeCoverLetter(state.coverLetter) : undefined;
  const coverLetter = letter && !isCoverLetterEmpty(letter) ? letter : undefined;
  const description = str(state.jobDescription);

  if (description.trim() !== "") {
    // The saved job post becomes its own resume. The base stays active, so the
    // user lands on the resume they were editing.
    const company = letter?.company ?? "";
    const jobTitle = letter?.jobTitle ?? "";
    workspace.resumes.push({
      ...structuredClone(base),
      id: uuid(),
      name: [jobTitle, company].filter((part) => part.trim()).join(" at ") || "Tailored resume",
      kind: "tailored",
      target: { company, jobTitle, description },
      ...(coverLetter ? { coverLetter } : {}),
    });
  } else if (coverLetter) {
    workspace.resumes[0] = { ...base, coverLetter };
  }

  return repairWorkspace(workspace);
}

/** Unwrap what zustand's `persist` wrote. Null when there is nothing usable. */
export function parseV1Storage(raw: string | null): V1State | null {
  if (!raw) return null;
  try {
    const state = record(record(JSON.parse(raw)).state);
    return Object.keys(record(state.document)).length ? state : null;
  } catch {
    return null;
  }
}
