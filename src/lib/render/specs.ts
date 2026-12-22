import type { TemplateId } from "@/lib/schema/settings";
import type { HeaderStyle, SectionStyle } from "@/lib/model";

/** The lowest section layer: every property has a value. */
export type SectionTokens = Required<SectionStyle>;

export interface TemplateSpec {
  id: TemplateId;
  name: string;
  description: string;
  /**
   * How reliably software reads the text in order. Two columns depend on the
   * parser, so they are never called safe.
   */
  parseSafety: "high" | "medium";
  /** Second column. Without one, side sections print in the main column. */
  side?: { widthPercent: number; gutterPt: number; divider: boolean; align: "left" | "justify" };
  header: {
    align: NonNullable<HeaderStyle["align"]>;
    photo?: { sizePt: number; shape: "circle" | "rounded"; place: "above" | "beside" };
  };
  tokens: {
    /** Relative to the base size. */
    nameScale: number;
    /** Headings in near-black instead of the primary colour. */
    inkHeadings: boolean;
    headingTracking: string | undefined;
    /** Multiplies every vertical gap. */
    gap: number;
    /** A line with a dot beside each entry. */
    timeline: boolean;
  };
  section: SectionTokens;
}

const SECTION: SectionTokens = {
  heading: true,
  headingSize: 1.15,
  headingCase: "as-typed",
  headingRule: "none",
  bullet: "disc",
  textSize: 1,
  spacing: 1,
  align: "justify",
  order: "organisation",
  dates: "right",
  location: true,
  fields: "inline",
  skillsLayout: "lines",
  startOnNewPage: false,
  keepTogether: false,
};

const TOKENS: TemplateSpec["tokens"] = {
  nameScale: 1.9,
  inkHeadings: false,
  headingTracking: undefined,
  gap: 1,
  timeline: false,
};

const SIDE = { widthPercent: 30, gutterPt: 18, divider: true, align: "left" } as const;

function spec(
  id: TemplateId,
  name: string,
  description: string,
  options: {
    header?: Partial<TemplateSpec["header"]>;
    tokens?: Partial<TemplateSpec["tokens"]>;
    section?: Partial<SectionTokens>;
    side?: TemplateSpec["side"];
  } = {},
): TemplateSpec {
  return {
    id,
    name,
    description,
    parseSafety: options.side ? "medium" : "high",
    ...(options.side ? { side: options.side } : {}),
    header: { align: "left", ...options.header },
    tokens: { ...TOKENS, ...options.tokens },
    section: { ...SECTION, ...options.section },
  };
}

/** A new template is a new row here; nothing in the renderer names one. */
export const TEMPLATE_SPECS: Record<TemplateId, TemplateSpec> = {
  classic: spec("classic", "Classic", "Centred header with a thin line under each heading.", {
    header: { align: "center" },
    section: { headingRule: "thin" },
  }),
  modern: spec("modern", "Modern", "Uppercase headings with coloured lines.", {
    header: { align: "center" },
    tokens: { headingTracking: "0.08em" },
    section: { headingCase: "upper", headingRule: "accent" },
  }),
  minimal: spec("minimal", "Minimal", "White space and almost no colour.", {
    header: { align: "center" },
    tokens: { inkHeadings: true },
  }),
  professional: spec("professional", "Professional", "Denser, to fit more history on a page.", {
    tokens: { gap: 0.75 },
    section: { headingSize: 1.05 },
  }),
  executive: spec("executive", "Executive", "A large name above everything else.", {
    header: { align: "center" },
    tokens: { nameScale: 2.4 },
  }),
  creative: spec("creative", "Creative", "Left-aligned with coloured heading lines.", {
    section: { headingRule: "accent" },
  }),
  "two-column": spec("two-column", "Two-Column", "Skills and education beside your experience.", {
    side: SIDE,
  }),
  timeline: spec("timeline", "Timeline", "A line connects your roles in order.", {
    tokens: { timeline: true },
  }),
  compact: spec("compact", "Compact", "The tightest spacing, for long careers.", {
    tokens: { gap: 0.6 },
    section: { headingSize: 1 },
  }),
  academic: spec("academic", "Academic", "Formal and centred, for research roles.", {
    header: { align: "center" },
    section: { headingRule: "thin" },
  }),
  "photo-sidebar": spec("photo-sidebar", "Photo Sidebar", "Photo beside your name, two columns.", {
    header: { photo: { sizePt: 76, shape: "rounded", place: "beside" } },
    side: SIDE,
  }),
  "photo-header": spec("photo-header", "Photo Header", "Round photo above a centred name.", {
    header: { align: "center", photo: { sizePt: 82, shape: "circle", place: "above" } },
  }),
};

export const TEMPLATE_LIST = Object.values(TEMPLATE_SPECS);
