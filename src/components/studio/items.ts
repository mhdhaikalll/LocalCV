import { uuid } from "@/lib/uuid";
import * as model from "@/lib/model";
import type { Section, SectionItem, SectionRole } from "@/lib/model";
import { act, currentResume, currentWorkspace } from "./workspace";
import { announce, changeAndFocus, focusOn, setOpen } from "./studio-ui";

/** Adding and moving whole entries, skill groups, credentials and references. */

export const itemFocusKey = (id: string) => `item:${id}`;

/** What an entry's fields are called in each kind of section. */
export interface EntryLabels {
  noun: string;
  title: string;
  titlePlaceholder: string;
  organisation: string;
}

const LABELS: Partial<Record<SectionRole, EntryLabels>> = {
  experience: {
    noun: "job",
    title: "Job title",
    titlePlaceholder: "Senior Accountant",
    organisation: "Employer",
  },
  engagements: {
    noun: "engagement",
    title: "Engagement",
    titlePlaceholder: "Statutory audit",
    organisation: "Client",
  },
  education: {
    noun: "education",
    title: "Degree or certificate",
    titlePlaceholder: "Bachelor of Accounting (Hons)",
    organisation: "School",
  },
  projects: {
    noun: "project",
    title: "Project name",
    titlePlaceholder: "Inventory dashboard",
    organisation: "Client or team",
  },
  activities: {
    noun: "activity",
    title: "Role",
    titlePlaceholder: "Treasurer",
    organisation: "Organisation",
  },
  awards: {
    noun: "award",
    title: "Award",
    titlePlaceholder: "Best Final Year Project",
    organisation: "Given by",
  },
};

const DEFAULT_LABELS: EntryLabels = {
  noun: "entry",
  title: "Title",
  titlePlaceholder: "",
  organisation: "Organisation",
};

export function entryLabels(role: SectionRole): EntryLabels {
  return LABELS[role] ?? DEFAULT_LABELS;
}

export function itemNoun(section: Section): string {
  switch (section.kind) {
    case "entries":
      return entryLabels(section.role).noun;
    case "text":
      return "paragraph";
    case "skills":
      return "group";
    case "credentials":
      return "certification";
    case "references":
      return "reference";
    case "list":
      return "item";
  }
}

export function blankItem(section: Section): SectionItem {
  const id = uuid();
  switch (section.kind) {
    case "entries":
      return model.EntrySchema.parse({ id });
    case "text":
      return { id, text: [] };
    case "skills":
      return { id, title: "", skills: [] };
    case "credentials":
      return { id, name: "", issuer: "", note: "" };
    case "references":
      return { id, name: "", role: "", company: "", email: "", phone: "" };
    case "list":
      return { id, text: "" };
  }
}

export function orderedItems<T extends { id: string }>(sectionId: string, items: readonly T[]): T[] {
  return model.applyOrder(items, currentResume().selection.order[sectionId]);
}

export function addSectionItem(section: Section): void {
  const item = blankItem(section);
  const order = [...orderedItems<{ id: string }>(section.id, section.items).map((other) => other.id), item.id];
  changeAndFocus(() => {
    setOpen(item.id, true);
    act((ws, resumeId) => {
      model.addItem(ws, resumeId, section.id, item);
      model.reorderChildren(ws, resumeId, section.id, order);
    });
  }, firstFieldKey(section, item.id));
}

/** The field to start typing in. */
function firstFieldKey(section: Section, id: string): string {
  if (section.kind === "entries") return `text:${model.textKey(id, "title")}`;
  return section.kind === "text" ? `text:${id}` : itemFocusKey(id);
}

/** Put an item, or a skill in its group, at a position. */
export function placeChild(parentId: string, id: string, index: number, label: string): void {
  const ws = currentWorkspace();
  const items: { id: string }[] = model.findSection(ws, parentId)?.items ?? childrenOf(parentId);
  const order = orderedItems(parentId, items)
    .map((item) => item.id)
    .filter((other) => other !== id);
  if (index < 0 || index > order.length) {
    announce(index < 0 ? "Already first" : "Already last");
    return;
  }
  order.splice(index, 0, id);
  changeAndFocus(() =>
    act((draft, resumeId) => model.reorderChildren(draft, resumeId, parentId, order)),
  );
  announce(`${label} moved to position ${index + 1} of ${order.length}`);
}

function childrenOf(itemId: string): { id: string }[] {
  const item = model.findItem(currentWorkspace(), itemId);
  return item ? model.childrenOf(item) : [];
}

export function moveChild(
  parentId: string,
  id: string,
  direction: 1 | -1,
  label: string,
  focusKey?: string,
): void {
  const ws = currentWorkspace();
  const items: { id: string }[] = model.findSection(ws, parentId)?.items ?? childrenOf(parentId);
  const index = orderedItems(parentId, items).findIndex((item) => item.id === id);
  placeChild(parentId, id, index + direction, label);
  if (focusKey) focusOn(focusKey);
}
