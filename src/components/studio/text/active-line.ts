"use client";

import type { Editor } from "@tiptap/core";
import { create } from "zustand";

/** The one line being edited, so a single toolbar can act on it. */
export const useActiveLine = create<{ editor: Editor | null; linking: boolean }>(() => ({
  editor: null,
  linking: false,
}));

/**
 * Marks controls that act on the line being edited. Focus moving into one does
 * not end the edit.
 */
export const KEEPS_LINE = { "data-keeps-line": "" } as const;

export function keepsLine(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-keeps-line]") !== null;
}
