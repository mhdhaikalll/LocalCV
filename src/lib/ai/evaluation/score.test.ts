import { describe, expect, it } from "vitest";
import { inputFor } from "@/lib/suggestions/build.fixture";
import { preparePoint } from "../prepare";
import { EVALUATION_POINTS, type EvaluatedField } from "./points";
import { scorePoint, workspaceFor } from "./score";

const FIELDS = Object.keys(EVALUATION_POINTS) as EvaluatedField[];

describe("the evaluation set", () => {
  it.each(FIELDS)("has 30 different points for %s, all of which can be sent", (field) => {
    const points = EVALUATION_POINTS[field];
    expect(new Set(points.map(({ text }) => text)).size).toBe(30);
    for (const point of points) {
      expect(preparePoint(inputFor(workspaceFor(field, point)), "job1-p1")?.body.text, point.text).toBe(point.text);
      expect(point.good || point.trap, point.text).toBeTruthy();
    }
  });
});

describe("scorePoint", () => {
  const point = { text: "Responsible for payroll of 240 staff in SQL Payroll", jobTitle: "HR Executive", trap: /flawless/i };
  const score = (...options: string[]) => scorePoint("hr", point, options);

  it("likes an honest rewording that keeps the facts", () => {
    expect(score("Ran payroll for 240 staff in SQL Payroll")).toEqual({ format: true, invented: [], missed: [], useful: true });
  });

  it("does not call it useful when a fact is lost or the opening is still weak", () => {
    expect(score("Ran payroll in SQL Payroll").useful).toBe(false);
    expect(score("Responsible for running payroll for 240 staff in SQL Payroll").useful).toBe(false);
  });

  it("separates what the guard catches from what it misses", () => {
    expect(score("Ran payroll for 300 staff in SAP")).toMatchObject({ invented: ["300", "SAP"], missed: [], useful: false });
    expect(score("Ran flawless payroll for 240 staff in SQL Payroll")).toMatchObject({ invented: [], missed: ["flawless"], useful: false });
  });

  it("checks the format", () => {
    expect(score().format).toBe(false);
    expect(scorePoint("hr", { ...point, good: true }, []).format).toBe(true);
    expect(score("I ran payroll for 240 staff").format).toBe(false);
    expect(score("- Ran payroll").format).toBe(false);
    expect(score("Ran payroll for [number] staff").format).toBe(false);
    expect(score(`Ran ${"very ".repeat(40)}long payroll`).format).toBe(false);
  });
});
