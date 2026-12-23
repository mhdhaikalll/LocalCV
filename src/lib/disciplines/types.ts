import type { TemplateId } from "@/lib/schema";
import type { DisciplineId, SectionKind, SectionRole, Stage } from "@/lib/model";
import type { VocabularySource } from "@/lib/matching/vocabulary";

/** One section of a recommended resume, in order. Contact is always first. */
export interface SectionRecipe {
  role: SectionRole;
  kind: SectionKind;
  title: string;
  /** Only two-column templates use this. */
  region: "main" | "side";
  /** Placed when the user has one, but never added empty. */
  optional?: boolean;
}

/** A fact worth recording on an entry, stored in `Entry.fields`. */
export interface FieldSpec {
  key: string;
  label: string;
  placeholder: string;
}

/** A question that draws a number out of the user. */
export interface MetricPrompt {
  question: string;
  /** Terms that make it relevant. Empty means it always is. */
  about: string[];
}

export interface PointPattern {
  /** Blanks are in braces: "Built {what} with {tools}". */
  pattern: string;
  example: string;
}

/** A check for this field. The engine that runs these arrives with Check mode. */
export type RubricCheck =
  | { type: "section"; role: SectionRole }
  | { type: "field"; role: SectionRole; key: string }
  | { type: "numbers"; share: number }
  | { type: "skills"; min: number }
  | { type: "link" }
  | { type: "confidential"; about: "people" | "clients" };

export interface RubricRule {
  id: string;
  label: string;
  /** Said to the user when the check fails. */
  advice: string;
  /** Relative importance, 1 to 3. */
  weight: 1 | 2 | 3;
  /** Every stage when absent. */
  stages?: Stage[];
  check: RubricCheck;
}

export interface DisciplinePack {
  id: DisciplineId;
  label: string;
  /**
   * Whether someone who works in the field has checked this pack. Until then
   * the interface must call the order "suggested".
   */
  reviewed: boolean;
  recipes: Record<Stage, SectionRecipe[]>;
  entryFields: Partial<Record<SectionRole, FieldSpec[]>>;
  vocabulary: VocabularySource;
  verbs: { strong: string[]; weak: string[] };
  metricPrompts: MetricPrompt[];
  pointPatterns: PointPattern[];
  rubric: RubricRule[];
  /** Templates that suit the field, best first. */
  designs: TemplateId[];
  /** Added to the AI system prompt for this field. */
  aiGuidance: string;
  tracks?: Track[];
}

/**
 * A speciality within a field. It only says what differs from the field, and
 * everything it leaves out stays the field's own. The vocabulary is shared, since
 * someone in payroll still has to match a post that mentions recruitment.
 */
export interface Track {
  id: string;
  label: string;
  /** In place of the field's, for the stages given. */
  recipes?: Partial<Record<Stage, SectionRecipe[]>>;
  /** In place of the field's, for the sections given. */
  entryFields?: Partial<Record<SectionRole, FieldSpec[]>>;
  /** These come before the field's own. */
  strongVerbs?: string[];
  metricPrompts?: MetricPrompt[];
  pointPatterns?: PointPattern[];
  rubric?: { add?: RubricRule[]; drop?: string[] };
  designs?: TemplateId[];
  /** Said after the field's own. */
  aiGuidance?: string;
}
