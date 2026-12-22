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
  | "job-missing";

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
  | { op: "resetText"; id: string }
  | { op: "hide"; id: string }
  /** Shows it and whatever it sits in. */
  | { op: "show"; sectionId: string; itemId: string; childId?: string }
  | { op: "reorder"; parentId: string; order: string[] }
  | { op: "addSkill"; groupId: string; skill: string }
  | { op: "applyPack"; discipline: DisciplineId; stage: Stage }
  | { op: "setDesign"; patch: Partial<Pick<Design, "dateFormat" | "spacing">> };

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
  /** The text it was written for. Accepting does nothing once that changed. */
  basedOn?: string;
}
