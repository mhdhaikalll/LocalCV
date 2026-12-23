import { z } from "zod";
import { DisciplineIdSchema, SectionRoleSchema, StageSchema } from "@/lib/model";
import { COVER_LETTER_TONES, MAX_PARAGRAPHS } from "@/lib/schema/cover-letter";

/**
 * What the browser may send for each task and what comes back. Shared by both
 * sides, so neither accepts anything the other does not know about.
 *
 * Every request field is capped: the provider costs money, and an uncapped
 * prompt is a way to spend it. Objects are strict, so a contact field cannot be
 * added to a request without this file changing.
 */

const line = z.string().max(1_500);
const short = z.string().max(300);
const PointBody = z.strictObject({ id: z.string().max(12), text: line });

const EntryBody = z.strictObject({
  id: z.string().max(12),
  title: short,
  organisation: short,
  dates: z.string().max(80),
  facts: z.array(short).max(12),
  summary: line,
  points: z.array(PointBody).max(40),
});
export type EntryBody = z.infer<typeof EntryBody>;

const SectionBody = z.strictObject({
  heading: short,
  role: SectionRoleSchema,
  entries: z.array(EntryBody).max(40).optional(),
  paragraphs: z.array(PointBody).max(20).optional(),
  /** Skills, languages, certifications. */
  items: z.array(short).max(150).optional(),
});
export type SectionBody = z.infer<typeof SectionBody>;

const ResumeBody = z.strictObject({ sections: z.array(SectionBody).max(30) });
const JobBody = z.strictObject({ title: short, post: z.string().max(12_000) });
const requirements = z.array(z.string().max(400)).max(8);

const common = {
  discipline: DisciplineIdSchema,
  /** A speciality of the field. One it does not have is ignored. */
  track: z.string().max(40).optional(),
  stage: StageSchema,
};

export const AiRequestSchema = z.discriminatedUnion("task", [
  /** Up to three wordings of one point. */
  z.strictObject({
    task: z.literal("point"),
    ...common,
    text: line.min(1),
    jobTitle: short,
    requirements,
    /** What the user answered when asked about this point. */
    answers: z.array(z.strictObject({ question: short, answer: z.string().max(500) })).max(3),
  }),
  /** Questions that would make one entry stronger. */
  z.strictObject({ task: z.literal("questions"), ...common, entry: EntryBody }),
  z.strictObject({
    task: z.literal("summary"),
    ...common,
    current: line,
    /** Worked out from the dates, when they are all clear. */
    years: z.number().int().min(0).max(60).optional(),
    resume: ResumeBody,
    requirements,
  }),
  /** Changes that bring a resume closer to one job post. */
  z.strictObject({ task: z.literal("tailor"), ...common, resume: ResumeBody, job: JobBody }),
  /** What a hiring manager in the field would say. */
  z.strictObject({ task: z.literal("review"), ...common, resume: ResumeBody, job: JobBody.optional() }),
  z.strictObject({
    task: z.literal("letter"),
    ...common,
    tone: z.enum(COVER_LETTER_TONES),
    paragraphs: z.array(z.string().max(3_000)).min(1).max(MAX_PARAGRAPHS),
    jobTitle: short,
    company: short,
    requirements,
  }),
]);
export type AiRequest = z.infer<typeof AiRequestSchema>;
export type AiTask = AiRequest["task"];

/**
 * Answers carry no length or count limits here: some providers reject those in a
 * strict schema. The guard in the browser trims and drops instead.
 */
const text = z.string();
export const ANSWER_SCHEMAS = {
  point: z.object({ options: z.array(text) }),
  questions: z.object({ questions: z.array(z.object({ point: text, question: text })) }),
  summary: z.object({ options: z.array(text) }),
  tailor: z.object({
    rewrites: z.array(z.object({ id: text, text, reason: text })),
    orders: z.array(z.object({ entry: text, points: z.array(text), reason: text })),
    hide: z.array(z.object({ id: text, reason: text })),
  }),
  review: z.object({
    impression: text,
    findings: z.array(z.object({ id: text, title: text, advice: text })),
  }),
  letter: z.object({ paragraphs: z.array(text) }),
} satisfies Record<AiTask, z.ZodType>;
export type AiAnswer<T extends AiTask = AiTask> = z.infer<(typeof ANSWER_SCHEMAS)[T]>;

/**
 * Ceilings, not targets. Models that think before answering spend part of the
 * tokens on that, so tighter ones would cut them off.
 */
export const TASK_LIMITS: Record<AiTask, { tokens: number; seconds: number }> = {
  point: { tokens: 2_000, seconds: 30 },
  questions: { tokens: 2_000, seconds: 30 },
  summary: { tokens: 2_500, seconds: 40 },
  letter: { tokens: 4_000, seconds: 50 },
  review: { tokens: 5_000, seconds: 55 },
  tailor: { tokens: 6_000, seconds: 55 },
};

/** Characters of JSON. A long resume with a long post is about a third of this. */
export const MAX_REQUEST_LENGTH = 80_000;

/** Everything that can go wrong, as sent by the route. */
export const AI_ERRORS = [
  "ai_off",
  "wrong_origin",
  "invalid_request",
  "too_large",
  "rate_limited",
  "daily_limit",
  "provider_busy",
  "provider_timeout",
  "provider_refused",
  "provider_cut_off",
  "provider_unreadable",
  "provider_error",
] as const;
export type AiErrorCode = (typeof AI_ERRORS)[number];

export interface AiStatus {
  enabled: boolean;
  /** Where the text goes, e.g. "api.openai.com", so the user can be told. */
  provider?: string;
}
