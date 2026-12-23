import { describe, expect, it } from "vitest";
import { vocabularyFor } from "@/lib/disciplines";
import * as edit from "@/lib/model/edit";
import { createWorkspace, fromPlain, resolveResume, type DisciplineId, type Entry, type Workspace } from "@/lib/model";
import { matchJob, parseJobPost } from ".";
import { JOB_POSTS } from "./job-posts.fixture";

const labels = (discipline: DisciplineId, text: string) => {
  const vocabulary = vocabularyFor(discipline);
  return vocabulary.find(text).map((match) => vocabulary.terms.get(match.termId)!.label);
};
const parse = (discipline: DisciplineId, text: string) =>
  parseJobPost(text, vocabularyFor(discipline));
const importance = (job: ReturnType<typeof parse>, id: string) =>
  job.terms.find((term) => term.termId === id)?.importance;

describe("labelled job posts", () => {
  it("has at least five per field", () => {
    for (const field of ["it", "hr", "accounting", "marketing", "engineering"]) {
      expect(JOB_POSTS.filter((post) => post.discipline === field).length).toBeGreaterThanOrEqual(5);
    }
  });

  describe.each(JOB_POSTS)("$id", (post) => {
    const vocabulary = vocabularyFor(post.discipline);
    const job = parseJobPost(post.text, vocabulary);
    const reported = new Set(job.terms.map((term) => term.termId));
    const isReported = (words: string) => vocabulary.lookup(words).some((id) => reported.has(id));

    it("recognises the skills a recruiter would", () => {
      expect(post.skills.filter((skill) => !isReported(skill))).toEqual([]);
    });

    it("does not report filler", () => {
      expect(post.filler.filter(isReported)).toEqual([]);
      // Beyond the labels, at most a few related terms.
      const labelled = new Set(post.skills.flatMap(vocabulary.lookup));
      const extra = [...reported].filter((id) => !labelled.has(id));
      expect(extra.length, extra.join(", ")).toBeLessThanOrEqual(5);
    });

    it("finds the title", () => {
      expect(job.title).not.toBe("");
      expect(post.text).toContain(job.title);
    });
  });
});

describe("finding terms", () => {
  it("keeps multi-word terms whole", () => {
    expect(labels("accounting", "Experience in accounts payable and bank reconciliations")).toEqual([
      "Accounts payable",
      "Bank reconciliation",
    ]);
    expect(labels("hr", "talent acquisition")).toEqual(["Talent acquisition"]);
  });

  it("reads a shared word as both terms", () => {
    expect(labels("accounting", "accounts payable and receivable")).toEqual([
      "Accounts payable",
      "Accounts receivable",
    ]);
  });

  it("does not join words across punctuation or lines", () => {
    expect(labels("accounting", "Reviewed accounts. Payable to HQ")).toEqual([]);
    expect(labels("hr", "Talent\nAcquisition of new sites")).toEqual([]);
  });

  it("ignores plurals and British or American spelling", () => {
    expect(labels("hr", "Organisational design, exit interview")).toEqual([
      "Organizational design",
      "Exit interviews",
    ]);
    expect(labels("accounting", "financial modelling")).toEqual(["Financial modeling"]);
    expect(labels("it", "Designed APIs")).toEqual(["API development"]);
  });

  it("does not mistake ordinary words for skills", () => {
    expect(labels("it", "Go the extra mile and react quickly, with rest days. Express interest!")).toEqual([]);
    expect(labels("it", "Built with Go, React and REST")).toEqual(["Go", "React", "REST APIs"]);
    expect(labels("accounting", "We excel at service. Menlo Park, CA")).toEqual([]);
    expect(labels("accounting", "Handled AP and AR")).toEqual(["Accounts payable", "Accounts receivable"]);
  });

  it("allows a few words inside a phrase, but not a whole sentence", () => {
    expect(labels("accounting", "Reconciled 12 company bank accounts")).toEqual(["Bank reconciliation"]);
    expect(
      labels("accounting", "Reconciled everything the team left before opening one more bank account"),
    ).not.toContain("Bank reconciliation");
  });

  it("does not treat rival products as the same skill", () => {
    const { lookup } = vocabularyFor("it");
    expect(lookup("BigQuery")).not.toEqual(lookup("Snowflake"));
    expect(lookup("Jenkins")).not.toEqual(lookup("GitHub Actions"));
    expect(lookup("Tableau")).not.toEqual(lookup("Power BI"));
  });

  it("ignores case in a skills list, where there is no sentence to misread", () => {
    expect(vocabularyFor("it").lookup("react")).toEqual(["react"]);
    expect(vocabularyFor("accounting").lookup("excel")).toEqual(["microsoft excel"]);
  });
});

describe("parsing a job post", () => {
  it("never reads benefits as skills", () => {
    const job = parse("hr", "HR Executive\n\nRequirements\n- Payroll\n\nBenefits\n- EPF, SOCSO, EIS\n- Medical");
    expect(job.terms.map((term) => term.termId)).toContain("payroll");
    expect(job.terms.map((term) => term.termId)).not.toContain("epf");
  });

  it("keeps duties that sound like benefits", () => {
    const job = parse("hr", "HR Officer\n\nDuties\n- Annual leave tracking\n- Payroll and bonus payments\n- Preferred vendors for onboarding");
    expect(importance(job, "leave management")).toBe("mentioned");
    expect(importance(job, "payroll")).toBe("mentioned");
    expect(importance(job, "onboarding")).toBe("mentioned");
  });

  it("tells required from preferred, by section and by wording", () => {
    const job = parse(
      "it",
      "Developer\n\nWhat you’ll need\n- Java\n- Docker is a plus\n\nNice to have\n- Kafka\n\nWhat you’ll do\n- Write Python",
    );
    expect(importance(job, "java")).toBe("required");
    expect(importance(job, "docker")).toBe("preferred");
    expect(importance(job, "kafka")).toBe("preferred");
    expect(importance(job, "python")).toBe("mentioned");
  });

  it("reads Malay headings", () => {
    const job = parse("accounting", "Eksekutif Akaun\n\nTanggungjawab:\n- Payroll\n\nKelayakan:\n- ACCA");
    expect(importance(job, "payroll")).toBe("mentioned");
    expect(importance(job, "acca")).toBe("required");
  });

  it("keeps a requirement that starts like a heading", () => {
    const job = parse("hr", "Recruiter\n\nPreferred qualifications\nExperience with headcount planning\nPerks\nLunch");
    expect(importance(job, "workforce planning")).toBe("preferred");
  });

  it("reads bullets pasted on their own line", () => {
    const job = parse("hr", "Recruiter\n\nRequirements\n\n- \n\nSourcing\n\n- \n\nPayroll");
    expect(job.requirements.map((requirement) => requirement.text)).toEqual(["Sourcing", "Payroll"]);
  });

  it.each([
    ["5+ years of experience", { min: 5 }],
    ["3-5 years' experience", { min: 3, max: 5 }],
    ["Minimum three (3) years of experience", { min: 3 }],
    ["5 or more years building software", { min: 5 }],
    ["10 years in HR, 5 years of them leading", { min: 10 }],
    ["Must be 18 years old", undefined],
  ])("years from %j", (line, expected) => {
    expect(parse("it", `Role\n\nRequirements\n- ${line}`).years).toEqual(expected);
  });

  it("does not take the company's age as a requirement", () => {
    const job = parse("it", "Engineer\nWe bring 20 years of experience to clients.\n\nRequirements\n- 3 years of Java");
    expect(job.years).toEqual({ min: 3 });
  });

  it("groups alternatives, but not pairs that are both needed", () => {
    const groups = (text: string) =>
      parse("accounting", `Role\n\nRequirements\n- ${text}`).requirements.flatMap((r) => r.anyOf);
    expect(groups("ACCA, CPA or CIMA")).toEqual([["acca", "cpa", "cima"]]);
    expect(groups("ACCA/CPA")).toEqual([["acca", "cpa"]]);
    expect(groups("AP/AR")).toEqual([]);
    expect(groups("SAP and Oracle")).toEqual([]);
  });

  it("stays fast on a paste full of blank space", () => {
    const started = performance.now();
    parse("it", `Role\n\nRequirements\n${" ".repeat(100_000)}x`);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it.each(["", "   \n\n", "-", "a".repeat(20000), "• ".repeat(5000)])("survives odd input", (text) => {
    expect(() => parse("it", text)).not.toThrow();
  });
});

describe("matching a resume", () => {
  const job = parse(
    "accounting",
    "Accountant\n\nRequirements\n- Bank reconciliation\n- SAP\n- Payroll\n- ACCA or CPA\n- Xero and Excel\n- Pleasant manner",
  );
  const vocabulary = vocabularyFor("accounting");

  function setup(): { ws: Workspace; id: string } {
    const ws = createWorkspace();
    const id = ws.activeResumeId;
    const find = (role: string) => ws.profile.sections.find((section) => section.role === role)!.id;
    const entry: Entry = {
      id: "job", title: fromPlain("Accounts Assistant"), organisation: "Acme", location: "",
      current: true, summary: [], fields: [], points: [
        { id: "p1", text: fromPlain("Reconciled 12 bank accounts a month"), level: 0, tags: [] },
        { id: "p2", text: fromPlain("Ran payroll for 40 staff"), level: 0, tags: [] },
      ],
    };
    edit.addItem(ws, id, find("experience"), entry);
    edit.addItem(ws, id, find("skills"), {
      id: "group", title: "Tools", skills: [
        { id: "s1", text: "excel" },
        { id: "s2", text: "Bank reconciliation" },
      ],
    });
    const certifications = edit.addSection(ws, id, {
      role: "certifications", kind: "credentials", title: "Certifications",
    })!;
    edit.addItem(ws, id, certifications, { id: "c1", name: "ACCA", issuer: "", note: "In progress" });
    return { ws, id };
  }
  const run = ({ ws, id }: ReturnType<typeof setup>) =>
    matchJob(job, ws.profile, resolveResume(ws.profile, edit.getResume(ws, id)!), vocabulary);
  const status = (match: ReturnType<typeof run>, id: string) =>
    match.terms.find((term) => term.termId === id)?.status;

  it("separates shown, alternative and missing", () => {
    const match = run(setup());
    expect(status(match, "bank reconciliation")).toBe("shown");
    expect(status(match, "microsoft excel")).toBe("shown");
    expect(status(match, "acca")).toBe("shown");
    expect(status(match, "cpa")).toBe("alternative");
    expect(status(match, "sap")).toBe("missing");
  });

  it("knows when the profile has something this resume hides", () => {
    const state = setup();
    edit.setHidden(state.ws, state.id, "p2", true);
    const match = run(state);
    expect(status(match, "payroll")).toBe("hidden");
    expect(match.terms.find((term) => term.termId === "payroll")!.evidence).toEqual([
      expect.objectContaining({ itemId: "job", childId: "p2" }),
    ]);
  });

  it("puts work above a bare listing", () => {
    const [first, second] = run(setup()).terms.find((t) => t.termId === "bank reconciliation")!.evidence;
    expect(first).toMatchObject({ strength: "shown-in-work", childId: "p1" });
    expect(second).toMatchObject({ strength: "listed", childId: "s2" });
  });

  it("reads this resume's own wording", () => {
    const state = setup();
    const tailored = edit.createTailoredResume(state.ws, state.id, { name: "Job" })!;
    edit.setText(state.ws, tailored, "p2", fromPlain("Ran salaries in SAP"));
    expect(status(run({ ws: state.ws, id: tailored }), "sap")).toBe("shown");
    expect(status(run(state), "sap")).toBe("missing");
  });

  it("counts a specific skill as the general one, not the reverse", () => {
    const erp = parse("accounting", "Role\n\nRequirements\n- ERP\n- SAP FICO");
    const { ws, id } = setup();
    edit.updateItem(ws, "group", { skills: [{ id: "s1", text: "SAP" }] });
    const match = matchJob(erp, ws.profile, resolveResume(ws.profile, edit.getResume(ws, id)!), vocabulary);
    expect(status(match, "erp")).toBe("shown");
    expect(status(match, "sap fico")).toBe("missing");
  });

  it("scores each requirement, leaving unknown ones to the user", () => {
    const results = Object.fromEntries(run(setup()).requirements.map((r) => [r.text, r.status]));
    expect(results).toEqual({
      "Bank reconciliation": "met",
      SAP: "missing",
      Payroll: "met",
      "ACCA or CPA": "met",
      "Xero and Excel": "partial",
      "Pleasant manner": "unchecked",
    });
  });

  it("ignores references", () => {
    const { ws, id } = setup();
    const references = edit.addSection(ws, id, { role: "references", kind: "references", title: "References" })!;
    edit.addItem(ws, id, references, { id: "ref", name: "A", role: "SAP Manager", company: "", email: "", phone: "" });
    expect(status(run({ ws, id }), "sap")).toBe("missing");
  });
});
