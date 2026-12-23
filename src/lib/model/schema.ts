import { z } from "zod";
import { CoverLetterSchema } from "@/lib/schema/cover-letter";
import { TemplateIdSchema } from "@/lib/schema/settings";
import { DATE_FORMATS, DateValueSchema } from "./dates";
import { LanguageSchema } from "./language";
import { RichTextSchema } from "./rich-text";

/**
 * The v2 model: one profile holding everything, and resumes that are views over
 * it. See `.md/rework-plan.md` §4.
 *
 * Plain text fields are always strings, never undefined, and are not validated
 * (a half-typed URL is normal while editing). Defaults let fields be added later
 * without a migration.
 */
const str = z.string().default("");

export const LinkSchema = z.object({ url: z.string(), label: str });

// ---- Profile ----

export const PhotoSchema = z.object({
  src: z.string(),
  zoom: z.number().min(1).max(3).default(1),
  offsetX: z.number().min(-100).max(100).default(0),
  offsetY: z.number().min(-100).max(100).default(0),
});

export const ContactSchema = z.object({
  name: str,
  headline: str,
  email: str,
  phone: str,
  location: str,
  website: str,
  linkedin: str,
  github: str,
  photo: PhotoSchema.optional(),
});
export type Contact = z.infer<typeof ContactSchema>;

export const PointSchema = z.object({
  id: z.string(),
  text: RichTextSchema,
  level: z.union([z.literal(0), z.literal(1)]).default(0),
  /** Canonical skills this point is evidence for, filled locally. */
  tags: z.array(z.string()).default([]),
});
export type Point = z.infer<typeof PointSchema>;

export const FieldSchema = z.object({ key: z.string(), label: str, value: str });

export const EntrySchema = z.object({
  id: z.string(),
  /** Role, degree or project name. */
  title: RichTextSchema.default([]),
  /** Employer, school or client. */
  organisation: str,
  location: str,
  start: DateValueSchema.optional(),
  end: DateValueSchema.optional(),
  /** Shown as "Present" in place of `end`. */
  current: z.boolean().default(false),
  link: LinkSchema.optional(),
  summary: RichTextSchema.default([]),
  /** Discipline-specific facts, e.g. CGPA, tech stack, client industry. */
  fields: z.array(FieldSchema).default([]),
  points: z.array(PointSchema).default([]),
});
export type Entry = z.infer<typeof EntrySchema>;

export const ParagraphSchema = z.object({ id: z.string(), text: RichTextSchema });
export type Paragraph = z.infer<typeof ParagraphSchema>;

export const SkillSchema = z.object({ id: z.string(), text: z.string() });

export const SkillGroupSchema = z.object({
  id: z.string(),
  title: str,
  skills: z.array(SkillSchema).default([]),
});
export type SkillGroup = z.infer<typeof SkillGroupSchema>;

export const CredentialSchema = z.object({
  id: z.string(),
  name: str,
  issuer: str,
  date: DateValueSchema.optional(),
  link: LinkSchema.optional(),
  /** e.g. "9 of 13 papers passed". */
  note: str,
});
export type Credential = z.infer<typeof CredentialSchema>;

export const ReferenceSchema = z.object({
  id: z.string(),
  name: str,
  role: str,
  company: str,
  email: str,
  phone: str,
});
export type Reference = z.infer<typeof ReferenceSchema>;

/** Stable meaning of a section, so it can be found after a rename. */
export const SectionRoleSchema = z.enum([
  "summary",
  "achievements",
  "experience",
  "engagements",
  "education",
  "projects",
  "skills",
  "systems",
  "certifications",
  "activities",
  "awards",
  "languages",
  "interests",
  "references",
  "custom",
]);
export type SectionRole = z.infer<typeof SectionRoleSchema>;

const sectionBase = {
  id: z.string(),
  role: SectionRoleSchema,
  title: z.string(),
};

export const SectionSchema = z.discriminatedUnion("kind", [
  z.object({ ...sectionBase, kind: z.literal("text"), items: z.array(ParagraphSchema) }),
  z.object({ ...sectionBase, kind: z.literal("entries"), items: z.array(EntrySchema) }),
  z.object({ ...sectionBase, kind: z.literal("skills"), items: z.array(SkillGroupSchema) }),
  z.object({
    ...sectionBase,
    kind: z.literal("credentials"),
    items: z.array(CredentialSchema),
  }),
  z.object({ ...sectionBase, kind: z.literal("list"), items: z.array(SkillSchema) }),
  z.object({
    ...sectionBase,
    kind: z.literal("references"),
    items: z.array(ReferenceSchema),
  }),
]);
export type Section = z.infer<typeof SectionSchema>;
export type SectionKind = Section["kind"];
export type SectionItem = Section["items"][number];

export const ProfileSchema = z.object({
  contact: ContactSchema,
  sections: z.array(SectionSchema),
});
export type Profile = z.infer<typeof ProfileSchema>;

// ---- Resume ----

export const DisciplineIdSchema = z.enum([
  "general",
  "it",
  "hr",
  "accounting",
  "marketing",
  "engineering",
]);
export type DisciplineId = z.infer<typeof DisciplineIdSchema>;

export const StageSchema = z.enum(["entry", "mid", "senior"]);
export type Stage = z.infer<typeof StageSchema>;

/** Contact details that can be printed, in their default order. */
export const CONTACT_KEYS = [
  "location",
  "phone",
  "email",
  "website",
  "linkedin",
  "github",
] as const;
export type ContactKey = (typeof CONTACT_KEYS)[number];

/**
 * Style layers, later ones win:
 *
 *   template → whole resume → section → entry → point
 *
 * Every property is optional and absent means inherited, so "Reset to
 * inherited" is simply removing it. `lib/render/styles.ts` resolves them.
 */
export const BULLET_STYLES = ["disc", "dash", "square", "number", "none"] as const;
export const BulletStyleSchema = z.enum(BULLET_STYLES);
export type BulletStyle = z.infer<typeof BulletStyleSchema>;

export const HeaderStyleSchema = z.object({
  align: z.enum(["left", "center", "right"]).optional(),
  /** Printed details in order. One left out is not printed. */
  contact: z.array(z.enum(CONTACT_KEYS)).optional(),
  separator: z.enum(["bar", "dot", "comma", "space"]).optional(),
  icons: z.boolean().optional(),
  headline: z.boolean().optional(),
  photo: z.boolean().optional(),
});
export type HeaderStyle = z.infer<typeof HeaderStyleSchema>;

export const EntryStyleSchema = z.object({
  bullet: BulletStyleSchema.optional(),
  /** Relative to the resume's base size. */
  textSize: z.number().min(0.8).max(1.3).optional(),
  /** Multiplies the gaps between lines and entries. */
  spacing: z.number().min(0.4).max(2).optional(),
  align: z.enum(["left", "justify"]).optional(),
  order: z.enum(["organisation", "role"]).optional(),
  dates: z.enum(["right", "inline", "below"]).optional(),
  location: z.boolean().optional(),
  fields: z.enum(["inline", "lines"]).optional(),
  startOnNewPage: z.boolean().optional(),
  keepTogether: z.boolean().optional(),
});
export type EntryStyle = z.infer<typeof EntryStyleSchema>;

export const SectionStyleSchema = EntryStyleSchema.extend({
  heading: z.boolean().optional(),
  headingSize: z.number().min(0.8).max(1.8).optional(),
  headingCase: z.enum(["as-typed", "upper"]).optional(),
  headingRule: z.enum(["none", "thin", "accent"]).optional(),
  skillsLayout: z.enum(["lines", "inline", "columns-2", "columns-3"]).optional(),
});
export type SectionStyle = z.infer<typeof SectionStyleSchema>;

export const PointStyleSchema = z.object({
  bullet: BulletStyleSchema.optional(),
  strong: z.boolean().optional(),
  keepWithNext: z.boolean().optional(),
  /** Indent for this resume only. */
  level: z.union([z.literal(0), z.literal(1)]).optional(),
});
export type PointStyle = z.infer<typeof PointStyleSchema>;

export const DesignSchema = z.object({
  templateId: TemplateIdSchema.default("classic"),
  fontFamily: z.string().default("Inter"),
  /** Name and section headings. The body font when absent. */
  headingFont: z.string().optional(),
  fontSize: z.number().min(8).max(16).default(10.5),
  lineHeight: z.number().min(1).max(2).default(1.4),
  primaryColor: z.string().default("#111827"),
  accentColor: z.string().default("#2563eb"),
  pageSize: z.enum(["A4", "Letter"]).default("A4"),
  /** Points, on every side unless `marginY` sets top and bottom apart. */
  margins: z.number().min(0).max(72).default(18),
  marginY: z.number().min(0).max(72).optional(),
  spacing: z.enum(["compact", "normal", "spacious"]).default("normal"),
  dateFormat: z.enum(DATE_FORMATS).default("as-typed"),
  header: HeaderStyleSchema.default({}),
  /** Every section, unless one says otherwise. */
  allSections: SectionStyleSchema.default({}),
  sections: z.record(z.string(), SectionStyleSchema).default({}),
  entries: z.record(z.string(), EntryStyleSchema).default({}),
  points: z.record(z.string(), PointStyleSchema).default({}),
});
export type Design = z.infer<typeof DesignSchema>;

export const SectionPlacementSchema = z.object({
  sectionId: z.string(),
  region: z.enum(["main", "side"]).default("main"),
  visible: z.boolean().default(true),
  /** Heading for this resume only. */
  title: z.string().optional(),
});
export type SectionPlacement = z.infer<typeof SectionPlacementSchema>;

export const TargetSchema = z.object({
  company: str,
  jobTitle: str,
  description: str,
  /** Corrections to what was read from the post: terms that do not matter… */
  ignored: z.array(z.string()).optional(),
  /** …and ones the user added, by name. */
  added: z.array(z.string()).optional(),
});
export type Target = z.infer<typeof TargetSchema>;

export const ResumeSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Editing the base edits the profile; a tailored resume keeps its own wording. */
  kind: z.enum(["base", "tailored"]),
  archived: z.boolean().default(false),
  createdAt: z.string(),
  discipline: DisciplineIdSchema.default("general"),
  /** A speciality within the field, such as audit. One that is unknown is ignored. */
  track: z.string().max(40).optional(),
  stage: StageSchema.default("mid"),
  /** Of the headings and labels we print. What the user wrote is never translated. */
  language: LanguageSchema.default("en"),
  target: TargetSchema.optional(),
  layout: z.array(SectionPlacementSchema),
  selection: z
    .object({
      hidden: z.array(z.string()).default([]),
      order: z.record(z.string(), z.array(z.string())).default({}),
    })
    .default({ hidden: [], order: {} }),
  /** Wording for this resume only, keyed by `textKey`. */
  overrides: z.record(z.string(), RichTextSchema).default({}),
  design: DesignSchema,
  coverLetter: CoverLetterSchema.optional(),
  /** Suggestions the user rejected. */
  dismissed: z.array(z.string()).default([]),
});
export type Resume = z.infer<typeof ResumeSchema>;

export const WorkspaceSchema = z.object({
  version: z.literal(2),
  profile: ProfileSchema,
  resumes: z.array(ResumeSchema).min(1),
  activeResumeId: z.string(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;
