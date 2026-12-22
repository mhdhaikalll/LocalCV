import { produce } from "immer";
import { describe, expect, it } from "vitest";
import * as model from "@/lib/model";
import { DesignSchema, resolveResume, type Workspace } from "@/lib/model";
import { contactItems } from "./contact";
import { layoutResume, reuseUnchanged, type Piece } from "./layout";
import { sampleWorkspace } from "./sample.fixture";
import { entryStyle, headerStyle, inheritedSectionStyle, pageMetrics, sectionStyle } from "./styles";

const layoutOf = (ws: Workspace) => layoutResume(resolveResume(ws.profile, ws.resumes[0]));
const edit = (recipe: (ws: Workspace) => void) => produce(sampleWorkspace(), recipe);
const pieces = (ws: Workspace, sectionId: string) =>
  layoutOf(ws).sections.find((section) => section.id === sectionId)!.pieces;
const point = (ws: Workspace, id: string) =>
  layoutOf(ws)
    .sections.flatMap((section) => section.pieces)
    .find((piece) => piece.id === id) as Extract<Piece, { kind: "point" }>;

describe("style cascade", () => {
  it("lets each layer override the one below, and reset returns to it", () => {
    const steps: [(ws: Workspace) => void, string][] = [
      [() => {}, "disc"],
      [(ws) => model.updateSectionStyle(ws, "base", null, { bullet: "square" }), "square"],
      [(ws) => model.updateSectionStyle(ws, "base", "experience", { bullet: "dash" }), "dash"],
      [(ws) => model.updateEntryStyle(ws, "base", "job-1", { bullet: "number" }), "number"],
      [(ws) => model.updatePointStyle(ws, "base", "job-1-p1", { bullet: "none" }), "none"],
      [(ws) => model.updatePointStyle(ws, "base", "job-1-p1", { bullet: undefined }), "number"],
      [(ws) => model.updateEntryStyle(ws, "base", "job-1", { bullet: undefined }), "dash"],
      [(ws) => model.updateSectionStyle(ws, "base", "experience", { bullet: undefined }), "square"],
      [(ws) => model.updateSectionStyle(ws, "base", null, { bullet: undefined }), "disc"],
    ];
    let ws = sampleWorkspace();
    for (const [step, expected] of steps) {
      ws = produce(ws, step);
      expect(point(ws, "job-1-p1").style.bullet).toBe(expected);
    }
    // Nothing is left behind by resetting everything.
    expect(ws.resumes[0].design).toEqual(sampleWorkspace().resumes[0].design);
  });

  it("only touches the section, entry or point it was set on", () => {
    const ws = edit((draft) => {
      model.updateEntryStyle(draft, "base", "job-1", { bullet: "dash" });
    });
    expect(point(ws, "job-1-p2").style.bullet).toBe("dash");
    expect(point(ws, "job-2-p1").style.bullet).toBe("disc");
  });

  it("gives the side column its own alignment until the user sets one", () => {
    const design = DesignSchema.parse({ templateId: "two-column" });
    expect(inheritedSectionStyle(design, "side").align).toBe("left");
    expect(inheritedSectionStyle(design, "main").align).toBe("justify");
    const set = { ...design, allSections: { align: "justify" as const } };
    expect(sectionStyle(set, "x", "side").align).toBe("justify");
  });

  it("does not pass page breaks down to entries", () => {
    const design = DesignSchema.parse({ allSections: { startOnNewPage: true, keepTogether: true } });
    const entry = entryStyle(sectionStyle(design, "x", "main"), undefined);
    expect(entry).toMatchObject({ startOnNewPage: false, keepTogether: true });
  });

  it("sets top and bottom margins apart from the sides", () => {
    expect(pageMetrics(DesignSchema.parse({ margins: 18 }))).toMatchObject({ marginXPx: 24, marginYPx: 24 });
    expect(pageMetrics(DesignSchema.parse({ margins: 18, marginY: 36 }))).toMatchObject({
      marginXPx: 24,
      marginYPx: 48,
    });
  });

  it("prints only the contact details asked for, in that order", () => {
    const { contact } = sampleWorkspace().profile;
    const header = headerStyle(DesignSchema.parse({ header: { contact: ["email", "github", "phone"] } }));
    expect(contactItems(contact, header.contact)).toEqual([
      { key: "email", text: "nur@example.com", href: "mailto:nur@example.com" },
      { key: "phone", text: "+60 12-345 6789", href: "tel:+60123456789" },
    ]);
  });
});

describe("layout", () => {
  it("numbers points per level and restarts nested ones", () => {
    const ws = edit((draft) => {
      const text = (value: string) => ({ text: [{ text: value }], tags: [] });
      model.insertPoints(
        draft, "base", "job-1",
        [
          { id: "a", level: 1, ...text("a") },
          { id: "b", level: 1, ...text("b") },
        ],
        "job-1-p1",
      );
      model.insertPoints(draft, "base", "job-1", [{ id: "c", level: 1, ...text("c") }], "job-1-p2");
    });
    const numbers = ["job-1-p1", "a", "b", "job-1-p2", "c"].map((id) => point(ws, id).number);
    expect(numbers).toEqual([1, 1, 2, 2, 1]);
  });

  it("ties a heading to its first item, and to nothing else", () => {
    const [heading, job] = pieces(sampleWorkspace(), "experience");
    expect(heading).toMatchObject({ kind: "heading", keepWithNext: true, group: job.group });
  });

  it("starts the heading on a new page with a first entry that asks for one", () => {
    const ws = edit((draft) => model.updateEntryStyle(draft, "base", "job-1", { startOnNewPage: true }));
    const [heading, job] = pieces(ws, "experience");
    expect(heading.startOnNewPage).toBe(true);
    expect(job.startOnNewPage).toBe(false);
  });

  it("keeps a hidden heading out and a kept-together section in one group", () => {
    const ws = edit((draft) => {
      model.updateSectionStyle(draft, "base", "experience", { heading: false, keepTogether: true });
    });
    const list = pieces(ws, "experience");
    expect(list[0].kind).toBe("entry");
    expect(new Set(list.map((piece) => piece.group))).toEqual(new Set(["experience"]));
  });
});

describe("reuseUnchanged", () => {
  it("returns the same objects for everything an edit did not touch", () => {
    const before = sampleWorkspace();
    const after = produce(before, (draft) => {
      model.setText(draft, "base", "job-1-p1", [{ text: "Changed" }]);
    });
    const first = layoutOf(before);
    const second = reuseUnchanged(first, layoutOf(after));
    expect(second).not.toBe(first);
    const changed = second.sections.filter((section, i) => section !== first.sections[i]);
    expect(changed.map((section) => section.id)).toEqual(["experience"]);
    expect(second.page).toBe(first.page);
    expect(second.contact).toBe(first.contact);
    expect(reuseUnchanged(second, layoutOf(after))).toBe(second);
  });

  it("notices a removed key and a shorter list", () => {
    expect(reuseUnchanged({ a: 1, b: 2 }, { a: 1 })).toEqual({ a: 1 });
    expect(reuseUnchanged([1, 2], [1])).toEqual([1]);
    expect(reuseUnchanged({ a: undefined }, { b: undefined })).toEqual({ b: undefined });
  });
});
