import {
  createBaseResume,
  createTailoredResume,
  EntrySchema,
  fromPlain,
  ContactSchema,
  getResume,
  parseDate,
  resolveResume,
  type DisciplineId,
  type Section,
  type Stage,
  type Workspace,
} from "@/lib/model";
import { advise, type AnalysisInput } from "./rules";
import type { RuleId } from "./types";

export interface JobSpec {
  id?: string;
  title?: string;
  organisation?: string;
  start?: string;
  end?: string;
  current?: boolean;
  points: string[];
  fields?: Record<string, string>;
}

export interface ResumeSpec {
  discipline?: DisciplineId;
  stage?: Stage;
  jobs?: JobSpec[];
  engagements?: JobSpec[];
  skills?: string[];
  summary?: string;
  post?: string;
}

const entries = (prefix: string, jobs: JobSpec[]) =>
  jobs.map((job, i) => {
    const id = job.id ?? `${prefix}${i + 1}`;
    return EntrySchema.parse({
      id,
      title: fromPlain(job.title ?? "Executive"),
      organisation: job.organisation ?? `Contoh ${i + 1}`,
      start: parseDate(job.start ?? "Jan 2020"),
      current: job.current ?? false,
      ...(job.current ? {} : { end: parseDate(job.end ?? "Dec 2022") }),
      fields: Object.entries(job.fields ?? {}).map(([key, value]) => ({ key, label: key, value })),
      points: job.points.map((text, n) => ({
        id: `${id}-p${n + 1}`,
        text: fromPlain(text),
        level: 0,
        tags: [],
      })),
    });
  });

/** A small resume with readable ids. With a post, it is a tailored one. */
export function build(spec: ResumeSpec): Workspace {
  const sections: Section[] = [
    {
      id: "summary",
      role: "summary",
      kind: "text",
      title: "Summary",
      items: spec.summary ? [{ id: "sum", text: fromPlain(spec.summary) }] : [],
    },
    { id: "exp", role: "experience", kind: "entries", title: "Experience", items: entries("job", spec.jobs ?? []) },
    ...(spec.engagements
      ? [{ id: "eng", role: "engagements" as const, kind: "entries" as const, title: "Engagements", items: entries("eng", spec.engagements) }]
      : []),
    {
      id: "skills",
      role: "skills",
      kind: "skills",
      title: "Skills",
      items: [
        {
          id: "group",
          title: "",
          skills: (spec.skills ?? []).map((text, i) => ({ id: `skill${i + 1}`, text })),
        },
      ],
    },
  ];
  const profile = { contact: ContactSchema.parse({ name: "Nur Contoh" }), sections };
  const base = createBaseResume(profile);
  base.id = "base";
  base.discipline = spec.discipline ?? "general";
  base.stage = spec.stage ?? "mid";
  const ws: Workspace = { version: 2, profile, resumes: [base], activeResumeId: "base" };
  if (spec.post !== undefined) {
    createTailoredResume(ws, "base", {
      name: "Tailored",
      target: { company: "", jobTitle: "", description: spec.post },
    });
  }
  return ws;
}

export function inputFor(ws: Workspace, extra: Partial<AnalysisInput> = {}): AnalysisInput {
  const resume = getResume(ws, ws.activeResumeId)!;
  return { profile: ws.profile, resume, resolved: resolveResume(ws.profile, resume), ...extra };
}

export const suggest = (ws: Workspace, rule: RuleId, extra?: Partial<AnalysisInput>) =>
  advise(inputFor(ws, extra)).suggestions.filter((suggestion) => suggestion.rule === rule);
