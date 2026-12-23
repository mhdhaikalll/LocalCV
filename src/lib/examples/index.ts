import { applyPack, DISCIPLINE_PACKS } from "@/lib/disciplines";
import {
  ContactSchema,
  createBaseResume,
  createTailoredResume,
  EntrySchema,
  fromPlain,
  parseDate,
  type DisciplineId,
  type Entry,
  type Section,
  type SectionRole,
  type Stage,
  type Workspace,
} from "@/lib/model";
import { EXAMPLES, type ExampleEntry } from "./people";

export { EXAMPLES };

/** Marks a workspace as ours rather than the user's, until it is renamed. */
export const EXAMPLE_RESUME_NAME = "Example resume";

export function isExample(workspace: Workspace): boolean {
  return workspace.resumes.some(
    ({ kind, name }) => kind === "base" && name === EXAMPLE_RESUME_NAME,
  );
}

function entries(role: SectionRole, discipline: DisciplineId, list: ExampleEntry[]): Entry[] {
  const specs = DISCIPLINE_PACKS[discipline].entryFields[role] ?? [];
  return list.map((entry, i) => {
    const id = `example-${role}-${i + 1}`;
    return EntrySchema.parse({
      id,
      title: fromPlain(entry.title),
      organisation: entry.organisation,
      location: entry.location,
      ...(entry.start ? { start: parseDate(entry.start), current: !entry.end } : {}),
      ...(entry.end ? { end: parseDate(entry.end) } : {}),
      summary: fromPlain(entry.summary ?? ""),
      fields: Object.entries(entry.fields ?? {}).map(([key, value]) => ({
        key,
        label: specs.find((spec) => spec.key === key)?.label ?? key,
        value,
      })),
      points: (entry.points ?? []).map((text, n) => ({
        id: `${id}-point-${n + 1}`,
        text: fromPlain(text),
      })),
    });
  });
}

/**
 * A complete resume for a field, in that field's order. Ids are fixed, so the
 * server and the browser draw the same page.
 */
export function buildExample(
  discipline: DisciplineId,
  stage: Stage = "mid",
  track?: string,
): Workspace {
  const person = EXAMPLES[discipline];
  const id = (part: string) => `example-${part}`;
  const listed = (part: string, items: readonly string[]) =>
    items.map((text, i) => ({ id: id(`${part}-${i + 1}`), text }));
  const work = (role: SectionRole, title: string, list: ExampleEntry[] = []): Section => ({
    id: id(role),
    role,
    kind: "entries",
    title,
    items: entries(role, discipline, list),
  });

  const sections: Section[] = [
    {
      id: id("summary"),
      role: "summary",
      kind: "text",
      title: "Summary",
      items: [{ id: id("summary-1"), text: fromPlain(person.summary) }],
    },
    work("experience", "Experience", person.jobs),
    work("projects", "Projects", person.projects),
    work("activities", "Activities", person.activities),
    {
      id: id("skills"),
      role: "skills",
      kind: "skills",
      title: "Skills",
      items: Object.entries(person.skills).map(([title, skills], i) => ({
        id: id(`skills-${i + 1}`),
        title,
        skills: listed(`skill-${i + 1}`, skills),
      })),
    },
    {
      id: id("systems"),
      role: "systems",
      kind: "skills",
      title: "HR Systems",
      items: person.systems
        ? [{ id: id("systems-1"), title: "", skills: listed("system", person.systems) }]
        : [],
    },
    {
      id: id("certifications"),
      role: "certifications",
      kind: "credentials",
      title: "Certifications",
      items: person.certifications.map(({ date, note = "", ...rest }, i) => ({
        id: id(`certification-${i + 1}`),
        ...rest,
        note,
        date: parseDate(date),
      })),
    },
    work("education", "Education", person.education),
    {
      id: id("languages"),
      role: "languages",
      kind: "list",
      title: "Languages",
      items: listed("language", person.languages),
    },
  ];

  const profile = {
    contact: ContactSchema.parse({
      name: person.name,
      headline: person.headline,
      email: "name@example.com",
      phone: "+60 12-000 0000",
      location: person.location,
      website: person.website,
    }),
    sections: sections.filter((section) => section.items.length > 0),
  };
  const base = createBaseResume(profile, EXAMPLE_RESUME_NAME);
  base.design.margins = 40;
  const workspace: Workspace = {
    version: 2,
    profile,
    resumes: [base],
    activeResumeId: base.id,
  };
  applyPack(workspace, base.id, { discipline, track, stage });
  return workspace;
}

/** The same resume with a copy for the example job post, left open. */
export function buildTailoredExample(discipline: DisciplineId, description?: string): Workspace {
  const workspace = buildExample(discipline);
  const { jobPost } = EXAMPLES[discipline];
  createTailoredResume(workspace, workspace.activeResumeId, {
    name: `${jobPost.jobTitle} at ${jobPost.company}`,
    target: { ...jobPost, ...(description === undefined ? {} : { description }) },
  });
  return workspace;
}
