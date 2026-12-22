import type { SectionKind, SectionRole } from "@/lib/model";
import type { FieldSpec, SectionRecipe } from "./types";

const KINDS: Record<SectionRole, SectionKind> = {
  summary: "text",
  achievements: "text",
  experience: "entries",
  engagements: "entries",
  education: "entries",
  projects: "entries",
  skills: "skills",
  systems: "skills",
  certifications: "credentials",
  activities: "entries",
  awards: "entries",
  languages: "list",
  interests: "list",
  references: "references",
  custom: "entries",
};

/** The same split the two-column templates have always used. */
const SIDE = new Set<SectionRole>([
  "skills",
  "systems",
  "certifications",
  "languages",
  "interests",
  "education",
]);

export function section(role: SectionRole, title: string): SectionRecipe {
  return { role, title, kind: KINDS[role], region: SIDE.has(role) ? "side" : "main" };
}

/** Included only when the user already has one. */
export function optional(role: SectionRole, title: string): SectionRecipe {
  return { ...section(role, title), optional: true };
}

/** Keys match what v1 migration writes, so old resumes fill these in. */
export const EDUCATION_FIELDS: FieldSpec[] = [
  { key: "field", label: "Field of study", placeholder: "Software Engineering" },
  { key: "cgpa", label: "CGPA", placeholder: "3.65 / 4.00" },
  { key: "honours", label: "Honours", placeholder: "Dean's List, 5 semesters" },
];

export const WEAK_VERBS = [
  "helped", "assisted", "worked on", "responsible for", "involved in", "participated in",
  "handled", "did", "made", "tasked with", "in charge of", "duties included", "supported",
];
