import {
  createBaseResume,
  DesignSchema,
  EntrySchema,
  fromPlain,
  parseDate,
  ContactSchema,
  type Entry,
  type Profile,
  type Section,
  type Workspace,
} from "@/lib/model";

/** A resume with one section of every kind. Ids are readable on purpose. */
function entry(id: string, values: Partial<Omit<Entry, "title">> & { title: string }): Entry {
  return EntrySchema.parse({ ...values, id, title: fromPlain(values.title) });
}

const points = (id: string, texts: string[]) =>
  texts.map((text, i) => ({ id: `${id}-p${i + 1}`, text: fromPlain(text), level: 0 as const, tags: [] }));

export function sampleSections(): Section[] {
  return [
    {
      id: "summary",
      role: "summary",
      kind: "text",
      title: "Summary",
      items: [{ id: "sum-1", text: fromPlain("Accountant who closes the books on time.") }],
    },
    {
      id: "experience",
      role: "experience",
      kind: "entries",
      title: "Experience",
      items: [
        entry("job-1", {
          title: "Senior Accountant",
          organisation: "Teratai Holdings",
          location: "Kuala Lumpur",
          start: parseDate("Mar 2021"),
          current: true,
          fields: [{ key: "erp", label: "ERP", value: "SAP" }],
          points: points("job-1", ["Closed accounts for 4 entities.", "Reconciled 45 vendor accounts."]),
        }),
        entry("job-2", {
          title: "Audit Associate",
          organisation: "Bakti & Partners",
          start: parseDate("2018"),
          end: parseDate("2021"),
          points: points("job-2", ["Audited 12 clients under MFRS."]),
        }),
      ],
    },
    {
      id: "education",
      role: "education",
      kind: "entries",
      title: "Education",
      items: [
        entry("edu-1", {
          title: "BAcc (Hons)",
          organisation: "Universiti Contoh",
          fields: [
            { key: "field", label: "Field of study", value: "Accounting" },
            { key: "cgpa", label: "CGPA", value: "3.72" },
          ],
        }),
      ],
    },
    {
      id: "skills",
      role: "skills",
      kind: "skills",
      title: "Skills",
      items: [
        {
          id: "sk-1",
          title: "Systems",
          skills: [
            { id: "sk-1-1", text: "SAP" },
            { id: "sk-1-2", text: "Excel" },
          ],
        },
        { id: "sk-2", title: "Reporting", skills: [{ id: "sk-2-1", text: "MFRS" }] },
      ],
    },
    {
      id: "certifications",
      role: "certifications",
      kind: "credentials",
      title: "Certifications",
      items: [
        {
          id: "cert-1",
          name: "ACCA",
          issuer: "ACCA Global",
          date: parseDate("2020"),
          note: "Member",
          link: { url: "https://example.com/verify", label: "" },
        },
      ],
    },
    {
      id: "languages",
      role: "languages",
      kind: "list",
      title: "Languages",
      items: [
        { id: "lang-1", text: "Malay" },
        { id: "lang-2", text: "English" },
      ],
    },
    {
      id: "references",
      role: "references",
      kind: "references",
      title: "References",
      items: [
        { id: "ref-1", name: "Aminah Contoh", role: "Director", company: "Teratai Holdings", email: "a@example.com", phone: "" },
      ],
    },
  ];
}

const SIDE = new Set(["education", "skills", "certifications", "languages"]);

export function sampleWorkspace(): Workspace {
  const profile: Profile = {
    contact: ContactSchema.parse({
      name: "Nur Contoh",
      headline: "Senior Accountant",
      email: "nur@example.com",
      phone: "+60 12-345 6789",
      location: "Kuala Lumpur",
      linkedin: "linkedin.com/in/nur-contoh",
    }),
    sections: sampleSections(),
  };
  const base = createBaseResume(profile);
  base.id = "base";
  base.design = DesignSchema.parse({});
  for (const placement of base.layout) {
    if (SIDE.has(placement.sectionId)) placement.region = "side";
  }
  return { version: 2, profile, resumes: [base], activeResumeId: base.id };
}
