import { buildExample, buildTailoredExample } from "@/lib/examples";
import {
  createWorkspace,
  EntrySchema,
  fromPlain,
  getResume,
  resolveResume,
  setHidden,
  toPlain,
  type DisciplineId,
  type ResolvedSection,
  type SectionRole,
  type Stage,
  type Workspace,
} from "@/lib/model";
import type { TermStatus } from "@/lib/matching";
import { applyPack } from "@/lib/disciplines";
import { advise, applySuggestion } from "@/lib/suggestions";

const openResume = (ws: Workspace) => getResume(ws, ws.activeResumeId)!;

export interface StackLayer {
  id: string;
  role: SectionRole;
  title: string;
  /** What is inside, in plain lines. */
  lines: string[];
  /** How much room it takes: a long section is a thick layer. */
  thickness: number;
}

function linesOf(section: ResolvedSection): string[] {
  switch (section.kind) {
    case "text":
      return section.items.map(({ text }) => toPlain(text));
    case "list":
      return [section.items.map(({ text }) => text).join(", ")];
    case "skills":
      return section.items.map(({ title, skills }) =>
        [title, skills.map(({ text }) => text).join(", ")].filter(Boolean).join(": "),
      );
    case "credentials":
      return section.items.map(({ name, issuer }) => [name, issuer].filter(Boolean).join(", "));
    case "references":
      return section.items.map(({ name }) => name);
    case "entries":
      return section.items.flatMap(({ title, organisation, points }) => [
        [toPlain(title), organisation].filter(Boolean).join(", "),
        ...points.slice(0, 2).map(({ text }) => toPlain(text)),
      ]);
  }
}

/** A field's example resume as layers, in the order the editor would suggest. */
export function exampleStack(discipline: DisciplineId, stage: Stage): StackLayer[] {
  const workspace = buildExample(discipline, stage);
  const { sections } = resolveResume(workspace.profile, openResume(workspace));
  return sections.map((section) => {
    const lines = linesOf(section);
    return {
      id: section.role,
      role: section.role,
      title: section.title,
      lines,
      thickness: Math.min(4, 0.3 + lines.length * 0.5),
    };
  });
}

export interface ExampleTerm {
  id: string;
  label: string;
  status: TermStatus;
  /** The words on the resume that show it. */
  where?: string;
}

/** A line of the resume, and whether this copy of it shows it. */
export interface ExampleLine {
  id: string;
  role: SectionRole;
  text: string;
  shown: boolean;
  /** What tailoring did to it. */
  change?: "back" | "up";
}

export interface ExampleView {
  terms: ExampleTerm[];
  lines: ExampleLine[];
}

/**
 * What each invented person left off an earlier copy, made for another job.
 * Everything that happens next is the editor's own doing.
 */
const LEFT_OUT: Partial<Record<DisciplineId, string[]>> = {
  it: ["example-skills-3", "example-certification-1", "example-projects-1"],
  accounting: ["example-certification-1"],
  marketing: ["example-skills-2"],
  general: ["example-skills-2"],
};

const adviceFor = (workspace: Workspace) => {
  const { profile } = workspace;
  const resume = openResume(workspace);
  return advise({ profile, resume, resolved: resolveResume(profile, resume) });
};

function wordsOf(workspace: Workspace, itemId: string, childId?: string): string | undefined {
  for (const { items } of workspace.profile.sections) {
    const item = items.find(({ id }) => id === itemId);
    if (!item) continue;
    if ("points" in item) {
      const point = item.points.find(({ id }) => id === childId);
      return toPlain(point ? point.text : item.title);
    }
    if ("skills" in item) {
      return [item.title, item.skills.map(({ text }) => text).join(", ")].filter(Boolean).join(": ");
    }
    if ("name" in item) return item.name;
    return typeof item.text === "string" ? item.text : toPlain(item.text);
  }
}

function termsOf(workspace: Workspace): ExampleTerm[] {
  return (adviceFor(workspace).job?.match.terms ?? []).map(({ termId, label, status, evidence }) => ({
    id: termId,
    label,
    status,
    where: evidence[0] && wordsOf(workspace, evidence[0].itemId, evidence[0].childId),
  }));
}

/** The latest job's points in this copy's order, then what the earlier copy left out. */
function shownLines(workspace: Workspace, leftOut: readonly string[]): ExampleLine[] {
  const resume = openResume(workspace);
  const { sections } = resolveResume(workspace.profile, resume);
  const work = sections.find(({ role }) => role === "experience");
  const points = work?.kind === "entries" ? (work.items[0]?.points ?? []) : [];
  return [
    ...points.map(({ id, text }) => ({ id, role: "experience" as const, text: toPlain(text), shown: true })),
    ...leftOut.map((id) => ({
      id,
      role: workspace.profile.sections.find(({ items }) => items.some((item) => item.id === id))!.role,
      text: wordsOf(workspace, id) ?? "",
      shown: !resume.selection.hidden.includes(id),
    })),
  ].sort((one, other) => Number(other.shown) - Number(one.shown));
}

/**
 * An earlier copy of the example against a job post, and a new one after accepting
 * what the editor suggests: bring back what is asked for, and move it up.
 */
export function exampleTailoring(
  discipline: DisciplineId,
  description: string,
): { earlier: ExampleView; job: ExampleView } {
  const workspace = buildTailoredExample(discipline, description);
  const id = workspace.activeResumeId;
  const leftOut = LEFT_OUT[discipline] ?? [];
  for (const item of leftOut) setHidden(workspace, id, item, true);
  const earlier = { terms: termsOf(workspace), lines: shownLines(workspace, leftOut) };

  // In turn: what comes back can change what is worth moving.
  for (const rule of ["job-show", "job-move-up"] as const) {
    for (const suggestion of adviceFor(workspace).suggestions) {
      if (suggestion.rule === rule) applySuggestion(workspace, id, suggestion);
    }
  }
  const places = new Map(earlier.lines.map((line, place) => [line.id, { ...line, place }]));
  const lines = shownLines(workspace, leftOut).map((line, place): ExampleLine => {
    const before = places.get(line.id);
    if (line.shown && !before?.shown) return { ...line, change: "back" };
    if (line.role === "experience" && before && place < before.place) return { ...line, change: "up" };
    return line;
  });
  return { earlier, job: { terms: termsOf(workspace), lines } };
}

export interface LineAdvice {
  id: string;
  title: string;
  reason: string;
  /** What only the writer knows. */
  question?: string;
  /** Ready-made wordings. */
  options: string[];
}

/** The editor's own writing rules, on one line of text. */
export function adviseLine(discipline: DisciplineId, text: string): LineAdvice[] {
  const workspace = createWorkspace();
  const id = workspace.activeResumeId;
  applyPack(workspace, id, { discipline, stage: "mid" });
  const section = workspace.profile.sections.find(({ role }) => role === "experience");
  if (section?.kind !== "entries" || !text.trim()) return [];
  section.items = [
    EntrySchema.parse({
      id: "line-entry",
      title: fromPlain("Job"),
      organisation: "Contoh",
      current: false,
      points: [{ id: "line", text: fromPlain(text) }],
    }),
  ];
  const resume = openResume(workspace);
  const { profile } = workspace;
  return advise({ profile, resume, resolved: resolveResume(profile, resume) })
    .suggestions.filter(({ target }) => target?.childId === "line")
    .map(({ id: key, title, reason, question, operation }) => ({
      id: key,
      title,
      reason,
      ...(question ? { question } : {}),
      options: operation?.op === "replaceText" ? operation.options.map(toPlain) : [],
    }));
}
