import { describe, expect, it } from "vitest";
import { checkResume } from "@/lib/check";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import { getResume, resolveResume, WorkspaceSchema, type DisciplineId } from "@/lib/model";
import { advise } from "@/lib/suggestions";
import { buildExample, buildTailoredExample, isExample } from ".";

const FIELDS = Object.keys(DISCIPLINE_PACKS) as DisciplineId[];

function analyse(workspace: ReturnType<typeof buildExample>) {
  const resume = getResume(workspace, workspace.activeResumeId)!;
  const input = { profile: workspace.profile, resume, resolved: resolveResume(workspace.profile, resume) };
  const advice = advise(input);
  return { advice, check: checkResume(input, advice) };
}

describe.each(FIELDS)("the %s example", (field) => {
  it("is a valid workspace, the same each time", () => {
    const strip = (ws: ReturnType<typeof buildExample>) => ws.profile;
    expect(WorkspaceSchema.safeParse(buildExample(field)).success).toBe(true);
    // Sections a field adds empty get a new id; they print nothing.
    const printed = (ws: ReturnType<typeof buildExample>) =>
      strip(ws).sections.filter((section) => section.items.length);
    expect(printed(buildExample(field))).toEqual(printed(buildExample(field)));
    expect(isExample(buildExample(field))).toBe(true);
  });

  it("practises what the check asks for", () => {
    const { advice, check } = analyse(buildExample(field));
    const problems = check.items.filter((item) => item.score < 1).map(({ id, detail }) => `${id} ${detail}`);
    expect({ score: check.score, problems, advice: advice.suggestions.map(({ id }) => id) }).toMatchObject({
      score: expect.toSatisfy((score: number) => score >= 90),
    });
  });

  it("answers its job post in part, so there is something to see", () => {
    const { advice } = analyse(buildTailoredExample(field));
    const statuses = new Set(advice.job!.match.terms.map((term) => term.status));
    expect(statuses).toContain("shown");
    expect(advice.job!.match.terms.length).toBeGreaterThanOrEqual(3);
  });
});
