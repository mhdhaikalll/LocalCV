import { draftLetter, type LetterEmphasis } from "@/lib/cover-letter";
import * as model from "@/lib/model";
import type { Resume, Workspace } from "@/lib/model";
import {
  createEmptyCoverLetter,
  type CoverLetter,
  type CoverLetterTone,
} from "@/lib/schema/cover-letter";
import { readJob } from "@/lib/suggestions";
import { act, currentResume, currentWorkspace } from "../workspace";

export interface LetterJob {
  company: string;
  jobTitle: string;
}

/**
 * The job a letter is for. A tailored resume knows its own, and the main resume
 * keeps it on the letter.
 */
export function letterJob({ target, coverLetter }: Resume): LetterJob {
  const { company = "", jobTitle = "" } = target ?? coverLetter ?? {};
  return { company, jobTitle };
}

/** Whether there is a letter to show, rather than only the job it will be for. */
export function hasLetter({ coverLetter }: Resume): boolean {
  return (coverLetter?.paragraphs.length ?? 0) > 0;
}

/** Edits sharing `merge` undo as one. */
export function changeLetter(patch: Partial<CoverLetter>, merge?: string): void {
  act((ws, resumeId) => {
    const letter = model.getResume(ws, resumeId)?.coverLetter ?? createEmptyCoverLetter();
    model.updateResume(ws, resumeId, { coverLetter: { ...letter, ...patch } });
  }, merge && `letter:${merge}`);
}

export function deleteLetter(): void {
  act((ws, resumeId) => model.updateResume(ws, resumeId, { coverLetter: undefined }));
}

export interface DraftOptions {
  tone: CoverLetterTone;
  emphasis: LetterEmphasis;
}

function draftFor({ profile }: Workspace, resume: Resume, options: DraftOptions) {
  const resolved = model.resolveResume(profile, resume);
  return draftLetter({
    resume: resolved,
    ...letterJob(resume),
    recipient: resume.coverLetter?.recipient.name,
    match: readJob(profile, resolved)?.match,
    ...options,
  });
}

/** Write the letter from the resume. False when the resume has nothing to tell. */
export function writeDraft(options: DraftOptions): boolean {
  const resume = currentResume();
  const draft = draftFor(currentWorkspace(), resume, options);
  if (!draft) return false;
  changeLetter({ ...draft, ...letterJob(resume), tone: options.tone });
  return true;
}
