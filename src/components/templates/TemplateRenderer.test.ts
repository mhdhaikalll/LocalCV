import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  createDefaultSettings,
  createEmptyDocument,
  TemplateIdSchema,
  type ResumeDocument,
  type SectionId,
  type TemplateId,
} from "@/lib/schema";
import { ResumePreview } from "./index";

/** One recognisable string per section, so order can be read from the markup. */
const MARKERS: Record<SectionId, string> = {
  summary: "MARK-summary",
  experience: "MARK-experience",
  education: "MARK-education",
  projects: "MARK-projects",
  skills: "MARK-skills",
  certifications: "MARK-certifications",
  extracurriculars: "MARK-extracurriculars",
  additional: "MARK-additional",
  references: "MARK-references",
  languages: "MARK-languages",
  interests: "MARK-interests",
};

function filledDocument(): ResumeDocument {
  const doc = createEmptyDocument();
  doc.contact.name = "Test Person";
  doc.summary = MARKERS.summary;
  doc.experience = [
    { id: "x", role: "Role", company: MARKERS.experience, isCurrent: false, bullets: [] },
  ];
  doc.education = [{ id: "e", school: MARKERS.education, isCurrent: false, bullets: [] }];
  doc.projects = [{ id: "p", name: MARKERS.projects, bullets: [] }];
  doc.skills = [{ id: "s", category: "Tools", items: [MARKERS.skills] }];
  doc.certifications = [{ id: "c", name: MARKERS.certifications }];
  doc.extracurriculars = [{ id: "a", organization: MARKERS.extracurriculars, bullets: [] }];
  doc.additional = {
    heading: "Awards",
    entries: [{ id: "d", title: MARKERS.additional, bullets: [] }],
  };
  doc.references = [{ id: "r", name: MARKERS.references }];
  doc.languages = [MARKERS.languages];
  doc.interests = [MARKERS.interests];
  return doc;
}

function render(doc: ResumeDocument, templateId: TemplateId): string {
  return renderToStaticMarkup(
    createElement(ResumePreview, {
      document: doc,
      settings: { ...createDefaultSettings(), templateId },
    }),
  );
}

function renderedOrder(html: string): SectionId[] {
  return [...html.matchAll(/MARK-(\w+)/g)].map((match) => match[1] as SectionId);
}

const RAIL: SectionId[] = ["skills", "certifications", "languages", "interests", "education"];

describe("section order", () => {
  for (const templateId of TemplateIdSchema.options) {
    const columns = templateId === "two-column" || templateId === "photo-sidebar";

    it(`${templateId} follows the user's order`, () => {
      const doc = filledDocument();
      doc.sectionOrder = [...doc.sectionOrder].reverse();

      const expected = columns
        ? [
            ...doc.sectionOrder.filter((id) => RAIL.includes(id)),
            ...doc.sectionOrder.filter((id) => !RAIL.includes(id)),
          ]
        : doc.sectionOrder;
      expect(renderedOrder(render(doc, templateId))).toEqual(expected);
    });

    it(`${templateId} omits a hidden section and prints every other one once`, () => {
      const doc = filledDocument();
      doc.sectionVisibility.education = false;
      const order = renderedOrder(render(doc, templateId));
      expect(order).not.toContain("education");
      expect([...order].sort()).toEqual(
        doc.sectionOrder.filter((id) => id !== "education").sort(),
      );
    });
  }
});

describe("certification links", () => {
  it("prints the link as clickable text", () => {
    const doc = filledDocument();
    doc.certifications[0].link = "https://verify.example.com/abc";
    const html = render(doc, "classic");
    expect(html).toContain('href="https://verify.example.com/abc"');
    expect(html).toContain(">https://verify.example.com/abc</a>");
  });

  it("prints no link when there is none", () => {
    expect(render(filledDocument(), "classic")).not.toContain("<a ");
  });
});
