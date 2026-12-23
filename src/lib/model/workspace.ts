import { uuid } from "@/lib/uuid";
import { textKeyOwner } from "./resolve";
import {
  ContactSchema,
  DesignSchema,
  type Profile,
  type Resume,
  type Section,
  type SectionItem,
  type SectionKind,
  type SectionRole,
  type Workspace,
} from "./schema";

export const BASE_RESUME_NAME = "Main resume";

export interface SectionDefault {
  role: SectionRole;
  kind: SectionKind;
  title: string;
}

/** Sections a new, general-purpose workspace starts with. */
export const DEFAULT_SECTIONS: SectionDefault[] = [
  { role: "summary", kind: "text", title: "Summary" },
  { role: "experience", kind: "entries", title: "Experience" },
  { role: "education", kind: "entries", title: "Education" },
  { role: "skills", kind: "skills", title: "Skills" },
];

export function createSection({ role, kind, title }: SectionDefault, id = uuid()): Section {
  return { id, role, kind, title, items: [] };
}

export function createBaseResume(profile: Profile, name = BASE_RESUME_NAME): Resume {
  return {
    id: uuid(),
    name,
    kind: "base",
    archived: false,
    createdAt: new Date().toISOString(),
    discipline: "general",
    stage: "mid",
    language: "en",
    layout: profile.sections.map((section) => ({
      sectionId: section.id,
      region: "main",
      visible: true,
    })),
    selection: { hidden: [], order: {} },
    overrides: {},
    design: DesignSchema.parse({}),
    dismissed: [],
  };
}

export function createWorkspace(): Workspace {
  const profile: Profile = {
    contact: ContactSchema.parse({}),
    sections: DEFAULT_SECTIONS.map((section) => createSection(section)),
  };
  const base = createBaseResume(profile);
  return { version: 2, profile, resumes: [base], activeResumeId: base.id };
}

/** Nothing typed or imported yet. */
export function isBlankWorkspace({ profile, resumes }: Workspace): boolean {
  const { photo, ...contact } = profile.contact;
  return (
    resumes.length === 1 &&
    !photo &&
    Object.values(contact).every((value) => value.trim() === "") &&
    profile.sections.every((section) => section.items.length === 0)
  );
}

/** Things inside an item that have their own id: points and skills. */
export function childrenOf(item: SectionItem): { id: string }[] {
  if ("points" in item) return item.points;
  if ("skills" in item) return item.skills;
  return [];
}

/** Per-section, per-entry and per-point styles, all keyed by profile id. */
export function styleRecords(resume: Resume): Record<string, object>[] {
  return [resume.design.sections, resume.design.entries, resume.design.points];
}

/** Every id in the profile, in document order. */
export function profileIds(profile: Profile): string[] {
  return profile.sections.flatMap((section) => [
    section.id,
    ...section.items.flatMap((item) => [item.id, ...childrenOf(item).map((c) => c.id)]),
  ]);
}

/**
 * Restore the invariants the rest of the model relies on. Edits keep them
 * already; imported files may not.
 *
 *  - ids are unique
 *  - every section has exactly one placement in every resume
 *  - nothing refers to an id that no longer exists
 *  - exactly one resume is the base, and the active resume exists
 *
 * Content is never dropped, only dangling references to it. Mutates `ws`, so it
 * can run on an immer draft; returns it for convenience.
 */
export function repairWorkspace(ws: Workspace): Workspace {
  const seen = new Set<string>();
  const claim = (node: { id: string }) => {
    if (!node.id || seen.has(node.id)) node.id = uuid();
    seen.add(node.id);
  };
  for (const section of ws.profile.sections) {
    claim(section);
    for (const item of section.items) {
      claim(item);
      childrenOf(item).forEach(claim);
    }
  }

  const sectionIds = ws.profile.sections.map((section) => section.id);
  ws.resumes.forEach((resume, index) => {
    if (!resume.id || ws.resumes.findIndex((r) => r.id === resume.id) !== index) {
      resume.id = uuid();
    }

    const placed = new Set<string>();
    resume.layout = resume.layout.filter(({ sectionId }) => {
      if (!sectionIds.includes(sectionId) || placed.has(sectionId)) return false;
      placed.add(sectionId);
      return true;
    });
    for (const sectionId of sectionIds) {
      if (!placed.has(sectionId)) {
        resume.layout.push({ sectionId, region: "main", visible: true });
      }
    }

    resume.selection.hidden = [...new Set(resume.selection.hidden)].filter((id) =>
      seen.has(id),
    );
    for (const [parent, order] of Object.entries(resume.selection.order)) {
      if (seen.has(parent)) resume.selection.order[parent] = order.filter((id) => seen.has(id));
      else delete resume.selection.order[parent];
    }
    for (const key of Object.keys(resume.overrides)) {
      if (!seen.has(textKeyOwner(key))) delete resume.overrides[key];
    }
    for (const styles of styleRecords(resume)) {
      for (const id of Object.keys(styles)) if (!seen.has(id)) delete styles[id];
    }
  });

  const base = ws.resumes.find((resume) => resume.kind === "base");
  if (!base) ws.resumes.unshift(createBaseResume(ws.profile));
  else {
    for (const resume of ws.resumes) if (resume !== base) resume.kind = "tailored";
  }

  if (!ws.resumes.some((resume) => resume.id === ws.activeResumeId)) {
    ws.activeResumeId = ws.resumes[0].id;
  }
  return ws;
}
