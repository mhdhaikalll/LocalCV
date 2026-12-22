import { current, isDraft } from "immer";
import { uuid } from "@/lib/uuid";
import type { DateValue } from "./dates";
import { normalizeRichText, sameRichText, type RichText } from "./rich-text";
import { applyOrder, textKey, textKeyOwner, type TextPart } from "./resolve";
import type {
  Contact,
  Entry,
  Point,
  Resume,
  Section,
  SectionItem,
  Target,
  Workspace,
} from "./schema";
import { childrenOf, createSection, profileIds, type SectionDefault } from "./workspace";

/**
 * Every way to change a workspace. These functions hold the editing rules:
 *
 *  - Base resume: wording and order change the profile.
 *  - Tailored resume: wording, order, headings and visibility change only that
 *    resume.
 *  - Facts (contact, dates, employers, skills) always change the profile.
 *  - New content always joins the profile. Added from a tailored resume, it
 *    starts hidden everywhere else.
 *
 * They mutate their argument and are meant to run inside `store.apply`. Unknown
 * ids are ignored, because the UI can act on something undo has just removed.
 */

export function getResume(ws: Workspace, resumeId: string): Resume | undefined {
  return ws.resumes.find((resume) => resume.id === resumeId);
}

export function findSection(ws: Workspace, sectionId: string): Section | undefined {
  return ws.profile.sections.find((section) => section.id === sectionId);
}

export function findItem(ws: Workspace, itemId: string): SectionItem | undefined {
  for (const section of ws.profile.sections) {
    const item = (section.items as SectionItem[]).find((candidate) => candidate.id === itemId);
    if (item) return item;
  }
  return undefined;
}

function findEntry(ws: Workspace, entryId: string): Entry | undefined {
  const item = findItem(ws, entryId);
  return item && "points" in item ? item : undefined;
}

/** The array holding `parentId`'s children: a section's items, or an item's own. */
function childList(ws: Workspace, parentId: string): { id: string }[] | undefined {
  const section = findSection(ws, parentId);
  if (section) return section.items;
  const item = findItem(ws, parentId);
  return item ? childrenOf(item) : undefined;
}

function clone<T>(value: T): T {
  return structuredClone(isDraft(value) ? (current(value as object) as T) : value);
}

// ---- Wording ----

interface TextSlot {
  get: () => RichText;
  set: (text: RichText) => void;
}

function textSlot(ws: Workspace, id: string, part?: TextPart): TextSlot | undefined {
  if (part) {
    const entry = findEntry(ws, id);
    return entry && { get: () => entry[part], set: (text) => void (entry[part] = text) };
  }
  for (const section of ws.profile.sections) {
    const candidates =
      section.kind === "text"
        ? section.items
        : section.kind === "entries"
          ? section.items.flatMap((entry) => entry.points)
          : [];
    const node = candidates.find((candidate) => candidate.id === id);
    if (node) return { get: () => node.text, set: (text) => void (node.text = text) };
  }
  return undefined;
}

export function setText(
  ws: Workspace,
  resumeId: string,
  id: string,
  text: RichText,
  part?: TextPart,
): void {
  const resume = getResume(ws, resumeId);
  const slot = textSlot(ws, id, part);
  if (!resume || !slot) return;

  const next = normalizeRichText(text);
  const key = textKey(id, part);
  if (resume.kind === "base") {
    slot.set(next);
    delete resume.overrides[key];
  } else if (sameRichText(next, slot.get())) {
    // Typed back to the original, so it is no longer different.
    delete resume.overrides[key];
  } else {
    resume.overrides[key] = next;
  }
}

/** Drop this resume's wording and show the profile's again. */
export function resetText(ws: Workspace, resumeId: string, id: string, part?: TextPart): void {
  const resume = getResume(ws, resumeId);
  if (resume) delete resume.overrides[textKey(id, part)];
}

/** Promote this resume's wording to the profile. Others keep their own overrides. */
export function promoteText(
  ws: Workspace,
  resumeId: string,
  id: string,
  part?: TextPart,
): void {
  const resume = getResume(ws, resumeId);
  const key = textKey(id, part);
  const text = resume?.overrides[key];
  const slot = textSlot(ws, id, part);
  if (!resume || !text || !slot) return;
  slot.set(clone(text));
  delete resume.overrides[key];
}

// ---- Facts ----

export function updateContact(ws: Workspace, patch: Partial<Contact>): void {
  Object.assign(ws.profile.contact, patch);
}

export type EntryFacts = Partial<
  Pick<Entry, "organisation" | "location" | "current" | "link" | "fields">
> & { start?: DateValue; end?: DateValue };

export function updateEntryFacts(ws: Workspace, entryId: string, patch: EntryFacts): void {
  const entry = findEntry(ws, entryId);
  if (entry) Object.assign(entry, patch);
}

/** Replace a skill group, credential, list item or reference. Ids are kept. */
export function updateItem<T extends Exclude<SectionItem, Entry>>(
  ws: Workspace,
  itemId: string,
  patch: Partial<Omit<T, "id">>,
): void {
  const item = findItem(ws, itemId);
  if (item && !("points" in item)) Object.assign(item, patch);
}

// ---- Adding ----

function hideElsewhere(ws: Workspace, resume: Resume, id: string): void {
  if (resume.kind === "base") return;
  for (const other of ws.resumes) {
    if (other.id !== resume.id) other.selection.hidden.push(id);
  }
}

function insertAfter<T extends { id: string }>(list: T[], item: T, afterId?: string): void {
  const index = afterId ? list.findIndex((other) => other.id === afterId) : -1;
  list.splice(index === -1 ? list.length : index + 1, 0, item);
}

/** Add an item to a section. Its shape must match the section's kind. */
export function addItem(
  ws: Workspace,
  resumeId: string,
  sectionId: string,
  item: SectionItem,
  afterId?: string,
): void {
  const resume = getResume(ws, resumeId);
  const section = findSection(ws, sectionId);
  if (!resume || !section) return;
  insertAfter(section.items as SectionItem[], item, afterId);
  hideElsewhere(ws, resume, item.id);
}

export function addPoint(
  ws: Workspace,
  resumeId: string,
  entryId: string,
  point: Point,
  afterId?: string,
): void {
  const resume = getResume(ws, resumeId);
  const entry = findEntry(ws, entryId);
  if (!resume || !entry) return;
  insertAfter(entry.points, point, afterId);
  hideElsewhere(ws, resume, point.id);
}

/** Add a section, visible only here when added from a tailored resume. */
export function addSection(
  ws: Workspace,
  resumeId: string,
  definition: SectionDefault,
): string | undefined {
  const resume = getResume(ws, resumeId);
  if (!resume) return undefined;
  const section = createSection(definition);
  ws.profile.sections.push(section);
  for (const other of ws.resumes) {
    other.layout.push({
      sectionId: section.id,
      region: "main",
      visible: resume.kind === "base" || other.id === resume.id,
    });
  }
  return section.id;
}

// ---- Selection and order ----

/** Hide or show an entry, point, skill or credential in one resume. */
export function setHidden(ws: Workspace, resumeId: string, id: string, hidden: boolean): void {
  const selection = getResume(ws, resumeId)?.selection;
  if (!selection) return;
  selection.hidden = selection.hidden.filter((other) => other !== id);
  if (hidden) selection.hidden.push(id);
}

/** Reorder a section's items, or an item's points or skills. */
export function reorderChildren(
  ws: Workspace,
  resumeId: string,
  parentId: string,
  order: string[],
): void {
  const resume = getResume(ws, resumeId);
  const list = childList(ws, parentId);
  if (!resume || !list) return;
  if (resume.kind === "base") {
    const sorted = applyOrder(isDraft(list) ? current(list) : list, order);
    list.splice(0, list.length, ...sorted);
    delete resume.selection.order[parentId];
  } else {
    resume.selection.order[parentId] = [...order];
  }
}

export function reorderSections(ws: Workspace, resumeId: string, order: string[]): void {
  const resume = getResume(ws, resumeId);
  if (!resume) return;
  const placements = resume.layout.map((placement) => ({
    ...clone(placement),
    id: placement.sectionId,
  }));
  resume.layout = applyOrder(placements, order).map((entry) => {
    const { id, ...placement } = entry;
    return { ...placement, sectionId: id };
  });
}

export function updatePlacement(
  ws: Workspace,
  resumeId: string,
  sectionId: string,
  patch: { visible?: boolean; region?: "main" | "side" },
): void {
  const placement = getResume(ws, resumeId)?.layout.find((p) => p.sectionId === sectionId);
  if (placement) Object.assign(placement, patch);
}

/** A blank title returns a tailored resume to the profile's heading. */
export function renameSection(
  ws: Workspace,
  resumeId: string,
  sectionId: string,
  title: string,
): void {
  const resume = getResume(ws, resumeId);
  const section = findSection(ws, sectionId);
  const placement = resume?.layout.find((p) => p.sectionId === sectionId);
  if (!resume || !section || !placement) return;
  if (resume.kind === "base") {
    section.title = title;
    delete placement.title;
  } else if (title.trim() === "" || title === section.title) {
    delete placement.title;
  } else {
    placement.title = title;
  }
}

// ---- Permanent deletion ----

/** Names the resumes that currently show something, for the delete prompt. */
export function resumesShowing(ws: Workspace, id: string): Resume[] {
  return ws.resumes.filter((resume) => {
    const hidden = new Set(resume.selection.hidden);
    const placed = (sectionId: string) =>
      resume.layout.some((p) => p.sectionId === sectionId && p.visible);
    return ws.profile.sections.some((section) => {
      if (!placed(section.id)) return false;
      if (section.id === id) return true;
      return section.items.some(
        (item) =>
          !hidden.has(item.id) &&
          (item.id === id ||
            childrenOf(item).some((child) => child.id === id && !hidden.has(id))),
      );
    });
  });
}

/** Remove a section, item, point or skill from the profile and every resume. */
export function deleteForever(ws: Workspace, id: string): void {
  const before = profileIds(ws.profile);
  const drop = (list: { id: string }[]) => {
    const index = list.findIndex((node) => node.id === id);
    if (index !== -1) list.splice(index, 1);
  };
  drop(ws.profile.sections);
  for (const section of ws.profile.sections) {
    drop(section.items);
    for (const item of section.items) drop(childrenOf(item));
  }

  const remaining = new Set(profileIds(ws.profile));
  const gone = new Set(before.filter((other) => !remaining.has(other)));
  if (!gone.size) return;
  for (const resume of ws.resumes) {
    resume.layout = resume.layout.filter((p) => !gone.has(p.sectionId));
    resume.selection.hidden = resume.selection.hidden.filter((other) => !gone.has(other));
    for (const [parent, order] of Object.entries(resume.selection.order)) {
      if (gone.has(parent)) delete resume.selection.order[parent];
      else resume.selection.order[parent] = order.filter((other) => !gone.has(other));
    }
    for (const key of Object.keys(resume.overrides)) {
      if (gone.has(textKeyOwner(key))) delete resume.overrides[key];
    }
  }
}

// ---- Resumes ----

/**
 * Start a tailored resume from an existing one, keeping its selection, wording
 * and design. The cover letter and rejected suggestions belong to the old job.
 */
export function createTailoredResume(
  ws: Workspace,
  fromId: string,
  options: { name: string; target?: Target },
): string | undefined {
  const source = getResume(ws, fromId);
  if (!source) return undefined;
  const copy = clone(source);
  delete copy.coverLetter;
  delete copy.target;
  const id = uuid();
  ws.resumes.push({
    ...copy,
    id,
    name: options.name,
    kind: "tailored",
    archived: false,
    createdAt: new Date().toISOString(),
    dismissed: [],
    ...(options.target ? { target: options.target } : {}),
  });
  ws.activeResumeId = id;
  return id;
}

export function updateResume(
  ws: Workspace,
  resumeId: string,
  patch: Partial<
    Pick<Resume, "name" | "discipline" | "stage" | "target" | "coverLetter" | "dismissed">
  > & { archived?: boolean },
): void {
  const resume = getResume(ws, resumeId);
  if (!resume) return;
  Object.assign(resume, patch);
  // The base is what new resumes start from, so it is always available.
  if (resume.kind === "base") resume.archived = false;
}

export function updateDesign(
  ws: Workspace,
  resumeId: string,
  patch: Partial<Resume["design"]>,
): void {
  const resume = getResume(ws, resumeId);
  if (resume) Object.assign(resume.design, patch);
}

/** The base resume cannot be deleted. */
export function deleteResume(ws: Workspace, resumeId: string): void {
  const resume = getResume(ws, resumeId);
  if (!resume || resume.kind === "base") return;
  ws.resumes = ws.resumes.filter((other) => other.id !== resumeId);
  if (ws.activeResumeId === resumeId) {
    ws.activeResumeId = ws.resumes.find((other) => other.kind === "base")!.id;
  }
}
