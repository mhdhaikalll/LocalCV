import { describe, expect, it } from "vitest";
import { DisciplineIdSchema, StageSchema } from "@/lib/model";
import { termId } from "@/lib/matching";
import { TEMPLATE_REGISTRY } from "@/lib/templates/registry";
import { DISCIPLINE_PACKS, vocabularyFor } from ".";

const packs = Object.values(DISCIPLINE_PACKS);

describe.each(packs)("$id pack", (pack) => {
  const vocabulary = vocabularyFor(pack.id);

  it("has a recipe for every stage, with no section twice", () => {
    for (const stage of StageSchema.options) {
      const roles = pack.recipes[stage].map((section) => section.role);
      expect(new Set(roles).size, stage).toBe(roles.length);
      expect(roles).toContain("experience");
      expect(roles).toContain("education");
    }
  });

  it("puts education before experience only for early careers", () => {
    const leads = (stage: "entry" | "mid" | "senior") => {
      const roles = pack.recipes[stage].map((section) => section.role);
      return roles.indexOf("education") < roles.indexOf("experience");
    };
    expect([leads("entry"), leads("mid"), leads("senior")]).toEqual([true, false, false]);
  });

  it("only refers to terms, roles, fields and templates that exist", () => {
    for (const { about } of pack.metricPrompts) {
      for (const label of about) expect(vocabulary.terms.has(termId(label)), label).toBe(true);
    }
    const allRoles = Object.values(pack.recipes).flat().map((section) => section.role);
    for (const { id, check } of pack.rubric) {
      if (check.type === "section") expect(allRoles, id).toContain(check.role);
      if (check.type === "field") {
        const keys = pack.entryFields[check.role]?.map((field) => field.key);
        expect(keys, id).toContain(check.key);
      }
    }
    const templates = TEMPLATE_REGISTRY.map((template) => template.id);
    for (const design of pack.designs) expect(templates).toContain(design);
  });

  it("has no verb that is both strong and weak", () => {
    const weak = pack.verbs.weak.map((verb) => verb.toLowerCase());
    for (const verb of pack.verbs.strong) expect(weak).not.toContain(verb.toLowerCase());
  });

  it("is labelled as a suggestion until someone in the field reviews it", () => {
    expect(pack.reviewed).toBe(false);
  });
});

describe("vocabularies", () => {
  it.each(DisciplineIdSchema.options)("%s: implied terms all exist", (id) => {
    const { terms } = vocabularyFor(id);
    for (const term of terms.values()) {
      for (const other of term.implies) expect(terms.has(other), `${term.label} → ${other}`).toBe(true);
    }
  });

  it.each(DisciplineIdSchema.options)("%s: every term is found by its own name", (id) => {
    const vocabulary = vocabularyFor(id);
    for (const term of vocabulary.terms.values()) {
      expect(vocabulary.lookup(term.label), term.label).toContain(term.id);
    }
  });
});
