import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import * as edit from "@/lib/model/edit";
import {
  createWorkspace, DisciplineIdSchema, fromPlain, migrateV1, parseDate, repairWorkspace, resolveResume,
  StageSchema, WorkspaceSchema, type Workspace,
} from "@/lib/model";
import { LEGACY_STORED_DOCUMENT } from "@/lib/schema/legacy-payload.fixture";
import { createIndexedDbStorage } from "@/lib/store/workspace-storage";
import { createWorkspaceStore } from "@/lib/store/workspace-store";
import { applyPack, DISCIPLINE_PACKS, proposePack, suggestStage } from ".";

const combinations = DisciplineIdSchema.options.flatMap((id) =>
  StageSchema.options.map((stage) => [id, stage] as const),
);

/** A workspace with an item in every kind of section, some hidden, plus a tailored resume. */
function full(): { ws: Workspace; base: string; job: string } {
  const ws = createWorkspace();
  const base = ws.activeResumeId;
  const sectionOf = (role: string) => ws.profile.sections.find((section) => section.role === role)!.id;
  const entry = (id: string) => ({
    id, title: fromPlain(`Title ${id}`), organisation: "Org", location: "", current: false, summary: [], fields: [],
    points: [{ id: `${id}-p`, text: fromPlain(`Point ${id}`), level: 0 as const, tags: [] }],
  });
  edit.addItem(ws, base, sectionOf("summary"), { id: "sum", text: fromPlain("Summary text") });
  edit.addItem(ws, base, sectionOf("experience"), entry("exp"));
  edit.addItem(ws, base, sectionOf("education"), entry("edu"));
  edit.addItem(ws, base, sectionOf("skills"), { id: "grp", title: "Tools", skills: [{ id: "sk", text: "SAP" }] });
  const add = (role: "projects" | "custom" | "awards", title: string) =>
    edit.addItem(ws, base, edit.addSection(ws, base, { role, kind: "entries", title })!, entry(`${role}-1`));
  const references = edit.addSection(ws, base, { role: "references", kind: "references", title: "References" })!;
  edit.addItem(ws, base, references, { id: "ref", name: "R", role: "", company: "", email: "", phone: "" });
  add("projects", "Projects");
  add("custom", "Volunteering in Sabah");
  add("awards", "Awards");
  const job = edit.createTailoredResume(ws, base, { name: "Job" })!;
  edit.setText(ws, job, "exp-p", fromPlain("Reworded"));
  edit.setHidden(ws, job, "projects-1", true);
  edit.updatePlacement(ws, job, sectionOf("skills"), { visible: false });
  return { ws, base, job };
}

const resume = (ws: Workspace, id: string) => edit.getResume(ws, id)!;
const resolved = (ws: Workspace, id: string) => resolveResume(ws.profile, resume(ws, id)).sections;
/** Everything printed, whatever its order, heading or column. */
const content = (ws: Workspace, id: string) =>
  resolved(ws, id).map((section) => JSON.stringify(section.items)).sort();
const outline = (ws: Workspace, id: string) =>
  resume(ws, id).layout.map((placement) => {
    const section = ws.profile.sections.find((s) => s.id === placement.sectionId)!;
    return placement.title ?? section.title;
  });
const roles = (ws: Workspace, id: string) =>
  resume(ws, id).layout.map((p) => ws.profile.sections.find((s) => s.id === p.sectionId)!.role);

describe("applying a pack", () => {
  it.each(combinations)("%s %s: loses nothing and leaves other resumes alone", (id, stage) => {
    for (const target of ["base", "job"] as const) {
      const state = full();
      const { ws } = state;
      const other = target === "base" ? state.job : state.base;
      const before = content(ws, state[target]);
      const otherBefore = JSON.stringify(resolved(ws, other));
      const items = JSON.stringify(ws.profile.sections.map((s) => [s.id, s.title, s.items]));

      applyPack(ws, state[target], id, stage);

      expect(content(ws, state[target])).toEqual(before);
      expect(JSON.stringify(resolved(ws, other))).toBe(otherBefore);
      const kept = JSON.stringify(ws.profile.sections.slice(0, 8).map((s) => [s.id, s.title, s.items]));
      expect(kept).toBe(items);
      expect(resume(ws, state[target])).toMatchObject({ discipline: id, stage });
      // Still a valid workspace that needs no repair.
      expect(WorkspaceSchema.safeParse(ws).success).toBe(true);
      expect(repairWorkspace(structuredClone(ws))).toEqual(ws);
    }
  });

  it.each(combinations)("%s %s: follows the recipe, and does nothing the second time", (id, stage) => {
    const { ws, base } = full();
    applyPack(ws, base, id, stage);
    const present = roles(ws, base);
    const recipe = DISCIPLINE_PACKS[id].recipes[stage]
      .filter((section) => !section.optional || present.includes(section.role))
      .map((section) => section.role);
    expect(present.slice(0, recipe.length)).toEqual(recipe);

    expect(proposePack(ws.profile, resume(ws, base), id, stage).changesOutline).toBe(false);
    const once = structuredClone(ws);
    applyPack(ws, base, id, stage);
    expect(ws).toEqual(once);
  });

  it("survives switching through every pack and stage in turn", () => {
    const { ws, base } = full();
    const before = content(ws, base);
    for (const [id, stage] of [...combinations, ...combinations.toReversed()]) applyPack(ws, base, id, stage);
    expect(content(ws, base)).toEqual(before);
  });

  it("works on a migrated v1 resume", () => {
    const ws = migrateV1({ document: LEGACY_STORED_DOCUMENT });
    const id = ws.activeResumeId;
    const before = content(ws, id);
    expect(before.length).toBeGreaterThan(0);
    applyPack(ws, id, "hr", "entry");
    expect(content(ws, id)).toEqual(before);
    expect(outline(ws, id)).toContain("Leadership & Activities");
  });

  it("proposes exactly what it then does", () => {
    const { ws, base } = full();
    const proposal = proposePack(ws.profile, resume(ws, base), "hr", "senior");
    expect(proposal.before.map((row) => row.title)).toEqual(outline(ws, base));
    applyPack(ws, base, "hr", "senior");
    expect(proposal.after.map((row) => row.title)).toEqual(outline(ws, base));
    expect(proposal.added).toEqual(["Key Achievements", "Certifications & Memberships"]);
    expect(proposal.renamed).toEqual([{ from: "Skills", to: "Core Competencies" }]);
  });

  it("keeps a heading the user wrote", () => {
    const { ws, base } = full();
    const skills = ws.profile.sections.find((section) => section.role === "skills")!.id;
    edit.renameSection(ws, base, skills, "What I know");
    applyPack(ws, base, "hr", "mid");
    expect(outline(ws, base)).toContain("What I know");
    expect(outline(ws, base)).not.toContain("Core Competencies");
  });

  it("shows an empty hidden section but not one with content", () => {
    const { ws, base, job } = full();
    applyPack(ws, job, "it", "entry");
    const skills = ws.profile.sections.find((section) => section.role === "skills")!.id;
    expect(resume(ws, job).layout.find((p) => p.sectionId === skills)!.visible).toBe(false);

    const systems = edit.addSection(ws, base, { role: "systems", kind: "skills", title: "HR Systems" })!;
    edit.updatePlacement(ws, job, systems, { visible: false });
    applyPack(ws, job, "hr", "mid");
    expect(resume(ws, job).layout.find((p) => p.sectionId === systems)!.visible).toBe(true);
  });

  it("puts references last, and systems beside skills", () => {
    const { ws, base } = full();
    applyPack(ws, base, "hr", "mid");
    applyPack(ws, base, "accounting", "mid");
    const order = roles(ws, base);
    expect(order.at(-1)).toBe("references");
    expect(order.indexOf("systems")).toBe(order.indexOf("skills") + 1);
  });

  it("is one undo step", async () => {
    const store = createWorkspaceStore({
      storage: createIndexedDbStorage("apply-pack-undo"),
      readV1: () => null,
    });
    await store.getState().init();
    const before = store.getState().workspace!;
    store.getState().apply((ws) => applyPack(ws, ws.activeResumeId, "accounting", "senior"));
    expect(store.getState().workspace).not.toEqual(before);
    store.getState().undo();
    expect(store.getState().workspace).toEqual(before);
  });
});

describe("suggesting a stage", () => {
  const today = new Date(2026, 11, 23);
  const profile = (
    jobs: [title: string, start: string, end: string][],
    study?: string,
  ) => {
    const { profile: result } = createWorkspace();
    const entry = (id: string, title: string, start: string, end: string) => ({
      id, title: fromPlain(title), organisation: "", location: "", summary: [], fields: [], points: [],
      start: parseDate(start), current: end === "Present", ...(end && end !== "Present" ? { end: parseDate(end) } : {}),
    });
    for (const section of result.sections) {
      if (section.kind !== "entries") continue;
      if (section.role === "experience") section.items = jobs.map(([t, s, e], i) => entry(`j${i}`, t, s, e));
      if (section.role === "education" && study) section.items = [entry("e", "Degree", "2020", study)];
    }
    return result;
  };
  const stage = (...args: Parameters<typeof profile>) => suggestStage(profile(...args), today).stage;

  it("goes by working time", () => {
    expect(stage([])).toBe("entry");
    expect(stage([["Clerk", "Jan 2026", "Present"]])).toBe("entry");
    expect(stage([["Clerk", "Jan 2022", "Present"]])).toBe("mid");
    expect(stage([["Manager", "Jan 2015", "Present"]])).toBe("senior");
  });

  it("does not count internships, or overlapping jobs twice", () => {
    expect(stage([["HR Intern", "Jan 2021", "Dec 2024"]])).toBe("entry");
    const overlap = suggestStage(profile([["A", "Jan 2020", "Dec 2023"], ["B", "Jan 2020", "Dec 2023"]]), today);
    expect(overlap).toMatchObject({ months: 48, stage: "mid" });
  });

  it("treats someone still studying as entry level for longer", () => {
    const job: [string, string, string][] = [["Clerk", "Jun 2024", "Present"]];
    expect(stage(job)).toBe("mid");
    expect(stage(job, "2028")).toBe("entry");
    expect(stage(job, "2023")).toBe("mid");
  });

  it("says when dates could not be read", () => {
    expect(suggestStage(profile([["Clerk", "a while ago", ""]]), today).complete).toBe(false);
    expect(suggestStage(profile([["Clerk", "2020", "2022"]]), today)).toMatchObject({ complete: true, months: 25 });
  });
});
