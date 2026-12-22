import { applyPack } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { Workspace } from "@/lib/model";
import { uuid } from "@/lib/uuid";
import type { Suggestion } from "./types";

/** What a point or paragraph says in this resume. */
export function currentText(ws: Workspace, resumeId: string, id: string): string | undefined {
  const own = model.getResume(ws, resumeId)?.overrides[model.textKey(id)];
  if (own) return model.toPlain(own);
  for (const section of ws.profile.sections) {
    const lines: readonly { id: string; text: model.RichText }[] =
      section.kind === "text"
        ? section.items
        : section.kind === "entries"
          ? section.items.flatMap((entry) => entry.points)
          : [];
    const line = lines.find((candidate) => candidate.id === id);
    if (line) return model.toPlain(line.text);
  }
  return undefined;
}

/**
 * Carry out a suggestion. False, with nothing changed, when what it was written
 * for has changed or gone. Run several in one `store.apply` for one undo step.
 */
export function applySuggestion(
  ws: Workspace,
  resumeId: string,
  suggestion: Suggestion,
  option = 0,
): boolean {
  const { operation, basedOn, target } = suggestion;
  const resume = model.getResume(ws, resumeId);
  if (!operation || !resume) return false;
  if (basedOn !== undefined) {
    const id = target?.childId ?? target?.itemId;
    if (!id || currentText(ws, resumeId, id) !== basedOn) return false;
  }

  switch (operation.op) {
    case "replaceText": {
      const text = operation.options[option];
      if (!text) return false;
      model.setText(ws, resumeId, operation.id, text);
      return true;
    }
    case "resetText":
      model.resetText(ws, resumeId, operation.id);
      return true;
    case "hide":
      model.setHidden(ws, resumeId, operation.id, true);
      return true;
    case "show":
      model.updatePlacement(ws, resumeId, operation.sectionId, { visible: true });
      for (const id of [operation.itemId, operation.childId]) {
        if (id) model.setHidden(ws, resumeId, id, false);
      }
      return true;
    case "reorder":
      model.reorderChildren(ws, resumeId, operation.parentId, operation.order);
      return true;
    case "addSkill": {
      const group = model.findItem(ws, operation.groupId);
      if (!group || !("skills" in group)) return false;
      const same = (text: string) => text.trim().toLowerCase() === operation.skill.toLowerCase();
      const existing = group.skills.find((skill) => same(skill.text));
      if (existing) {
        model.setHidden(ws, resumeId, existing.id, false);
        return true;
      }
      const skill = { id: uuid(), text: operation.skill };
      group.skills.push(skill);
      model.hideInOtherResumes(ws, resumeId, [skill.id]);
      return true;
    }
    case "applyPack":
      applyPack(ws, resumeId, operation.discipline, operation.stage);
      return true;
    case "setDesign":
      model.updateDesign(ws, resumeId, operation.patch);
      return true;
  }
}

/** Never show a suggestion again in this resume. */
export function dismissSuggestion(ws: Workspace, resumeId: string, id: string): void {
  const resume = model.getResume(ws, resumeId);
  if (resume && !resume.dismissed.includes(id)) resume.dismissed.push(id);
}

/** Safe to accept without a person looking at each one. */
export function isSettled(suggestion: Suggestion): boolean {
  return suggestion.operation !== undefined && suggestion.question === undefined;
}
