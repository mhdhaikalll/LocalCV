import { describe, expect, it } from "vitest";
import { DisciplineIdSchema, headingIn, labelIn, MALAY_HEADINGS, StageSchema } from "@/lib/model";
import { termId } from "@/lib/matching";
import { TEMPLATE_LIST } from "@/lib/render";
import {
  allFieldSpecs, allRecipeSections, DISCIPLINE_PACKS, FIELD_ORDER, packFor, vocabularyFor, type DisciplinePack,
} from ".";

const packs: [string, DisciplinePack][] = Object.values(DISCIPLINE_PACKS).flatMap((pack) => [
  [pack.id, pack] as [string, DisciplinePack],
  ...(pack.tracks ?? []).map(({ id }): [string, DisciplinePack] => [
    `${pack.id}/${id}`,
    packFor({ discipline: pack.id, track: id }),
  ]),
]);

describe.each(packs)("%s", (_, pack) => {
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
    const templates = TEMPLATE_LIST.map((template) => template.id);
    for (const design of pack.designs) expect(templates).toContain(design);
  });

  it("has no verb that is both strong and weak", () => {
    const weak = pack.verbs.weak.map((verb) => verb.toLowerCase());
    for (const verb of pack.verbs.strong) expect(weak).not.toContain(verb.toLowerCase());
  });

  it("has no two checks, facts or questions the same", () => {
    const ids = pack.rubric.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [role, specs] of Object.entries(pack.entryFields)) {
      expect(new Set(specs.map(({ key }) => key)).size, role).toBe(specs.length);
    }
  });

  it("is labelled as a suggestion until someone in the field reviews it", () => {
    expect(pack.reviewed).toBe(false);
  });
});

describe("specialities", () => {
  it("keep everything the field has that they do not change", () => {
    const audit = packFor({ discipline: "accounting", track: "audit" });
    const { accounting } = DISCIPLINE_PACKS;
    expect(audit.label).toBe("Audit");
    expect(audit.recipes.entry).toBe(accounting.recipes.entry);
    expect(audit.recipes.mid).not.toBe(accounting.recipes.mid);
    expect(audit.entryFields.education).toBe(accounting.entryFields.education);
    expect(audit.verbs.strong).toEqual(expect.arrayContaining(accounting.verbs.strong));
    expect(audit.verbs.strong[0]).toBe("Audited");
  });

  it("drop only checks the field really has", () => {
    for (const { rubric, tracks = [] } of Object.values(DISCIPLINE_PACKS)) {
      const ids = rubric.map(({ id }) => id);
      for (const track of tracks) {
        for (const id of track.rubric?.drop ?? []) expect(ids, track.id).toContain(id);
      }
    }
  });

  it("fall back to the field when unknown, as in a file from elsewhere", () => {
    expect(packFor({ discipline: "it", track: "audit" })).toBe(DISCIPLINE_PACKS.it);
    expect(packFor({ discipline: "general", track: "__proto__" })).toBe(DISCIPLINE_PACKS.general);
  });

  it("every field is offered once", () => {
    expect([...FIELD_ORDER].sort()).toEqual([...DisciplineIdSchema.options].sort());
  });
});

describe("Malay", () => {
  it("covers every heading and label we give", () => {
    const headings = allRecipeSections().map(({ title }) => title);
    expect(headings.filter((title) => headingIn("ms", title) === title)).toEqual([]);
    const labels = allFieldSpecs().map(({ label }) => label);
    expect(labels.filter((label) => labelIn("ms", label) === label)).toEqual([]);
  });

  it("turns every heading back into the one it came from", () => {
    expect(new Set(Object.values(MALAY_HEADINGS)).size).toBe(Object.keys(MALAY_HEADINGS).length);
    for (const title of Object.keys(MALAY_HEADINGS)) {
      expect(headingIn("en", headingIn("ms", title))).toBe(title);
    }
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
