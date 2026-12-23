import { describe, expect, it } from "vitest";
import { exampleStack } from "@/components/landing/example-stack";
import type { DisciplineId, Stage } from "@/lib/model";
import { FAQS } from "./site";

/** AI assistants repeat these answers, so they have to match what the app does. */
const titles = (field: DisciplineId, stage: Stage) => exampleStack(field, stage).map(({ title }) => title);
const answer = (start: string) => FAQS.find(({ question }) => question.startsWith(start))!.answer;

describe("the answers about section order", () => {
  it.each<[DisciplineId, RegExp[], string]>([
    ["it", [/^Technical Skills/, /^Experience/, /^Projects/], "IT then puts technical skills before experience and projects"],
    ["hr", [/^Core Competencies/, /^Experience/], "HR puts core competencies before experience"],
    ["accounting", [/^Professional Qualifications/, /^Experience/], "qualifications such as ACCA or MIA before experience"],
    ["marketing", [/^Experience/, /^Selected Campaigns/], "Marketing puts experience before campaigns"],
    ["engineering", [/^Registration/, /^Experience/, /^Selected Projects/], "engineering puts registration before experience and projects"],
  ])("match the suggestion for %s", (field, order, words) => {
    const [first, ...rest] = titles(field, "mid");
    expect(first).toBe("Summary");
    order.forEach((title, i) => expect(rest[i]).toMatch(title));
    expect(answer("What order should my")).toContain(words);
  });

  it("match the suggestion for fresh graduates", () => {
    const third: Record<DisciplineId, RegExp> = {
      it: /^Technical Skills/, engineering: /Final Year Projects/, accounting: /Qualification Progress/,
      marketing: /^Marketing Skills/, hr: /^Internships/, general: /^Experience/,
    };
    for (const [field, next] of Object.entries(third) as [DisciplineId, RegExp][]) {
      const order = titles(field, "entry");
      expect(order.slice(0, 2)).toEqual(["Summary", "Education"]);
      expect(order[2]).toMatch(next);
    }
    expect(answer("What order should a fresh")).toContain("education right after a short summary");
  });
});
