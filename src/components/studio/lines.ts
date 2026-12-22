import { uuid } from "@/lib/uuid";
import * as model from "@/lib/model";
import type { Point, RichText } from "@/lib/model";
import { act, currentResume, currentWorkspace } from "./workspace";
import { announce, changeAndFocus, setOpen, type Caret } from "./studio-ui";

/**
 * Everything a line can do. A line is a point of an entry or a paragraph of a
 * text section; `parentId` is that entry or section.
 */
export interface LineRef {
  id: string;
  parentId: string;
}

type Line = { id: string; text: RichText; level?: 0 | 1 };

export const lineFocusKey = (id: string) => `text:${id}`;
export const addLineFocusKey = (parentId: string) => `add-line:${parentId}`;

function entryOf(parentId: string) {
  const item = model.findItem(currentWorkspace(), parentId);
  return item && "points" in item ? item : undefined;
}

/** Lines in this resume's order, hidden ones included, as the editor lists them. */
export function linesOf(parentId: string): Line[] {
  const resume = currentResume();
  const order = resume.selection.order[parentId];
  const entry = entryOf(parentId);
  if (entry) return model.applyOrder(entry.points, order);
  const section = model.findSection(currentWorkspace(), parentId);
  return section?.kind === "text" ? model.applyOrder(section.items, order) : [];
}

function shownText(id: string, original: RichText): RichText {
  return currentResume().overrides[model.textKey(id)] ?? original;
}

export function setLineText(id: string, text: RichText): void {
  act((ws, resumeId) => model.setText(ws, resumeId, id, text), `text:${id}`);
}

/** Add lines after another one (first when null) and focus the last. */
export function addLines(
  parentId: string,
  texts: RichText[],
  afterId: string | null,
  options: { level?: 0 | 1; caret?: Caret; also?: Parameters<typeof act>[0] } = {},
): void {
  if (!texts.length) return;
  const isEntry = entryOf(parentId) !== undefined;
  const lines: Point[] = texts.map((text) => ({
    id: uuid(),
    text: model.normalizeRichText(text),
    level: options.level ?? 0,
    tags: [],
  }));
  const shown = linesOf(parentId).map((line) => line.id);
  changeAndFocus(
    () =>
      act((ws, resumeId) => {
        options.also?.(ws, resumeId);
        if (isEntry) {
          model.insertPoints(ws, resumeId, parentId, lines, afterId);
          return;
        }
        let after = afterId ?? undefined;
        for (const { id, text } of lines) {
          model.addItem(ws, resumeId, parentId, { id, text }, after);
          after = id;
        }
        const at = afterId === null ? 0 : shown.indexOf(afterId) + 1 || shown.length;
        shown.splice(at, 0, ...lines.map((line) => line.id));
        model.reorderChildren(ws, resumeId, parentId, shown);
      }),
    lineFocusKey(lines[lines.length - 1].id),
    options.caret ?? "end",
  );
}

/** Enter: what follows the caret becomes the next line. */
export function splitLine(ref: LineRef, before: RichText, after: RichText): void {
  const line = linesOf(ref.parentId).find((candidate) => candidate.id === ref.id);
  if (!line) return;
  if (model.isBlank(before) && model.isBlank(after)) {
    // Enter on an empty line steps out of the indent instead of adding another.
    if (levelOf(line) === 1) setLevel(ref.id, 0);
    return;
  }
  addLines(ref.parentId, [after], ref.id, {
    level: levelOf(line),
    caret: "start",
    also: (ws, resumeId) => model.setText(ws, resumeId, ref.id, before),
  });
}

function levelOf(line: Line): 0 | 1 {
  return currentResume().design.points[line.id]?.level ?? line.level ?? 0;
}

export function setLevel(id: string, level: 0 | 1): void {
  act((ws, resumeId) => model.setPointLevel(ws, resumeId, id, level));
  announce(level === 1 ? "Indented" : "Moved out");
}

/** Tab and Shift+Tab. False when there is nothing to do, so focus moves on. */
export function indentLine(ref: LineRef, direction: 1 | -1): boolean {
  const lines = linesOf(ref.parentId);
  const index = lines.findIndex((line) => line.id === ref.id);
  const line = lines[index];
  if (!line || line.level === undefined) return false;
  const level = levelOf(line);
  if (direction === 1 && (level === 1 || index === 0)) return false;
  if (direction === -1 && level === 0) return false;
  setLevel(ref.id, direction === 1 ? 1 : 0);
  return true;
}

/** Backspace on an empty line: remove it and go back to the one before. */
export function removeEmptyLine(ref: LineRef): void {
  const lines = linesOf(ref.parentId);
  const index = lines.findIndex((line) => line.id === ref.id);
  const next = lines[index - 1] ?? lines[index + 1];
  changeAndFocus(
    () => act((ws, resumeId) => model.removeEmptyLine(ws, resumeId, ref.id)),
    next ? lineFocusKey(next.id) : addLineFocusKey(ref.parentId),
    index > 0 ? "end" : "start",
  );
}

/** Arrow keys past the first or last row of text. */
export function neighbourLine(ref: LineRef, direction: 1 | -1): string | undefined {
  const lines = linesOf(ref.parentId);
  return lines[lines.findIndex((line) => line.id === ref.id) + direction]?.id;
}

/** Entries of the section an entry is in, in this resume's order. */
function siblingEntries(entryId: string): string[] {
  const section = currentWorkspace().profile.sections.find((candidate) =>
    candidate.items.some((item) => item.id === entryId),
  );
  if (section?.kind !== "entries") return [];
  return model
    .applyOrder(section.items, currentResume().selection.order[section.id])
    .map((entry) => entry.id);
}

/** Alt+↑ and Alt+↓, continuing into the next entry at either end. */
export function moveLine(ref: LineRef, direction: 1 | -1, caret?: Caret): void {
  const lines = linesOf(ref.parentId);
  const index = lines.findIndex((line) => line.id === ref.id);
  if (index === -1) return;
  const to = index + direction;
  if (to >= 0 && to < lines.length) {
    placeLine(ref, ref.parentId, to, caret);
    return;
  }
  const entries = siblingEntries(ref.parentId);
  const neighbour = entries[entries.indexOf(ref.parentId) + direction];
  if (!neighbour || !entryOf(ref.parentId)) {
    announce(direction === -1 ? "Already first" : "Already last");
    return;
  }
  placeLine(ref, neighbour, direction === -1 ? linesOf(neighbour).length : 0, caret);
}

/** Put a line at a position, in this list or another entry's. */
export function placeLine(
  ref: LineRef,
  parentId: string,
  index: number,
  caret?: Caret,
): void {
  changeAndFocus(
    () => {
      act((ws, resumeId) => {
        if (entryOf(parentId)) {
          model.movePoint(ws, resumeId, ref.id, parentId, index);
          return;
        }
        const order = linesOf(parentId)
          .map((line) => line.id)
          .filter((id) => id !== ref.id);
        order.splice(index, 0, ref.id);
        model.reorderChildren(ws, resumeId, parentId, order);
      });
      if (parentId !== ref.parentId) setOpen(parentId, true);
    },
    caret === undefined ? undefined : lineFocusKey(ref.id),
    caret,
  );
  const lines = linesOf(parentId);
  const entry = parentId === ref.parentId ? undefined : entryOf(parentId);
  announce(
    entry
      ? `Moved to ${entry.organisation || model.toPlain(entry.title) || "another entry"}, position ${index + 1} of ${lines.length}`
      : `Moved to position ${index + 1} of ${lines.length}`,
  );
}

export function duplicateLine(ref: LineRef): void {
  const line = linesOf(ref.parentId).find((candidate) => candidate.id === ref.id);
  if (!line) return;
  addLines(ref.parentId, [shownText(line.id, line.text)], ref.id, { level: levelOf(line) });
}

const BULLET = /^\s*(?:[•●○◦▪▫■□‣⁃∙·*–—-]|\(?\d{1,2}[.)]|o(?=\s{2,}|\t))\s*(?=\S)/u;

/** Pasted text as separate lines, without the bullets it came with. */
export function pastedLines(text: string): string[] {
  return text
    .split(/\r\n|\r|\n/)
    .map((line) => {
      const stripped = line.replace(BULLET, "");
      // "-5% costs" and "2.5 years" start with something that only looks like one.
      const lostNumber = /^\s*(?:[-–—]\d|\d+[.)]\d)/.test(line);
      return (lostNumber ? line : stripped).trim();
    })
    .filter((line) => line !== "" && !/^[•●○◦▪▫■□‣⁃∙·*–—-]+$/u.test(line));
}

/** Several lines pasted into the middle of one. */
export function pasteLines(
  ref: LineRef,
  before: RichText,
  lines: string[],
  after: RichText,
): void {
  const line = linesOf(ref.parentId).find((candidate) => candidate.id === ref.id);
  if (!line || lines.length < 2) return;
  const [first, ...rest] = lines.map((text): RichText => [{ text }]);
  const last = rest[rest.length - 1];
  const caret = lines[lines.length - 1].length;
  rest[rest.length - 1] = [...last, ...after];
  addLines(ref.parentId, rest, ref.id, {
    level: levelOf(line),
    caret,
    also: (ws, resumeId) => model.setText(ws, resumeId, ref.id, [...before, ...first]),
  });
  announce(`${lines.length} lines added`);
}
