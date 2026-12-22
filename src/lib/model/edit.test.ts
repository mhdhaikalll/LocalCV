import { beforeEach, describe, expect, it } from "vitest";
import * as edit from "./edit";
import { fromPlain, toPlain } from "./rich-text";
import { applyOrder, resolveResume } from "./resolve";
import type { Entry, Point, Workspace } from "./schema";
import { createWorkspace, profileIds, repairWorkspace } from "./workspace";

const point = (id: string, text = id): Point => ({ id, text: fromPlain(text), level: 0, tags: [] });
const entry = (id: string, points: Point[] = []): Entry => ({
  id, title: fromPlain(`Title ${id}`), organisation: `Org ${id}`, location: "", current: false,
  summary: [], fields: [], points,
});

let ws: Workspace;
let base: string;
let jobA: string;
let jobB: string;
let experience: string;

beforeEach(() => {
  ws = createWorkspace();
  base = ws.activeResumeId;
  experience = ws.profile.sections.find((s) => s.role === "experience")!.id;
  edit.addItem(ws, base, experience, entry("e1", [point("p1"), point("p2"), point("p3")]));
  edit.addItem(ws, base, experience, entry("e2", [point("q1")]));
  jobA = edit.createTailoredResume(ws, base, { name: "Job A" })!;
  jobB = edit.createTailoredResume(ws, base, { name: "Job B" })!;
});

const resolve = (id: string) => resolveResume(ws.profile, edit.getResume(ws, id)!);
/** What a resume prints, as one flat list of lines. */
const lines = (id: string) =>
  resolve(id).sections.flatMap((section) =>
    section.kind === "entries"
      ? section.items.flatMap((e) => [toPlain(e.title), ...e.points.map((p) => toPlain(p.text))])
      : [],
  );
const everyone = () => [base, jobA, jobB].map((id) => JSON.stringify(resolve(id).sections));

describe("wording", () => {
  it("in a tailored resume changes only that resume", () => {
    const profile = JSON.stringify(ws.profile);
    const [b, , other] = everyone();
    edit.setText(ws, jobA, "p1", fromPlain("For job A"));
    edit.setText(ws, jobA, "e1", fromPlain("Lead"), "title");
    expect(lines(jobA)).toContain("For job A");
    expect(lines(jobA)).toContain("Lead");
    expect(JSON.stringify(ws.profile)).toBe(profile);
    expect([everyone()[0], everyone()[2]]).toEqual([b, other]);
  });

  it("in the base resume reaches every resume that has not reworded it", () => {
    edit.setText(ws, jobA, "p1", fromPlain("For job A"));
    edit.setText(ws, base, "p1", fromPlain("New base"));
    expect(lines(base)).toContain("New base");
    expect(lines(jobB)).toContain("New base");
    expect(lines(jobA)).toContain("For job A");
  });

  it("stops being an override when typed back or reset", () => {
    edit.setText(ws, jobA, "p1", fromPlain("x"));
    edit.setText(ws, jobA, "p1", fromPlain("p1"));
    expect(edit.getResume(ws, jobA)!.overrides).toEqual({});
    edit.setText(ws, jobA, "p1", fromPlain("x"));
    edit.resetText(ws, jobA, "p1");
    expect(lines(jobA)).toContain("p1");
  });

  it("can be promoted to every resume", () => {
    edit.setText(ws, jobA, "p1", fromPlain("Better"));
    edit.promoteText(ws, jobA, "p1");
    expect([base, jobA, jobB].every((id) => lines(id).includes("Better"))).toBe(true);
    expect(edit.getResume(ws, jobA)!.overrides).toEqual({});
  });
});

describe("facts", () => {
  it("change everywhere, whichever resume is open", () => {
    edit.updateContact(ws, { phone: "012" });
    edit.updateEntryFacts(ws, "e1", { organisation: "Renamed", start: { text: "2020", year: 2020 } });
    for (const id of [base, jobA, jobB]) {
      expect(resolve(id).contact.phone).toBe("012");
      expect(JSON.stringify(resolve(id))).toContain("Renamed");
    }
  });
});

describe("adding", () => {
  it("from a tailored resume starts hidden in the others", () => {
    edit.addPoint(ws, jobA, "e1", point("new"), "p1");
    edit.addItem(ws, jobA, experience, entry("e3"));
    expect(lines(jobA)).toEqual(["Title e1", "p1", "new", "p2", "p3", "Title e2", "q1", "Title e3"]);
    expect(lines(base).concat(lines(jobB)).some((l) => l === "new" || l === "Title e3")).toBe(false);
    edit.setHidden(ws, base, "new", false);
    expect(lines(base)).toContain("new");
  });

  it("a section from a tailored resume is placed but not shown in the others", () => {
    const id = edit.addSection(ws, jobA, { role: "awards", kind: "list", title: "Awards" })!;
    edit.addItem(ws, jobA, id, { id: "award", text: "Prize" });
    edit.setHidden(ws, base, "award", false);
    expect(resolve(jobA).sections.map((s) => s.title)).toContain("Awards");
    expect(resolve(base).sections.map((s) => s.title)).not.toContain("Awards");
    edit.updatePlacement(ws, base, id, { visible: true });
    expect(resolve(base).sections.map((s) => s.title)).toContain("Awards");
  });
});

describe("order, headings and visibility", () => {
  it("in a tailored resume stay in that resume", () => {
    const [b, , other] = everyone();
    edit.reorderChildren(ws, jobA, experience, ["e2", "e1"]);
    edit.reorderChildren(ws, jobA, "e1", ["p3", "p1", "p2"]);
    edit.setHidden(ws, jobA, "p2", true);
    edit.renameSection(ws, jobA, experience, "Work History");
    expect(lines(jobA)).toEqual(["Title e2", "q1", "Title e1", "p3", "p1"]);
    expect(resolve(jobA).sections[0].title).toBe("Work History");
    expect([everyone()[0], everyone()[2]]).toEqual([b, other]);
  });

  it("in the base resume are inherited unless a resume has its own order", () => {
    edit.reorderChildren(ws, jobA, "e1", ["p2", "p1", "p3"]);
    edit.reorderChildren(ws, base, "e1", ["p3", "p2", "p1"]);
    expect(lines(jobB).slice(1, 4)).toEqual(["p3", "p2", "p1"]);
    expect(lines(jobA).slice(1, 4)).toEqual(["p2", "p1", "p3"]);
  });

  it("puts later additions after the item they follow, not at the end", () => {
    const items = ["a", "b", "new", "c"].map((id) => ({ id }));
    expect(applyOrder(items, ["c", "b", "a", "gone"]).map((i) => i.id)).toEqual(["c", "b", "new", "a"]);
    expect(applyOrder([{ id: "new" }, { id: "a" }], ["a"]).map((i) => i.id)).toEqual(["new", "a"]);
  });

  it("reorders sections and keeps their placement settings", () => {
    const order = edit.getResume(ws, jobA)!.layout.map((p) => p.sectionId).reverse();
    edit.updatePlacement(ws, jobA, experience, { region: "side" });
    edit.reorderSections(ws, jobA, order);
    const { layout } = edit.getResume(ws, jobA)!;
    expect(layout.map((p) => p.sectionId)).toEqual(order);
    expect(layout.find((p) => p.sectionId === experience)).toEqual({ sectionId: experience, region: "side", visible: true });
  });
});

describe("what is left out", () => {
  it("omits blank points, blank entries and empty sections", () => {
    edit.addPoint(ws, base, "e2", point("blank", "  "));
    edit.addItem(ws, base, experience, { ...entry("e4"), title: [], organisation: "" });
    expect(resolve(base).sections).toHaveLength(1);
    expect(lines(base)).toEqual(["Title e1", "p1", "p2", "p3", "Title e2", "q1"]);
  });
});

describe("deleting", () => {
  it("names the resumes affected, then removes every trace", () => {
    edit.setHidden(ws, jobB, "e1", true);
    edit.setText(ws, jobA, "p1", fromPlain("x"));
    edit.reorderChildren(ws, jobA, "e1", ["p2", "p1", "p3"]);
    expect(edit.resumesShowing(ws, "p1").map((r) => r.name)).toEqual(["Main resume", "Job A"]);
    edit.deleteForever(ws, "e1");
    expect(JSON.stringify(ws)).not.toMatch(/"(e1|p1|p2|p3)(:title)?"/);
    expect(lines(jobA)).toEqual(["Title e2", "q1"]);
  });

  it("removes a section from every layout", () => {
    edit.deleteForever(ws, experience);
    expect(JSON.stringify(ws)).not.toContain(experience);
  });

  it("never deletes the base resume, and falls back to it", () => {
    edit.deleteResume(ws, base);
    expect(ws.resumes).toHaveLength(3);
    edit.deleteResume(ws, jobB);
    expect(ws.resumes).toHaveLength(2);
    expect(ws.activeResumeId).toBe(base);
  });
});

describe("tailored resumes", () => {
  it("copy the source's choices and then go their own way", () => {
    edit.setText(ws, jobA, "p1", fromPlain("A wording"));
    const copy = edit.createTailoredResume(ws, jobA, { name: "Job C" })!;
    expect(lines(copy)).toEqual(lines(jobA));
    edit.setText(ws, copy, "p1", fromPlain("C wording"));
    edit.updateDesign(ws, copy, { fontSize: 14 });
    expect(lines(jobA)).toContain("A wording");
    expect(edit.getResume(ws, jobA)!.design.fontSize).not.toBe(14);
  });
});

describe("repairWorkspace", () => {
  it("fixes references without dropping content", () => {
    const text = profileIds(ws.profile).length;
    const resume = edit.getResume(ws, jobA)!;
    resume.layout = [{ sectionId: "ghost", region: "main", visible: true }];
    resume.selection = { hidden: ["ghost", "p1", "p1"], order: { ghost: ["p1"], e1: ["ghost", "p2"] } };
    resume.overrides = { ghost: [], "e1:title": fromPlain("kept") };
    resume.kind = "base";
    ws.activeResumeId = "ghost";
    repairWorkspace(ws);
    expect(resume.layout.map((p) => p.sectionId)).toEqual(ws.profile.sections.map((s) => s.id));
    expect(resume.selection).toEqual({ hidden: ["p1"], order: { e1: ["p2"] } });
    expect(Object.keys(resume.overrides)).toEqual(["e1:title"]);
    expect(ws.resumes.filter((r) => r.kind === "base")).toHaveLength(1);
    expect(ws.activeResumeId).toBe(base);
    expect(profileIds(ws.profile)).toHaveLength(text);
  });
});

describe("lines", () => {
  const ids = (id: string, item = "e1") =>
    edit.orderedPoints(edit.getResume(ws, id)!, edit.findItem(ws, item) as Entry).map((p) => p.id);
  const shown = (id: string) =>
    resolve(id).sections.flatMap((s) => (s.kind === "entries" ? s.items : [])).flatMap((e) => e.points);

  it("inserts several in a row, first or after one", () => {
    edit.insertPoints(ws, base, "e1", [point("a"), point("b")], "p1");
    edit.insertPoints(ws, base, "e1", [point("z")], null);
    expect(ids(base)).toEqual(["z", "p1", "a", "b", "p2", "p3"]);
  });

  it("inserted from a tailored resume, stays hidden elsewhere and follows its order", () => {
    edit.reorderChildren(ws, jobA, "e1", ["p3", "p2", "p1"]);
    const before = lines(base);
    edit.insertPoints(ws, jobA, "e1", [point("new")], "p3");
    expect(ids(jobA)).toEqual(["p3", "new", "p2", "p1"]);
    expect(lines(base)).toEqual(before);
    expect(lines(jobB)).not.toContain("new");
  });

  it("moves inside one resume without touching the others", () => {
    const [b, , other] = everyone();
    edit.movePoint(ws, jobA, "p3", "e1", 0);
    expect(ids(jobA)).toEqual(["p3", "p1", "p2"]);
    expect([everyone()[0], everyone()[2]]).toEqual([b, other]);
  });

  it("moves to another entry in every resume, keeping its wording", () => {
    edit.setText(ws, jobA, "p2", fromPlain("Mine"));
    edit.movePoint(ws, jobA, "p2", "e2", 0);
    expect(ids(jobA, "e2")).toEqual(["p2", "q1"]);
    expect(ids(jobA)).toEqual(["p1", "p3"]);
    expect(lines(jobA)).toContain("Mine");
    expect(lines(base).filter((line) => line === "p2")).toHaveLength(1);
    expect(repairWorkspace(ws)).toEqual(ws);
  });

  it("duplicates the wording shown here", () => {
    edit.setText(ws, jobA, "p1", fromPlain("Mine"));
    const copy = edit.duplicatePoint(ws, jobA, "e1", "p1")!;
    expect(ids(jobA)).toEqual(["p1", copy, "p2", "p3"]);
    expect(lines(jobA).filter((line) => line === "Mine")).toHaveLength(2);
    expect(lines(base)).not.toContain("Mine");
  });

  it("indents for one tailored resume, or for all from the base", () => {
    const level = (id: string) => shown(id).find((p) => p.id === "p2")!.level;
    edit.setPointLevel(ws, jobA, "p2", 1);
    expect([base, jobA, jobB].map(level)).toEqual([0, 1, 0]);
    edit.setPointLevel(ws, jobA, "p2", 0);
    expect(edit.getResume(ws, jobA)!.design.points).toEqual({});
    edit.setPointLevel(ws, base, "p2", 1);
    expect([base, jobA, jobB].map(level)).toEqual([1, 1, 1]);
  });

  it("removing an emptied line never loses wording another resume has", () => {
    edit.setText(ws, jobA, "p1", []);
    edit.removeEmptyLine(ws, jobA, "p1");
    expect(lines(jobA)).not.toContain("p1");
    expect(lines(base)).toContain("p1");

    edit.setText(ws, jobA, "p2", fromPlain("Only here"));
    edit.setText(ws, base, "p2", []);
    edit.removeEmptyLine(ws, base, "p2");
    expect(lines(jobA)).toContain("Only here");

    edit.setText(ws, base, "p3", []);
    edit.removeEmptyLine(ws, base, "p3");
    expect(ids(base)).not.toContain("p3");
  });
});

describe("styles", () => {
  it("are set, returned to inherited, and leave nothing behind", () => {
    const design = () => edit.getResume(ws, base)!.design;
    edit.updateSectionStyle(ws, base, experience, { bullet: "dash", heading: false });
    edit.updateSectionStyle(ws, base, null, { bullet: "square" });
    edit.updateEntryStyle(ws, base, "e1", { textSize: 0.9 });
    edit.updatePointStyle(ws, base, "p1", { strong: true });
    edit.updateHeaderStyle(ws, base, { align: "right" });
    expect(design().sections[experience]).toEqual({ bullet: "dash", heading: false });
    edit.updateSectionStyle(ws, base, experience, { bullet: undefined, heading: undefined });
    edit.updateSectionStyle(ws, base, null, { bullet: undefined });
    edit.updateEntryStyle(ws, base, "e1", { textSize: undefined });
    edit.updatePointStyle(ws, base, "p1", { strong: undefined });
    edit.updateHeaderStyle(ws, base, { align: undefined });
    expect(design()).toMatchObject({ sections: {}, allSections: {}, entries: {}, points: {}, header: {} });
  });

  it("go when what they style is deleted", () => {
    edit.updateEntryStyle(ws, jobA, "e1", { textSize: 0.9 });
    edit.updatePointStyle(ws, jobA, "p1", { strong: true });
    edit.deleteForever(ws, "e1");
    const { entries, points } = edit.getResume(ws, jobA)!.design;
    expect([entries, points]).toEqual([{}, {}]);
  });
});
