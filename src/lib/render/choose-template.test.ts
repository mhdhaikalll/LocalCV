import { expect, it } from "vitest";
import { chooseTemplate } from "./choose-template";
import { sampleWorkspace } from "./sample.fixture";

it("fills the side column once, then keeps the user's own columns", () => {
  const ws = sampleWorkspace();
  const [base] = ws.resumes;
  for (const placement of base.layout) placement.region = "main";
  const side = () => base.layout.filter((p) => p.region === "side").map((p) => p.sectionId);

  chooseTemplate(ws, "base", "modern");
  expect(side()).toEqual([]);
  chooseTemplate(ws, "base", "two-column");
  expect(side()).toEqual(["education", "skills", "certifications", "languages"]);

  base.layout.find((p) => p.sectionId === "education")!.region = "main";
  chooseTemplate(ws, "base", "classic");
  chooseTemplate(ws, "base", "photo-sidebar");
  expect(side()).toEqual(["skills", "certifications", "languages"]);
});
