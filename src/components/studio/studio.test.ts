import { beforeEach, describe, expect, it } from "vitest";
import { updateDesign, type RichText } from "@/lib/model";
import { sampleWorkspace } from "@/lib/render/sample.fixture";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { pastedLines, splitLine } from "./lines";
import { outlineColumns, placeSection } from "./outline-actions";
import { useStudioUi } from "./studio-ui";
import { docToRuns, runsToDoc } from "./text/runs-doc";
import { act, currentResume, currentWorkspace } from "./workspace";

describe("pasted text", () => {
  it("loses its bullets and blank lines", () => {
    expect(
      pastedLines("• One\r\n  – Two\n\n1. Three\n(4) Four\no\tFive\n▪\n* Six"),
    ).toEqual(["One", "Two", "Three", "Four", "Five", "Six"]);
  });

  it("keeps numbers and words that only look like bullets", () => {
    const lines = ["2.5 years at Contoh", "-5% costs", "on time, every month", "12 people trained", "2021 award"];
    expect(pastedLines(lines.join("\n"))).toEqual(lines);
  });
});

it("rich text survives the editor and back", () => {
  const text: RichText = [
    { text: "Cut " },
    { text: "costs", bold: true, italic: true },
    { text: " by 5% ", underline: true },
    { text: "report", href: "https://example.com/" },
  ];
  expect(docToRuns(runsToDoc(text))).toEqual(text);
  expect(docToRuns(runsToDoc([]))).toEqual([]);
});

describe("actions", () => {
  beforeEach(() => {
    useWorkspaceStore.setState({ workspace: sampleWorkspace(), status: "ready", past: [], future: [] });
  });

  it("splitting a line is one step to undo", () => {
    const before = currentWorkspace();
    splitLine({ id: "job-1-p1", parentId: "job-1" }, [{ text: "Closed" }], [{ text: "accounts" }]);
    const job = currentWorkspace().profile.sections[1].items[0];
    expect("points" in job && job.points.map((p) => p.text[0].text)).toEqual([
      "Closed", "accounts", "Reconciled 45 vendor accounts.",
    ]);
    useWorkspaceStore.getState().undo();
    expect(currentWorkspace().profile).toEqual(before.profile);
  });

  it("sections move within the columns that are on the page", () => {
    // Classic has one column, so the stored columns stay as they are.
    placeSection("languages", "main", 0, "Languages");
    expect(outlineColumns(currentResume())[0].ids[0]).toBe("languages");
    expect(currentResume().layout.find((p) => p.sectionId === "languages")!.region).toBe("side");

    act((ws, resumeId) => updateDesign(ws, resumeId, { templateId: "two-column" }));
    placeSection("languages", "main", 1, "Languages");
    const [main, side] = outlineColumns(currentResume());
    expect(main.ids).toEqual(["summary", "languages", "experience", "references"]);
    expect(side.ids).toEqual(["education", "skills", "certifications"]);
    expect(useStudioUi.getState().announcement).toBe(
      "Languages moved to position 2 of 4 in the main column",
    );
  });
});
