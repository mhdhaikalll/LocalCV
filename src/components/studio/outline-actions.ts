import * as model from "@/lib/model";
import type { Resume } from "@/lib/model";
import { regionOf, specOf } from "@/lib/render";
import { act, currentResume } from "./workspace";
import { announce, changeAndFocus, focusOn, setUi, showPane, useStudioUi } from "./studio-ui";

export type Region = "main" | "side";

/** Open a section, or its style when designing, from its top. */
export function openSection(sectionId: string): void {
  const designing = useStudioUi.getState().mode === "design";
  setUi({ target: { sectionId }, outlineOpen: false });
  if (designing) setUi({ scope: sectionId === "contact" ? "header" : "target" });
  showPane(designing ? "design" : "write");
  requestAnimationFrame(() => document.querySelector(".rl-edit-pane")?.scrollTo(0, 0));
}

/** Sections by the column they print in, in order. */
export function outlineColumns(resume: Resume): { region: Region; ids: string[] }[] {
  const ids = (region: Region) =>
    resume.layout
      .filter((placement) => regionOf(resume.design, placement.region) === region)
      .map((placement) => placement.sectionId);
  return specOf(resume.design).side
    ? [
        { region: "main", ids: ids("main") },
        { region: "side", ids: ids("side") },
      ]
    : [{ region: "main", ids: ids("main") }];
}

export const outlineFocusKey = (id: string) => `outline:${id}`;

/** Put a section at a position in a column. */
export function placeSection(id: string, region: Region, index: number, title: string): void {
  const resume = currentResume();
  const columns = outlineColumns(resume);
  const column = (columns.find((candidate) => candidate.region === region) ?? columns[0]).ids;
  const others = column.filter((other) => other !== id);
  if (index < 0 || index > others.length) {
    announce(index < 0 ? "Already first" : "Already last");
    return;
  }
  const order = resume.layout.map((placement) => placement.sectionId).filter((other) => other !== id);
  const before = others[index];
  const last = others[others.length - 1];
  const at = before ? order.indexOf(before) : last ? order.indexOf(last) + 1 : order.length;
  order.splice(at, 0, id);
  changeAndFocus(() =>
    act((ws, resumeId) => {
      model.reorderSections(ws, resumeId, order);
      // A single-column template must not disturb the columns chosen for others.
      if (columns.length > 1) model.updatePlacement(ws, resumeId, id, { region });
    }),
  );
  const where = columns.length > 1 ? ` in the ${region} column` : "";
  announce(`${title} moved to position ${index + 1} of ${others.length + 1}${where}`);
}

export function moveSection(id: string, direction: 1 | -1, title: string, refocus = false): void {
  const column = outlineColumns(currentResume()).find((candidate) => candidate.ids.includes(id));
  if (!column) return;
  placeSection(id, column.region, column.ids.indexOf(id) + direction, title);
  if (refocus) focusOn(outlineFocusKey(id));
}
