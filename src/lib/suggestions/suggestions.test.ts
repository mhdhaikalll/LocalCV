import { describe, expect, it } from "vitest";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { DisciplineId, Workspace } from "@/lib/model";
import { build, inputFor, suggest, type JobSpec } from "./build.fixture";
import { applySuggestion, dismissSuggestion } from "./apply";
import { advise } from "./rules";
import type { RuleId, Suggestion } from "./types";
import { openingVerb } from "./verbs";

const FIELDS: DisciplineId[] = ["general", "it", "hr", "accounting"];
const points = (discipline: DisciplineId, texts: string[], job: Partial<JobSpec> = {}) =>
  build({ discipline, jobs: [{ ...job, points: texts }] });
const accept = (ws: Workspace, suggestion: Suggestion) =>
  applySuggestion(ws, ws.activeResumeId, suggestion);
/** The open resume's points, as printed. */
const printed = (ws: Workspace) =>
  inputFor(ws).resolved.sections.flatMap((section) =>
    section.kind === "entries"
      ? section.items.flatMap((entry) => entry.points.map((point) => model.toPlain(point.text)))
      : [],
  );

/** A point each field would call fine, and the same fact badly put. */
const GOOD: Record<DisciplineId, string> = {
  general: "Trained 12 new staff in stock control over six weeks",
  it: "Cut page load from 4 s to 1.2 s by adding a Redis cache",
  hr: "Filled 38 production roles in 10 weeks through referrals",
  accounting: "Reconciled 45 vendor accounts a month, clearing RM210,000 in old differences",
  marketing: "Grew online orders from 900 to 2,300 a month through search and email",
  engineering: "Reduced unplanned downtime on four lines by 28% with vibration checks",
};

describe.each(FIELDS)("%s", (field) => {
  it("has nothing to say about a good point", () => {
    expect(advise(inputFor(points(field, [GOOD[field]]))).suggestions).toEqual([]);
  });

  it("weak opening: flagged for every weak verb, not for strong ones", () => {
    for (const weak of DISCIPLINE_PACKS[field].verbs.weak) {
      const text = `${weak[0].toUpperCase()}${weak.slice(1)} the weekly stock report for 3 outlets`;
      expect(suggest(points(field, [text]), "weak-opening"), text).toHaveLength(1);
    }
    for (const strong of DISCIPLINE_PACKS[field].verbs.strong) {
      const text = `${strong} the weekly stock report for 3 outlets`;
      expect(suggest(points(field, [text]), "weak-opening"), text).toEqual([]);
      expect(suggest(points(field, [text]), "tense"), text).toEqual([]);
    }
  });

  it("add a number: asks when there are none, not when there are enough", () => {
    const [asked] = suggest(points(field, ["Improved how the team shares its weekly work"]), "add-number");
    expect(asked.question).toMatch(/\?$/);
    expect(asked.operation).toBeUndefined();
    expect(suggest(points(field, [GOOD[field]]), "add-number")).toEqual([]);
    // One in two is already more than any field expects.
    expect(suggest(points(field, [GOOD[field], "Improved how the team shares its work"]), "add-number")).toEqual([]);
  });

  it("the job post: hidden, unlisted and missing terms are told apart", () => {
    const { shown, hidden, missing } = TERMS[field];
    const ws = build({
      discipline: field,
      jobs: [{ points: [`Used ${shown} for 3 teams`, `Used ${hidden} for 4 teams`] }],
      skills: ["Teamwork"],
      post: `Role\n\nRequirements:\n- ${shown}\n- ${hidden}\n- ${missing}`,
    });
    model.setHidden(ws, ws.activeResumeId, "job1-p2", true);
    expect(suggest(ws, "job-show").map((s) => s.target?.childId)).toEqual(["job1-p2"]);
    expect(suggest(ws, "job-add-skill").map((s) => s.title)).toEqual([`List ${shown} under your skills`]);
    expect(suggest(ws, "job-missing").map((s) => s.title)).toEqual([`No sign of ${missing}`]);

    accept(ws, suggest(ws, "job-show")[0]);
    expect(printed(ws)).toHaveLength(2);
    expect(suggest(ws, "job-show")).toEqual([]);
  });

  it("section order: offered only for a chosen field, and gone once accepted", () => {
    const ws = build({ discipline: field, jobs: [{ points: [GOOD[field]] }], skills: ["Teamwork"], summary: "Calm and careful." });
    model.reorderSections(ws, "base", ["skills", "exp", "summary"]);
    const found = suggest(ws, "section-order");
    if (field === "general") {
      expect(found).toEqual([]);
      return;
    }
    expect(found).toHaveLength(1);
    accept(ws, found[0]);
    expect(suggest(ws, "section-order")).toEqual([]);
  });
});

const TERMS: Record<DisciplineId, { shown: string; hidden: string; missing: string }> = {
  general: { shown: "Microsoft Excel", hidden: "SAP", missing: "Power BI" },
  it: { shown: "React", hidden: "Docker", missing: "Kubernetes" },
  hr: { shown: "Payroll", hidden: "Onboarding", missing: "Workday" },
  accounting: { shown: "SAP", hidden: "Bank reconciliation", missing: "Power BI" },
  marketing: { shown: "SEO", hidden: "Copywriting", missing: "HubSpot" },
  engineering: { shown: "AutoCAD", hidden: "Commissioning", missing: "SolidWorks" },
};

describe("wording", () => {
  it.each([
    ["Responsible for preparing monthly accounts", "Prepared monthly accounts"],
    ["In charge of running the 9am stand-up", "Ran the 9am stand-up"],
    ["Prepare monthly accounts for 4 entities", "Prepared monthly accounts for 4 entities"],
    ["Preparing monthly accounts", "Prepared monthly accounts"],
    ["Prepares monthly accounts", "Prepared monthly accounts"],
    ["Lead a team of 5", "Led a team of 5"],
    ["Perform reconciliations and prepare 3 reports", "Performed reconciliations and prepared 3 reports"],
    ["Prepare reports, liaise with auditors and close the books", "Prepared reports, liaised with auditors and closed the books"],
    ["Responsible for preparing accounts and submitting tax returns", "Prepared accounts and submitted tax returns"],
    ["Prepare budgets and set up 3 controls", "Prepared budgets and set up 3 controls"],
    ["Prepare accounts and reports, ensuring accuracy", "Prepared accounts and reports, ensuring accuracy"],
    ["Working closely with 3 teams", "Worked closely with 3 teams"],
    ["I managed 3 stores", "Managed 3 stores"],
    ["I also trained 3 people", "Trained 3 people"],
  ])("a past job: %s", (before, after) => {
    const ws = points("general", [before]);
    const [fix] = advise(inputFor(ws)).suggestions.filter((s) => s.operation);
    expect(accept(ws, fix)).toBe(true);
    expect(printed(ws)).toEqual([after]);
  });

  it.each([
    ["Responsible for preparing monthly accounts", "Prepare monthly accounts"],
    ["Preparing monthly accounts", "Prepare monthly accounts"],
  ])("a current job: %s", (before, after) => {
    const ws = points("general", [before], { current: true });
    accept(ws, advise(inputFor(ws)).suggestions.find((s) => s.operation)!);
    expect(printed(ws)).toEqual([after]);
  });

  it("a later word that may or may not be a verb: advice, but no change", () => {
    for (const text of ["Handle tickets and support users", "Prepare plans and curate the archive", "Preparing budgets and reporting packs"]) {
      const [found] = suggest(points("general", [text]), "tense");
      expect(found.operation, text).toBeUndefined();
      expect(found.reason).toContain("other verbs");
    }
  });

  it("changes a later verb without touching its formatting", () => {
    const ws = points("general", ["x"]);
    model.setText(ws, "base", "job1-p1", [
      { text: "Perform checks and " }, { text: "prepare", bold: true }, { text: " 3 reports" },
    ]);
    accept(ws, suggest(ws, "tense")[0]);
    const section = inputFor(ws).resolved.sections[0];
    expect(section.kind === "entries" && section.items[0].points[0].text).toEqual([
      { text: "Performed checks and " }, { text: "prepared", bold: true }, { text: " 3 reports" },
    ]);
  });

  it("never turns helping into owning", () => {
    const [weak] = suggest(points("accounting", ["Assisted in preparing 4 sets of accounts"]), "weak-opening");
    expect(weak.operation).toBeUndefined();
  });

  it("leaves nouns, current work and unknown dates alone", () => {
    for (const text of ["Design system for 3 apps", "Lead developer for 3 apps", "Accounting reports for 3 firms", "Working capital reports for 3 firms", "Training materials for 9 staff", "Budget of RM2 million"]) {
      expect(suggest(points("it", [text]), "tense"), text).toEqual([]);
    }
    expect(suggest(points("it", ["Prepare 3 reports", "Launched 2 apps"], { current: true }), "tense")).toEqual([]);
    const ws = points("it", ["Prepare 3 reports"]);
    const section = ws.profile.sections[1];
    if (section.kind === "entries") delete section.items[0].end;
    expect(suggest(ws, "tense")).toEqual([]);
  });

  it("keeps formatting when only the opening changes", () => {
    const ws = points("general", ["x"]);
    model.setText(ws, "base", "job1-p1", [
      { text: "Responsible for " },
      { text: "preparing", bold: true },
      { text: " 4 " },
      { text: "reports", href: "https://example.com/" },
    ]);
    accept(ws, suggest(ws, "weak-opening")[0]);
    const section = inputFor(ws).resolved.sections[0];
    expect(section.kind === "entries" && section.items[0].points[0].text).toEqual([
      { text: "Prepared 4 " },
      { text: "reports", href: "https://example.com/" },
    ]);
  });

  it("first person: people, not numerals", () => {
    for (const text of ["Built what my team needed in 3 weeks", "Cut costs we could not explain by 5%"]) {
      expect(suggest(points("general", [text]), "first-person"), text).toHaveLength(1);
    }
    for (const text of ["Ran Phase I of 3 trials", "Moved 3 plants to Industry 4.0", "Trained 4 US teams"]) {
      expect(suggest(points("general", [text]), "first-person"), text).toEqual([]);
    }
    expect(suggest(build({ summary: "I am a careful accountant." }), "first-person")).toHaveLength(1);
  });

  it("repeated openings: from the fourth, once per verb", () => {
    const repeat = (n: number) => points("hr", Array.from({ length: n }, (_, i) => `Managed ${i + 2} ${["plants", "teams", "vendors", "events", "sites"][i]} abroad`));
    expect(suggest(repeat(3), "repeated-opening")).toEqual([]);
    const [found, ...more] = suggest(repeat(5), "repeated-opening");
    expect(more).toEqual([]);
    expect(found.reason).toContain("5 of your points");
  });
});

describe("numbers", () => {
  it("ignores years and numbers inside names", () => {
    for (const text of ["Moved the office to Microsoft 365 in 2021", "Prepared statements under MFRS 16", "Kept ISO 9001 records", "Built B2B tools"]) {
      expect(suggest(points("it", [text]), "add-number"), text).toHaveLength(1);
    }
    for (const text of ["Trained twelve colleagues in Excel", "Saved RM5k a month", "Halved the time to hire"]) {
      expect(suggest(points("it", [text]), "add-number"), text).toEqual([]);
    }
  });

  it.each<[DisciplineId, string, RegExp]>([
    ["accounting", "Handled month-end close for the group", /days did the close take/],
    ["hr", "Ran onboarding for the northern region", /new joiners/],
    ["it", "Improved monitoring across services", /uptime/],
  ])("%s asks what that field would ask", (field, text, question) => {
    expect(suggest(points(field, [text]), "add-number")[0].question).toMatch(question);
  });

  it("asks about two points in an entry at most", () => {
    const ws = points("general", ["Improved the rota", "Improved the stockroom layout", "Improved the front desk", "Improved the till area"]);
    expect(suggest(ws, "add-number")).toHaveLength(2);
  });
});

describe("length", () => {
  it("goes by printed lines when they are known", () => {
    const ws = points("general", ["Trained 12 new staff in stock control over six weeks"]);
    expect(suggest(ws, "too-long", { lines: { "job1-p1": 2 } })).toEqual([]);
    expect(suggest(ws, "too-long", { lines: { "job1-p1": 3 } })[0].title).toContain("3 lines");
    expect(suggest(points("general", [Array(45).fill("word").join(" ")]), "too-long")).toHaveLength(1);
  });

  it("asks for more from a fragment", () => {
    expect(suggest(points("general", ["Stock control"]), "too-short")).toHaveLength(1);
    expect(suggest(points("general", ["Ran stock control daily"]), "too-short")).toEqual([]);
  });

  it("hides the later of two points that say the same", () => {
    const ws = build({
      jobs: [
        { points: ["Prepared monthly accounts for four entities"] },
        { points: ["Prepared the monthly accounts for four entities", "Prepared yearly budgets for four entities"] },
      ],
    });
    const [found, ...more] = suggest(ws, "duplicate");
    expect(more).toEqual([]);
    expect(found.target?.childId).toBe("job2-p1");
    accept(ws, found);
    expect(printed(ws)).toHaveLength(2);
  });

  it("a nearly empty last page, but not a full or only one", () => {
    const ws = points("general", ["Ran 3 shops"]);
    const page = (pageCount: number, lastPageFill: number) => suggest(ws, "thin-page", { pages: { pageCount, lastPageFill } });
    expect(page(1, 5)).toEqual([]);
    expect(page(2, 60)).toEqual([]);
    expect(page(2, 5)[0].title).toBe("Try to fit it on 1 page");
    accept(ws, page(2, 5)[0]);
    expect(model.getResume(ws, "base")!.design.spacing).toBe("compact");
    expect(page(2, 5)[0].operation).toBeUndefined();
  });
});

describe("risk", () => {
  it("HR: names in cases and individual pay, not totals or places", () => {
    for (const text of [
      "Led 2 disciplinary hearings against Ahmad bin Ali",
      "Coached Encik Rahman through 3 reviews",
      "Agreed a salary of RM12,000 with a new manager",
    ]) expect(suggest(points("hr", [text]), "confidential"), text).toHaveLength(1);
    for (const text of [
      "Ran 14 domestic inquiries with no appeals",
      "Processed payroll of RM4 million a month",
      "Kept a salary budget of RM4 million",
      "Prepared a salary budget of RM4.2 million",
      "Led a disciplinary inquiry for Shah Alam plant",
      "Investigated misconduct by Senai Airport branch staff",
      "Handled 9 grievance cases for Penang plants",
    ]) expect(suggest(points("hr", [text]), "confidential"), text).toEqual([]);
  });

  it("accounting: named clients, not the employer or a description", () => {
    const at = (text: string) => points("accounting", [text], { organisation: "Teratai Holdings Sdn Bhd" });
    expect(suggest(at("Audited Bunga Raya Foods Sdn Bhd for 3 years"), "confidential")[0].title).toContain("Bunga Raya Foods");
    expect(suggest(at("Audited a listed food group for 3 years"), "confidential")).toEqual([]);
    expect(suggest(at("Closed books of Teratai Holdings Sdn Bhd in 5 days"), "confidential")).toEqual([]);
    const ws = build({ discipline: "accounting", engagements: [{ organisation: "Bunga Raya Foods Sdn Bhd", points: [] }] });
    expect(suggest(ws, "confidential")).toHaveLength(1);
  });

  it("other fields are not asked about clients, but nobody should print an IC number", () => {
    expect(suggest(points("it", ["Built 3 apps for Bunga Raya Foods Sdn Bhd"]), "confidential")).toEqual([]);
    for (const field of FIELDS) {
      expect(suggest(points(field, ["Verified 900101-14-5678 for access"]), "confidential")).toHaveLength(1);
    }
  });
});

describe("dates", () => {
  const dated = (...starts: string[]) => build({ jobs: starts.map((start) => ({ start, end: "2022", points: ["Ran 3 shops"] })) });

  it("mixed formats, fixed in one step", () => {
    expect(suggest(dated("Jan 2020", "Mar 2019", "2018"), "date-formats")).toEqual([]);
    const ws = dated("Jan 2020", "03/2019");
    accept(ws, suggest(ws, "date-formats")[0]);
    expect(suggest(ws, "date-formats")).toEqual([]);
  });

  it("one nobody could read", () => {
    expect(suggest(dated("Early 2020"), "date-unclear")[0].title).toContain("Early 2020");
    expect(suggest(dated("Jan 2020"), "date-unclear")).toEqual([]);
  });
});

describe("the job post", () => {
  const POST = "Accountant\n\nRequirements:\n- SAP\n- MFRS\n\nNice to have:\n- Power BI";

  it("moves what it asks for up, as one step per entry", () => {
    const ws = build({
      discipline: "accounting",
      jobs: [{ points: ["Ran 3 audits", "Paid 40 suppliers", "Trained 5 staff", "Used SAP for 4 firms", "Applied MFRS to 6 firms"] }],
      post: POST,
    });
    const [found, ...more] = suggest(ws, "job-move-up");
    expect(more).toEqual([]);
    accept(ws, found);
    expect(printed(ws).slice(0, 3)).toEqual(["Used SAP for 4 firms", "Applied MFRS to 6 firms", "Ran 3 audits"]);
    expect(suggest(ws, "job-move-up")).toEqual([]);
    // The main resume keeps its own order.
    ws.activeResumeId = "base";
    expect(printed(ws)[0]).toBe("Ran 3 audits");
  });

  it("offers the original wording when this resume's leaves a term out", () => {
    const ws = build({ discipline: "accounting", jobs: [{ points: ["Used SAP for 4 firms"] }], post: POST });
    model.setText(ws, ws.activeResumeId, "job1-p1", model.fromPlain("Kept books for 4 firms"));
    const [found] = suggest(ws, "job-reworded");
    accept(ws, found);
    expect(printed(ws)).toEqual(["Used SAP for 4 firms"]);
  });

  it("adds a skill once, and hides it in other resumes", () => {
    const ws = build({ discipline: "accounting", jobs: [{ points: ["Used SAP for 4 firms"] }], post: POST });
    const [found] = suggest(ws, "job-add-skill");
    accept(ws, found);
    accept(ws, found);
    const group = model.findItem(ws, "group");
    expect(group && "skills" in group && group.skills.map((skill) => skill.text)).toEqual(["SAP"]);
    expect(inputFor(ws).resolved.sections.some((section) => section.kind === "skills")).toBe(true);
    ws.activeResumeId = "base";
    expect(inputFor(ws).resolved.sections.some((section) => section.kind === "skills")).toBe(false);
  });

  it("asks before adding what the profile does not show", () => {
    const missing = suggest(build({ discipline: "accounting", post: POST }), "job-missing");
    expect(missing.map((s) => s.question)).toEqual(["Have you used SAP?", "Have you used MFRS?", "Have you used Power BI?"]);
  });

  it("does not treat the field's own name as a skill", () => {
    const ws = build({ discipline: "hr", jobs: [{ points: ["Ran human resources for 90 staff"] }], skills: ["Payroll"], post: "Requirements:\n- Human resources experience\n- Payroll" });
    expect(advise(inputFor(ws)).job!.match.terms.map((term) => term.label)).toEqual(["Payroll"]);
  });

  it("follows the user's corrections, for terms no list knows too", () => {
    const ws = build({ discipline: "accounting", jobs: [{ points: ["Ran Blue Yonder for 3 sites"] }], post: POST });
    const target = model.getResume(ws, ws.activeResumeId)!.target!;
    model.updateResume(ws, ws.activeResumeId, { target: { ...target, ignored: ["sap"], added: ["Blue Yonder", "Coupa"] } });
    const { job } = advise(inputFor(ws));
    expect(job!.match.terms.map(({ label, status }) => [label, status])).toEqual([
      ["MFRS", "missing"], ["Power BI", "missing"], ["Blue Yonder", "shown"], ["Coupa", "missing"],
    ]);
  });

  it("says nothing about a job when there is no post", () => {
    const ws = build({ discipline: "accounting", jobs: [{ points: ["Used SAP for 4 firms"] }] });
    expect(advise(inputFor(ws)).job).toBeUndefined();
  });
});

describe("accepting and rejecting", () => {
  it("does nothing once the text has changed", () => {
    const ws = points("general", ["Responsible for preparing 4 reports"]);
    const [found] = suggest(ws, "weak-opening");
    model.setText(ws, "base", "job1-p1", model.fromPlain("Wrote 4 reports"));
    expect(accept(ws, found)).toBe(false);
    expect(printed(ws)).toEqual(["Wrote 4 reports"]);
  });

  it("rejected ones stay rejected, even after small edits", () => {
    const ws = points("general", ["Improved how the team shares work"]);
    const [found] = suggest(ws, "add-number");
    dismissSuggestion(ws, "base", found.id);
    model.setText(ws, "base", "job1-p1", model.fromPlain("Improved how the whole team shares work"));
    expect(suggest(ws, "add-number")).toEqual([]);
  });

  it("ids are unique, and the same input gives the same list", () => {
    const ws = build({
      discipline: "accounting",
      jobs: [{ points: ["I helped my team", "Prepare accounts", "Prepare accounts", "Used SAP"], start: "Early 2020" }],
      post: "Requirements:\n- MFRS\n- SAP\n- ACCA",
    });
    const run = () => advise(inputFor(ws)).suggestions;
    const ids = run().map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(run()).toEqual(run());
    const rules = new Set<RuleId>(run().map((s) => s.rule));
    expect(rules.size).toBeGreaterThan(5);
  });
});

it("knows a verb from a noun", () => {
  expect(openingVerb("Reports to the CFO")).toBeUndefined();
  expect(openingVerb("Report the 3 worst bugs")?.past).toBe("reported");
  expect(openingVerb("Planning 3 events")?.past).toBe("planned");
});
