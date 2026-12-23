import {
  CONTACT_KEYS,
  type BulletStyle,
  type Design,
  type EntryStyle,
  type HeaderStyle,
  type PointStyle,
  type SectionStyle,
} from "@/lib/model";
import { FONT_STACKS } from "./fonts";
import { TEMPLATE_SPECS, type SectionTokens, type TemplateSpec } from "./specs";

/**
 * The style cascade: template → whole resume → section → entry → point.
 * Everything the renderer and the design controls show comes from here, so a
 * control's "inherited" value is always the one that would really apply.
 */

export const PX_PER_PT = 96 / 72;
const SPACING = { compact: 0.7, normal: 1, spacious: 1.35 } as const;
const PAGE_SIZES = {
  A4: { width: "210mm", height: "297mm" },
  Letter: { width: "8.5in", height: "11in" },
} as const;
const INK = "#111827";

type Region = "main" | "side";

export function specOf(design: Design): TemplateSpec {
  return TEMPLATE_SPECS[design.templateId];
}

/** Where a section prints: single-column templates have only one place. */
export function regionOf(design: Design, region: Region): Region {
  return specOf(design).side ? region : "main";
}

/** Later layers win; an absent property never hides an inherited one. */
function layer<T extends object>(base: T, ...layers: (Partial<T> | undefined)[]): T {
  const result = { ...base };
  for (const next of layers) {
    for (const key of Object.keys(next ?? {}) as (keyof T)[]) {
      if (next![key] !== undefined) result[key] = next![key] as T[keyof T];
    }
  }
  return result;
}

/** What a section shows with nothing set on it. */
export function inheritedSectionStyle(design: Design, region: Region = "main"): SectionTokens {
  const { section, side } = specOf(design);
  const inSide = side && region === "side";
  return layer(section, inSide ? { align: side.align } : undefined, design.allSections);
}

export function sectionStyle(design: Design, sectionId: string, region: Region): SectionTokens {
  return layer(inheritedSectionStyle(design, region), design.sections[sectionId]);
}

export type EntryTokens = Required<EntryStyle>;

/** Page breaks belong to the layer that sets them and are never inherited. */
export function entryStyle(section: SectionTokens, own: EntryStyle | undefined): EntryTokens {
  return layer<EntryTokens>(
    {
      bullet: section.bullet,
      textSize: section.textSize,
      spacing: section.spacing,
      align: section.align,
      order: section.order,
      dates: section.dates,
      location: section.location,
      fields: section.fields,
      startOnNewPage: false,
      keepTogether: true,
    },
    own,
  );
}

export interface PointTokens {
  bullet: BulletStyle;
  strong: boolean;
  keepWithNext: boolean;
}

export function pointStyle(entry: EntryTokens, own: PointStyle | undefined): PointTokens {
  return {
    bullet: own?.bullet ?? entry.bullet,
    strong: own?.strong ?? false,
    keepWithNext: own?.keepWithNext ?? false,
  };
}

export type HeaderTokens = Required<HeaderStyle>;

export function headerTemplateStyle(design: Design): HeaderTokens {
  const { header } = specOf(design);
  return {
    align: header.align,
    contact: [...CONTACT_KEYS],
    separator: "bar",
    icons: false,
    headline: true,
    photo: header.photo !== undefined,
  };
}

export function headerStyle(design: Design): HeaderTokens {
  return layer(headerTemplateStyle(design), design.header);
}

/** Sizes and gaps in points, already multiplied by the resume's settings. */
export interface PageMetrics {
  widthPx: number;
  heightPx: number;
  marginXPx: number;
  marginYPx: number;
  width: string;
  height: string;
  bodyFont: string;
  headingFont: string;
  fontSize: number;
  lineHeight: number;
  nameSize: number;
  headingColor: string;
  accentColor: string;
  headingTracking: string | undefined;
  sectionGap: number;
  entryGap: number;
  headerGap: number;
  headingGap: number;
}

const INCH = { mm: 25.4, in: 1 } as const;

function toPx(length: string): number {
  const unit = length.endsWith("mm") ? "mm" : "in";
  return (Number.parseFloat(length) / INCH[unit]) * 96;
}

export function pageMetrics(design: Design): PageMetrics {
  const { tokens } = specOf(design);
  const page = PAGE_SIZES[design.pageSize];
  const gap = tokens.gap * SPACING[design.spacing] * design.fontSize;
  const font = (name: string) => FONT_STACKS[name] ?? FONT_STACKS.Inter;
  return {
    widthPx: toPx(page.width),
    heightPx: toPx(page.height),
    marginXPx: design.margins * PX_PER_PT,
    marginYPx: (design.marginY ?? design.margins) * PX_PER_PT,
    width: page.width,
    height: page.height,
    bodyFont: font(design.fontFamily),
    headingFont: font(design.headingFont ?? design.fontFamily),
    fontSize: design.fontSize,
    lineHeight: design.lineHeight,
    nameSize: design.fontSize * tokens.nameScale,
    headingColor: tokens.inkHeadings ? INK : design.primaryColor,
    accentColor: design.accentColor,
    headingTracking: tokens.headingTracking,
    sectionGap: gap * 0.8,
    entryGap: gap * 0.55,
    headerGap: gap * 0.7,
    headingGap: gap * 0.35,
  };
}

export type { SectionStyle };
