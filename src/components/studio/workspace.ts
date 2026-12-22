"use client";

import { useWorkspaceStore } from "@/lib/store/workspace-store";
import {
  getResume,
  type Resume,
  type Section,
  type SectionPlacement,
  type Workspace,
} from "@/lib/model";

/** Change the workspace for the open resume. Edits sharing `merge` undo as one. */
export function act(
  recipe: (ws: Workspace, resumeId: string) => void,
  merge?: string,
): void {
  useWorkspaceStore.getState().apply((ws) => recipe(ws, ws.activeResumeId), { merge });
}

/** The workspace right now, for event handlers. The studio renders only once loaded. */
export function currentWorkspace(): Workspace {
  return useWorkspaceStore.getState().workspace!;
}

export function currentResume(): Resume {
  const ws = currentWorkspace();
  return getResume(ws, ws.activeResumeId)!;
}

const activeResume = (ws: Workspace): Resume =>
  ws.resumes.find((resume) => resume.id === ws.activeResumeId)!;

/**
 * Select from the open resume or the profile. Return stored values, not new
 * objects, so a component only renders when its own part changes.
 */
export function useResume<T>(select: (resume: Resume) => T): T {
  return useWorkspaceStore((state) => select(activeResume(state.workspace!)));
}

export function useProfile<T>(select: (profile: Workspace["profile"]) => T): T {
  return useWorkspaceStore((state) => select(state.workspace!.profile));
}

export function useSection(sectionId: string): Section | undefined {
  return useProfile((profile) => profile.sections.find((section) => section.id === sectionId));
}

export function usePlacement(sectionId: string): SectionPlacement | undefined {
  return useResume((resume) => resume.layout.find((p) => p.sectionId === sectionId));
}

/** The heading a section prints under in this resume. */
export function useSectionTitle(sectionId: string): string {
  const section = useSection(sectionId);
  return usePlacement(sectionId)?.title ?? section?.title ?? "";
}

export function isTailored(resume: Resume): boolean {
  return resume.kind === "tailored";
}
