import type { Design, DisciplineId, RichText, Stage } from "@/lib/model";

export type SuggestionCategory =
  | "impact"
  | "wording"
  | "keywords"
  | "structure"
  | "length"
  | "risk";

export type RuleId =
  | "weak-opening"
  | "repeated-opening"
  | "tense"
  | "first-person"
  | "add-number"
  | "too-long"
  | "too-short"
  | "duplicate"
  | "confidential"
  | "date-unclear"
  | "date-formats"
  | "section-order"
  | "thin-page"
  | "job-show"
  | "job-reworded"
  | "job-move-up"
  | "job-add-skill"
  | "job-missing"
  | "ai-wording"
  | "ai-summary"
  | "ai-order"
  | "ai-hide"
  | "ai-question"
  | "ai-review";

/** Where a suggestion belongs. Absent when it is about the whole resume. */
export interface SuggestionTarget {
  sectionId: string;
  itemId?: string;
  /** A point, or a skill in a group. */
  childId?: string;
}

/** Everything accepting a suggestion can do. Never free-form code. */
export type Operation =
  /** Up to three wordings to choose from. */
  | { op: "replaceText"; id: string; options: RichText[] }
  /** A first paragraph for a section that has none. */
  | { op: "addText"; sectionId: string; options: RichText[] }
  | { op: "resetText"; id: string }
  | { op: "hide"; id: string }
  /** Shows it and whatever it sits in. */
  | { op: "show"; sectionId: string; itemId: string; childId?: string }
  | { op: "reorder"; parentId: string; order: string[] }
  | { op: "addSkill"; groupId: string; skill: string }
  | { op: "applyPack"; discipline: DisciplineId; track?: string; stage: Stage }
  | { op: "setDesign"; patch: Partial<Pick<Design, "dateFormat" | "spacing">> };

export type ClaimKind =
  | "number"
  | "skill"
  | "name"
  /** A qualification, a level or being in charge. */
  | "standing";

/** Something in a new wording that the user never said, by position in its text. */
export interface Claim {
  kind: ClaimKind;
  text: string;
  start: number;
  end: number;
  /** It is in the profile, but not in the job this wording belongs to. */
  elsewhere?: true;
}

export interface Suggestion {
  /** The same problem always gets the same id, so rejecting it lasts. */
  id: string;
  source: "rule" | "ai";
  rule: RuleId;
  category: SuggestionCategory;
  target?: SuggestionTarget;
  /** Says what to do. */
  title: string;
  /** Says why, in a sentence. */
  reason: string;
  /**
   * What only the user knows. With an operation as well, accepting means
   * answering yes, so it is never part of "accept all".
   */
  question?: string;
  operation?: Operation;
  /**
   * For each option of the operation, what the guard could not find in the
   * profile. An option with any is never accepted in one click.
   */
  claims?: Claim[][];
  /** The text it was written for. Accepting does nothing once that changed. */
  basedOn?: string;
}
