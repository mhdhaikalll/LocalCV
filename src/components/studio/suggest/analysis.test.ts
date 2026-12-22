import { beforeEach, expect, it, vi } from "vitest";
import * as model from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { build } from "@/lib/suggestions/build.fixture";
import { act } from "../workspace";
import { acceptAll, dismiss } from "./actions";
import { analyse, startAnalysis, useAnalysis } from "./analysis";

const open = (ws: model.Workspace) =>
  useWorkspaceStore.setState({ workspace: ws, status: "ready", past: [], future: [] });
const titles = () => useAnalysis.getState().suggestions.map((suggestion) => suggestion.title);

beforeEach(() => {
  open(build({ jobs: [{ points: ["Prepare 4 reports a month", "Preparing 5 budgets a year", "Trained 6 staff in stock control"] }] }));
  analyse();
});

it("accepting several is one undo step", () => {
  expect(titles()).toHaveLength(2);
  acceptAll(useAnalysis.getState().suggestions, "none");
  expect(titles()).toEqual([]);
  expect(useWorkspaceStore.getState().past).toHaveLength(1);
  useWorkspaceStore.getState().undo();
  analyse();
  expect(titles()).toHaveLength(2);
});

it("rejecting is saved with the resume", () => {
  dismiss(useAnalysis.getState().suggestions[0], "none");
  expect(titles()).toHaveLength(1);
  expect(useWorkspaceStore.getState().workspace!.resumes[0].dismissed).toHaveLength(1);
});

it("keeps what did not change, so only the affected line draws again", () => {
  const before = useAnalysis.getState().byPlace["job1-p2"];
  act((ws, id) => model.setText(ws, id, "job1-p1", model.fromPlain("Prepared 4 reports a month")));
  analyse();
  expect(useAnalysis.getState().byPlace["job1-p1"]).toBeUndefined();
  expect(useAnalysis.getState().byPlace["job1-p2"]).toBe(before);
});

it("waits for a pause in typing, but not when the resume changes", () => {
  vi.useFakeTimers();
  const stop = startAnalysis();
  act((ws, id) => model.setText(ws, id, "job1-p1", model.fromPlain("Prepared 4 reports a month")));
  expect(titles()).toHaveLength(2);
  vi.advanceTimersByTime(600);
  expect(titles()).toHaveLength(1);
  act((ws) => model.createTailoredResume(ws, "base", { name: "Copy" }));
  act((ws, id) => model.setText(ws, id, "job1-p2", model.fromPlain("Prepared 5 budgets a year")));
  vi.advanceTimersByTime(600);
  expect(titles()).toHaveLength(0);
  useWorkspaceStore.getState().setActiveResume("base");
  expect(titles()).toHaveLength(1);
  stop();
  vi.useRealTimers();
});

it("is quick enough to run on a long resume with a long post", () => {
  const points = Array.from({ length: 6 }, (_, i) => `Prepared ${i + 2} monthly reports in SAP for the regional finance and procurement teams`);
  open(build({
    discipline: "general",
    jobs: Array.from({ length: 10 }, (_, i) => ({ points: points.map((text) => `${text} of site ${i}`) })),
    post: `Requirements:\n${Array.from({ length: 60 }, () => "- Hands-on with SAP, Power BI, MFRS, payroll and stakeholder management").join("\n")}`,
  }));
  analyse();
  const start = performance.now();
  for (let i = 0; i < 5; i++) analyse();
  const each = (performance.now() - start) / 5;
  console.log(`analysis: ${each.toFixed(1)} ms`);
  expect(each).toBeLessThan(200);
});
