import type {
  Contact,
  Credential,
  DateFormat,
  Entry,
  Language,
  Paragraph,
  Point,
  Reference,
  ResolvedResume,
  ResolvedSection,
  SkillGroup,
} from "@/lib/model";
import type { SectionTokens, TemplateSpec } from "./specs";
import {
  entryStyle,
  headerStyle,
  pageMetrics,
  pointStyle,
  regionOf,
  sectionStyle,
  specOf,
  type EntryTokens,
  type HeaderTokens,
  type PageMetrics,
  type PointTokens,
} from "./styles";

/**
 * A resume as pieces that may not be split. The page planner places them and
 * the renderer draws them, both from this list, so they cannot disagree.
 */
interface PieceBase {
  id: string;
  /** Space above, in points. Dropped at the top of a page. */
  gap: number;
  /** Pieces of one group stay on one page when they fit on one. */
  group: string;
  keepWithNext?: boolean;
  startOnNewPage?: boolean;
}

export type Piece = PieceBase &
  (
    | { kind: "heading"; title: string }
    | { kind: "text"; item: Paragraph }
    | { kind: "entry"; entry: Entry; style: EntryTokens }
    | {
        kind: "point";
        entryId: string;
        point: Point;
        style: EntryTokens & PointTokens;
        /** Position among points of its level, for numbered lists. */
        number: number;
      }
    | { kind: "skills"; groups: SkillGroup[]; layout: SectionTokens["skillsLayout"] }
    | { kind: "credential"; item: Credential }
    | { kind: "list"; items: { id: string; text: string }[] }
    | { kind: "references"; items: Reference[] }
  );

export interface SectionLayout {
  id: string;
  region: "main" | "side";
  style: SectionTokens;
  pieces: Piece[];
}

export interface ResumeLayout {
  page: PageMetrics;
  spec: TemplateSpec;
  contact: Contact;
  header: HeaderTokens;
  dateFormat: DateFormat;
  language: Language;
  /** In print order within each region. */
  sections: SectionLayout[];
}

/** Space between a heading's text and its rule, and above a list. */
const LINE_GAP = 2;

function rows<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

function sectionPieces(
  section: ResolvedSection,
  style: SectionTokens,
  page: PageMetrics,
  design: ResolvedResume["design"],
): Piece[] {
  const entryGap = page.entryGap * style.spacing;
  const lineGap = LINE_GAP * style.spacing;

  switch (section.kind) {
    case "text":
      return section.items.map((item) => ({
        kind: "text",
        id: item.id,
        group: item.id,
        gap: lineGap,
        item,
      }));

    case "entries":
      return section.items.flatMap((entry): Piece[] => {
        const own = entryStyle(style, design.entries[entry.id]);
        // Without `keepTogether` the points are free, but a title never ends a
        // page on its own.
        const group = (id: string) => (own.keepTogether ? entry.id : id);
        const counts = [0, 0];
        return [
          {
            kind: "entry",
            id: entry.id,
            group: group(entry.id),
            gap: page.entryGap * own.spacing,
            keepWithNext: entry.points.length > 0,
            startOnNewPage: own.startOnNewPage,
            entry,
            style: own,
          },
          ...entry.points.map((point, index): Piece => {
            if (point.level === 0) counts[1] = 0;
            counts[point.level] += 1;
            const tokens = pointStyle(own, design.points[point.id]);
            return {
              kind: "point",
              id: point.id,
              group: group(point.id),
              gap:
                (index === 0 ? LINE_GAP : 0) + Math.max(0, own.spacing - 1) * page.fontSize * 0.4,
              keepWithNext: tokens.keepWithNext && index < entry.points.length - 1,
              entryId: entry.id,
              point,
              style: { ...own, ...tokens },
              number: counts[point.level],
            };
          }),
        ];
      });

    case "skills": {
      const layout = style.skillsLayout;
      const size = layout === "columns-3" ? 3 : layout === "columns-2" ? 2 : 1;
      const groups =
        layout === "inline" ? [section.items] : rows<SkillGroup>(section.items, size);
      return groups.map((row) => ({
        kind: "skills",
        id: row[0].id,
        group: row[0].id,
        gap: size > 1 ? entryGap : lineGap,
        groups: row,
        layout,
      }));
    }

    case "credentials":
      return section.items.map((item) => ({
        kind: "credential",
        id: item.id,
        group: item.id,
        gap: lineGap,
        item,
      }));

    case "list":
      return [
        { kind: "list", id: `${section.id}:list`, group: section.id, gap: 0, items: section.items },
      ];

    case "references": {
      const perRow = section.region === "side" && specOf(design).side ? 1 : 2;
      return rows(section.items, perRow).map((row) => ({
        kind: "references",
        id: row[0].id,
        group: row[0].id,
        gap: entryGap,
        items: row,
      }));
    }
  }
}

function layoutSection(section: ResolvedSection, resume: ResolvedResume, page: PageMetrics) {
  const { design } = resume;
  const region = regionOf(design, section.region);
  const style = sectionStyle(design, section.id, region);
  const pieces = sectionPieces(section, style, page, design);

  // The first line under a heading sits closer than the next ones do.
  const headingGap = page.headingGap * style.headingSize * style.spacing;
  const [first] = pieces;
  if (style.heading) {
    pieces[0] = { ...first, gap: headingGap };
    pieces.unshift({
      kind: "heading",
      id: `${section.id}:heading`,
      // A heading always travels with what it introduces.
      group: first.group,
      gap: page.sectionGap * style.spacing,
      keepWithNext: true,
      title: section.title,
    });
  } else {
    pieces[0] = { ...first, gap: page.sectionGap * style.spacing };
  }

  const start = pieces[0].startOnNewPage || first.startOnNewPage || style.startOnNewPage;
  if (style.heading) pieces[1] = { ...pieces[1], startOnNewPage: false };
  pieces[0] = { ...pieces[0], startOnNewPage: start };
  if (style.keepTogether) {
    for (let i = 0; i < pieces.length; i++) pieces[i] = { ...pieces[i], group: section.id } as Piece;
  }
  return { id: section.id, region, style, pieces } satisfies SectionLayout;
}

export function layoutResume(resume: ResolvedResume): ResumeLayout {
  const page = pageMetrics(resume.design);
  return {
    page,
    spec: specOf(resume.design),
    contact: resume.contact,
    header: headerStyle(resume.design),
    dateFormat: resume.design.dateFormat,
    language: resume.language,
    sections: resume.sections.map((section) => layoutSection(section, resume, page)),
  };
}

/**
 * `next`, but with every part that did not change taken from `previous`, so a
 * component given an unchanged part does not render again.
 */
export function reuseUnchanged<T>(previous: unknown, next: T): T {
  if (Object.is(previous, next)) return next;
  if (Array.isArray(previous) && Array.isArray(next)) {
    const merged = next.map((item, i) => reuseUnchanged(previous[i], item));
    const same = merged.length === previous.length && merged.every((v, i) => v === previous[i]);
    return (same ? previous : merged) as T;
  }
  if (isPlain(previous) && isPlain(next)) {
    const keys = Object.keys(next);
    const merged: Record<string, unknown> = {};
    let same = keys.length === Object.keys(previous).length;
    for (const key of keys) {
      merged[key] = reuseUnchanged(previous[key], next[key]);
      if (merged[key] !== previous[key] || !(key in previous)) same = false;
    }
    return (same ? previous : merged) as T;
  }
  return next;
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
