import { describe, expect, it } from "vitest";
import type { DisciplineId } from "@/lib/model";
import { advise, dismissSuggestion } from "@/lib/suggestions";
import { build, inputFor, type ResumeSpec } from "@/lib/suggestions/build.fixture";
import { checkResume } from ".";

const check = (spec: ResumeSpec, pages?: { pageCount: number; lastPageFill: number }) => {
  const input = inputFor(build(spec), { pages });
  return checkResume(input, advise(input));
};
const item = (result: ReturnType<typeof check>, id: string) => result.items.find((i) => i.id === id);

describe("checkResume", () => {
  it("an empty resume scores close to nothing", () => {
    expect(check({}).score).toBeLessThan(20);
  });

  it("gets better as problems are fixed, and never leaves 0 to 100", () => {
    const poor = check({ jobs: [{ points: ["Responsible for reports", "Helped the team", "I did audits"] }] });
    const better = check({
      summary: "Accountant who closes on time.",
      jobs: [{ points: ["Prepared 12 reports a month", "Trained 5 staff in Excel", "Ran 3 audits a year", "Paid 40 suppliers a week", "Closed books in 4 days", "Filed 9 returns on time"] }],
      skills: ["Excel", "SAP", "MFRS", "Tax", "Audit", "Payroll"],
    });
    expect(better.score).toBeGreaterThan(poor.score + 30);
    expect(better.score).toBeLessThanOrEqual(100);
  });

  it("no keyword score without a job post", () => {
    const spec: ResumeSpec = { discipline: "accounting", jobs: [{ points: ["Used SAP for 4 firms"] }] };
    expect(check(spec).items.some((i) => i.group === "job")).toBe(false);
    const withPost = check({ ...spec, post: "Requirements:\n- SAP\n- MFRS" });
    expect(item(withPost, "job-required")).toMatchObject({ score: 0.5, detail: "1 of 2" });
    expect(item(withPost, "job-required")!.advice).toContain("MFRS");
  });

  it("every point it takes off can be won back", () => {
    for (const { score, advice } of check({}).items) if (score < 1) expect(advice).not.toBe("");
  });

  it.each<[DisciplineId, string]>([
    ["it", "it-skills"], ["hr", "hr-headcount"], ["accounting", "accounting-qualification"], ["general", "general-skills"],
  ])("%s has its own checks", (discipline, id) => {
    const spec: ResumeSpec = { discipline, jobs: [{ points: ["Ran 3 shops"] }] };
    expect(item(check(spec), id)?.group).toBe("field");
    const others = (["general", "it", "hr", "accounting"] as const).filter((other) => other !== discipline);
    for (const other of others) expect(item(check({ ...spec, discipline: other }), id)).toBeUndefined();
  });

  it("checks follow the career stage", () => {
    const spec: ResumeSpec = { discipline: "hr", jobs: [{ points: ["Ran 3 fairs"] }] };
    expect(item(check({ ...spec, stage: "entry" }), "hr-headcount")).toBeUndefined();
    const filled = check({ ...spec, jobs: [{ points: ["Ran 3 fairs"], fields: { headcount: "350" } }] });
    expect(item(filled, "hr-headcount")?.score).toBe(1);
    const pages = { pageCount: 2, lastPageFill: 80 };
    expect(item(check({ ...spec, stage: "entry" }, pages), "pages")!.score).toBeLessThan(1);
    expect(item(check({ ...spec, stage: "mid" }, pages), "pages")!.score).toBe(1);
  });

  it("a warning the user has judged stops counting", () => {
    const ws = build({ discipline: "accounting", jobs: [{ points: ["Audited Bunga Raya Foods Sdn Bhd 3 times"] }] });
    const run = () => {
      const input = inputFor(ws);
      const advice = advise(input);
      return { advice, result: checkResume(input, advice) };
    };
    const before = run();
    expect(item(before.result, "accounting-confidential")?.score).toBe(0);
    dismissSuggestion(ws, "base", before.advice.suggestions.find((s) => s.rule === "confidential")!.id);
    expect(item(run().result, "accounting-confidential")?.score).toBe(1);
  });
});
