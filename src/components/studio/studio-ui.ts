"use client";

import { flushSync } from "react-dom";
import { create } from "zustand";
import type { PackChoice } from "@/lib/disciplines";
import type { FoundResume } from "@/lib/import/recognise";
import type { Resume } from "@/lib/model";
import type { ResumePlan } from "@/lib/render";

/** What the editor and the design controls are pointed at. */
export interface Target {
  /** A section id, or "contact". */
  sectionId: string;
  itemId?: string;
  pointId?: string;
}

/** Design controls can also apply to everything. */
export type DesignScope = "resume" | "header" | "all" | "target";

export type Mode = "write" | "tailor" | "design" | "check" | "letter";
export type Pane = Mode | "preview";

/** Shown above the panes until dismissed. */
export interface Notice {
  title: string;
  lines: string[];
  /** Offers to take back what the notice is about. */
  undo?: string;
}

/** What was found in a file, to be checked before it is used. */
export interface Review {
  fileName: string;
  found: FoundResume;
  warnings: string[];
  settings: Pick<Resume, "discipline" | "track" | "stage" | "design">;
  /** Resumes it will replace; 0 when there is nothing to lose. */
  replaces: number;
}

interface StudioUi {
  /** On a phone the preview is a third tab; beside it on wider screens. */
  pane: Pane;
  mode: Mode;
  target: Target;
  scope: DesignScope;
  outlineOpen: boolean;
  /** Entries whose details are open. */
  open: Readonly<Record<string, boolean>>;
  plan: Pick<ResumePlan, "pageCount" | "lastPageFill" | "oversized"> | null;
  /** Printed lines per point, from the real preview. */
  lines: Readonly<Record<string, number>>;
  /** Read out to screen readers. */
  announcement: string;
  deleting: { id: string; label: string } | null;
  /** Entering a job post, for a new resume or the open one. */
  jobDialog: "new" | "edit" | null;
  /** Pages of the cover letter, from its preview. */
  letterPages: number | null;
  dialog: "import" | "versions" | "pdf-tips" | null;
  review: Review | null;
  notice: Notice | null;
  /** The first-run screen was answered, even if nothing is typed yet. */
  started: boolean;
  /** Said on screen too, for a moment. */
  toast: { id: number; text: string; undo: boolean } | null;
  /** Being shown around: asked, or under way. */
  tour: "offer" | "on" | null;
  /** Of the preview. 1 fits the page to its pane. */
  zoom: number;
  /** Chosen on the landing page, for the first-run screen to start from. */
  field: (PackChoice & { name?: string }) | null;
}

export const useStudioUi = create<StudioUi>(() => ({
  pane: "write",
  mode: "write",
  target: { sectionId: "contact" },
  scope: "resume",
  outlineOpen: false,
  open: {},
  plan: null,
  lines: {},
  announcement: "",
  deleting: null,
  jobDialog: null,
  letterPages: null,
  dialog: null,
  review: null,
  notice: null,
  started: false,
  toast: null,
  tour: null,
  zoom: 1,
  field: null,
}));

export const setUi = useStudioUi.setState;

export function showPane(pane: Pane): void {
  setUi(pane === "preview" ? { pane } : { pane, mode: pane });
}

export function setOpen(id: string, open: boolean): void {
  setUi((state) => ({ open: { ...state.open, [id]: open } }));
}

let toasts = 0;

/**
 * Tell screen readers what happened. With `show` it is on screen as well, for
 * changes that are easy to miss; "undo" offers to take the last edit back.
 */
export function announce(message: string, show?: "show" | "undo"): void {
  // The same message twice in a row has to be a change to be read again.
  setUi((state) => ({
    announcement: state.announcement === message ? `${message}\u00a0` : message,
    ...(show ? { toast: { id: ++toasts, text: message, undo: show === "undo" } } : {}),
  }));
}

/** Where to put the caret: an end, or a character position. */
export type Caret = "start" | "end" | number;

const focusTargets = new Map<string, (at: Caret) => void>();

/** Make a control reachable by `focusOn`. Returns the clean-up. */
export function registerFocus(key: string, focus: (at: Caret) => void): () => void {
  focusTargets.set(key, focus);
  return () => {
    if (focusTargets.get(key) === focus) focusTargets.delete(key);
  };
}

export function focusOn(key: string, at: Caret = "end"): void {
  focusTargets.get(key)?.(at);
}

/**
 * Make a change, let React draw it, then move focus, all within the same event:
 * phones only open their keyboard for a focus that happens during a tap.
 */
export function changeAndFocus(change: () => void, key?: string, at?: Caret): void {
  flushSync(change);
  if (key) focusOn(key, at);
}
