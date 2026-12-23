import { describe, expect, it } from "vitest";
import { FIELD_ORDER } from "@/lib/disciplines";
import { EXAMPLES } from "@/lib/examples";
import { adviseLine, exampleStack, exampleTailoring } from "./example-stack";

describe("the example stack", () => {
  it.each(FIELD_ORDER)("has one filled layer per section for %s, at every stage", (field) => {
    for (const stage of ["entry", "mid", "senior"] as const) {
      const layers = exampleStack(field, stage);
      expect(new Set(layers.map(({ id }) => id)).size).toBe(layers.length);
      expect(layers.length).toBeGreaterThan(4);
      for (const { title, lines } of layers) {
        expect(title).not.toBe("");
        expect(lines.filter(Boolean).length, title).toBeGreaterThan(0);
      }
    }
  });

  it("is laid differently for another field and another stage", () => {
    const order = (...args: Parameters<typeof exampleStack>) => exampleStack(...args).map(({ id }) => id).join();
    expect(order("it", "mid")).not.toBe(order("accounting", "mid"));
    expect(order("it", "mid")).not.toBe(order("it", "entry"));
  });
});

describe("the job match", () => {
  it.each(FIELD_ORDER)("quotes the resume for everything it says is shown, for %s", (field) => {
    const { terms } = exampleTailoring(field, EXAMPLES[field].jobPost.description).earlier;
    expect(terms.length).toBeGreaterThan(0);
    for (const { label, status, where } of terms) {
      if (status === "shown") expect(where, label).toBeTruthy();
      if (status === "missing") expect(where, label).toBeUndefined();
    }
  });

  it.each(FIELD_ORDER)("changes something for the job, and never loses anything, for %s", (field) => {
    const { earlier, job } = exampleTailoring(field, EXAMPLES[field].jobPost.description);
    const shown = (terms: typeof earlier.terms) => terms.filter(({ status }) => status === "shown").length;
    expect(job.lines.some(({ change }) => change)).toBe(true);
    expect(shown(job.terms)).toBeGreaterThanOrEqual(shown(earlier.terms));
    const ids = (lines: typeof earlier.lines) => lines.map(({ id }) => id).sort();
    expect(ids(job.lines)).toEqual(ids(earlier.lines));
  });

  it("changes nothing for an empty post", () => {
    const { earlier, job } = exampleTailoring("it", "");
    expect(earlier.terms).toEqual([]);
    expect(job.lines).toEqual(earlier.lines);
  });
});

describe("advice on one line", () => {
  it("offers a wording that only repeats what was said", () => {
    const [first] = adviseLine("general", "Responsible for preparing monthly reports");
    expect(first.options).toEqual(["Prepared monthly reports"]);
  });

  it("finds nothing wrong with a line that says what was done and how much", () => {
    expect(
      adviseLine("general", "Prepared monthly sales reports for 12 branches, two days faster than before"),
    ).toEqual([]);
  });

  it("stays quiet about an empty line", () => {
    expect(adviseLine("it", "  ")).toEqual([]);
  });
});
