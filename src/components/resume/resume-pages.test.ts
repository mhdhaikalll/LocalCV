import { produce } from "immer";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as model from "@/lib/model";
import type { Workspace } from "@/lib/model";
import { layoutResume, TEMPLATE_LIST } from "@/lib/render";
import { sampleWorkspace } from "@/lib/render/sample.fixture";
import { ResumePages } from "./ResumePages";

const TEMPLATES = TEMPLATE_LIST.map((spec) => spec.id);

function draw(ws: Workspace): Document {
  const resolved = model.resolveResume(ws.profile, ws.resumes[0]);
  const html = renderToStaticMarkup(
    createElement(ResumePages, {
      layout: layoutResume(resolved),
      dateFormat: resolved.design.dateFormat,
    }),
  );
  return new DOMParser().parseFromString(html, "text/html");
}

const edit = (ws: Workspace, recipe: (draft: Workspace) => void) => produce(ws, recipe);
const withTemplate = (templateId: (typeof TEMPLATES)[number]) =>
  edit(sampleWorkspace(), (ws) => model.updateDesign(ws, "base", { templateId }));
const texts = (doc: Document, selector: string) =>
  [...doc.querySelectorAll(selector)].map((node) => node.textContent);

describe.each(TEMPLATES)("%s template", (templateId) => {
  const ws = withTemplate(templateId);

  it("prints every section, entry, point, field and link", () => {
    const text = draw(ws).body.textContent!;
    for (const expected of [
      "Nur Contoh", "Senior Accountant", "+60 12-345 6789", "linkedin.com/in/nur-contoh",
      "closes the books on time", "Teratai Holdings", "Mar 2021 – Present", "ERP: SAP",
      "Reconciled 45 vendor accounts.", "Bakti & Partners", "2018 – 2021",
      "BAcc (Hons)", "Accounting · CGPA: 3.72", "Systems: SAP, Excel", "Reporting: MFRS",
      "ACCA — ACCA Global (2020)", "https://example.com/verify", "Malay, English",
      "Aminah Contoh", "a@example.com",
    ]) {
      expect(text).toContain(expected);
    }
  });

  it("changes the output when any two neighbouring sections swap", () => {
    const before = texts(draw(ws), "[data-section]");
    const order = ws.resumes[0].layout.map((placement) => placement.sectionId);
    const regions = new Map(ws.resumes[0].layout.map((p) => [p.sectionId, p.region]));
    const twoColumns = Boolean(TEMPLATE_LIST.find((spec) => spec.id === templateId)!.side);
    let swaps = 0;
    for (let i = 0; i < order.length - 1; i++) {
      // Between columns there is no order to change.
      if (twoColumns && regions.get(order[i]) !== regions.get(order[i + 1])) continue;
      const swapped = [...order];
      [swapped[i], swapped[i + 1]] = [swapped[i + 1], swapped[i]];
      const after = texts(
        draw(edit(ws, (draft) => model.reorderSections(draft, "base", swapped))),
        "[data-section]",
      );
      expect(after).not.toEqual(before);
      expect([...after].sort()).toEqual([...before].sort());
      swaps += 1;
    }
    expect(swaps).toBeGreaterThan(2);
  });

  it("changes the output when entries, points or skills move", () => {
    for (const [parent, order] of [
      ["experience", ["job-2", "job-1"]],
      ["job-1", ["job-1-p2", "job-1-p1"]],
      ["skills", ["sk-2", "sk-1"]],
      ["sk-1", ["sk-1-2", "sk-1-1"]],
      ["languages", ["lang-2", "lang-1"]],
    ] as const) {
      const moved = edit(ws, (draft) => model.reorderChildren(draft, "base", parent, [...order]));
      expect(draw(moved).body.textContent, parent).not.toBe(draw(ws).body.textContent);
    }
  });

  it("uses one h1, real headings and real lists, with no tables", () => {
    const doc = draw(ws);
    expect(texts(doc, "h1")).toEqual(["Nur Contoh"]);
    expect(texts(doc, "h2")).toHaveLength(7);
    expect(doc.querySelectorAll("table")).toHaveLength(0);
    expect(doc.querySelectorAll("ul > li")).toHaveLength(3);
  });
});

describe("columns", () => {
  it("moves a section to the other column", () => {
    const ws = withTemplate("two-column");
    const moved = edit(ws, (draft) =>
      model.updatePlacement(draft, "base", "skills", { region: "main" }),
    );
    // The main column comes first in the document.
    const ids = (doc: Document) =>
      [...doc.querySelectorAll<HTMLElement>("[data-section]")].map((node) => node.dataset.section);
    expect(ids(draw(ws))).toEqual([
      "summary", "experience", "references", "education", "skills", "certifications", "languages",
    ]);
    expect(ids(draw(moved)).slice(0, 4)).toEqual(["summary", "experience", "skills", "references"]);
  });

  it("keeps the overall order when a template has one column", () => {
    const doc = draw(withTemplate("classic"));
    expect(texts(doc, "h2")).toEqual([
      "Summary", "Experience", "Education", "Skills", "Certifications", "Languages", "References",
    ]);
  });
});

describe("safety", () => {
  it("never turns stored text into markup or an unsafe link", () => {
    const ws = edit(sampleWorkspace(), (draft) => {
      model.setText(draft, "base", "job-1-p1", [
        { text: "<img src=x onerror=alert(1)>" },
        { text: "click", href: "javascript:alert(1)" },
      ]);
      model.updateContact(draft, { website: "javascript:alert(1)" });
      model.updateEntryFacts(draft, "job-1", { link: { url: "javascript:alert(1)", label: "x" } });
    });
    const doc = draw(ws);
    expect(doc.querySelectorAll("img")).toHaveLength(0);
    const hrefs = [...doc.querySelectorAll("a")].map((a) => a.getAttribute("href")!);
    expect(hrefs.every((href) => /^(https?:\/\/|mailto:|tel:)/.test(href))).toBe(true);
    expect(hrefs.some((href) => href.includes("alert"))).toBe(false);
  });
});
