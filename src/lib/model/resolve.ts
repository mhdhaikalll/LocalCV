import { labelIn, type Language } from "./language";
import { isBlank, type RichText } from "./rich-text";
import type {
  Contact,
  Design,
  DisciplineId,
  Entry,
  Profile,
  Resume,
  Section,
  Stage,
  Target,
} from "./schema";

export type ResolvedSection = Section & { region: "main" | "side" };

/**
 * A resume exactly as it will be read: selected, ordered and worded. The
 * renderer, checks, suggestions, cover letter and exports take this and nothing
 * else, so what is shown, scored and sent can never differ.
 */
export interface ResolvedResume {
  resumeId: string;
  name: string;
  discipline: DisciplineId;
  track?: string;
  stage: Stage;
  language: Language;
  target?: Target;
  contact: Contact;
  design: Design;
  sections: ResolvedSection[];
}

export type TextPart = "title" | "summary";

/** Key for wording overrides: a point or paragraph id, or one part of an entry. */
export function textKey(id: string, part?: TextPart): string {
  return part ? `${id}:${part}` : id;
}

/** The id a `textKey` belongs to. */
export function textKeyOwner(key: string): string {
  return key.replace(/:(title|summary)$/, "");
}

/**
 * Apply a saved order. An item the order does not mention (added later from
 * another resume) goes right after the item it follows in the profile, rather
 * than jumping to the end.
 */
export function applyOrder<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[] | undefined,
): T[] {
  if (!order?.length) return [...items];

  const byId = new Map(items.map((item) => [item.id, item]));
  const result: T[] = [];
  for (const id of new Set(order)) {
    const item = byId.get(id);
    if (item) result.push(item);
  }

  const listed = new Set(result.map((item) => item.id));
  items.forEach((item, index) => {
    if (listed.has(item.id)) return;
    const previous = index > 0 ? items[index - 1].id : undefined;
    result.splice(result.findIndex((other) => other.id === previous) + 1, 0, item);
  });
  return result;
}

const hasText = (...values: string[]) => values.some((value) => value.trim() !== "");

function entryHasContent(entry: Entry): boolean {
  return (
    !isBlank(entry.title) ||
    !isBlank(entry.summary) ||
    hasText(entry.organisation, entry.location, entry.start?.text ?? "", entry.end?.text ?? "") ||
    hasText(entry.link?.url ?? "", ...entry.fields.map((field) => field.value)) ||
    entry.points.length > 0
  );
}

export function resolveResume(profile: Profile, resume: Resume): ResolvedResume {
  const hidden = new Set(resume.selection.hidden);
  const sectionsById = new Map(profile.sections.map((section) => [section.id, section]));

  const pick = <T extends { id: string }>(parentId: string, items: readonly T[]): T[] =>
    applyOrder(items, resume.selection.order[parentId]).filter((item) => !hidden.has(item.id));
  const wording = (key: string, original: RichText) => resume.overrides[key] ?? original;

  /** Selected, ordered and reworded, with blanks left out. */
  const resolveSection = (section: Section): Section => {
    switch (section.kind) {
      case "text":
        return {
          ...section,
          items: pick(section.id, section.items)
            .map((item) => ({ ...item, text: wording(textKey(item.id), item.text) }))
            .filter((item) => !isBlank(item.text)),
        };
      case "entries":
        return {
          ...section,
          items: pick(section.id, section.items)
            .map((entry) => ({
              ...entry,
              title: wording(textKey(entry.id, "title"), entry.title),
              summary: wording(textKey(entry.id, "summary"), entry.summary),
              fields:
                resume.language === "en"
                  ? entry.fields
                  : entry.fields.map((field) => ({
                      ...field,
                      label: labelIn(resume.language, field.label),
                    })),
              points: pick(entry.id, entry.points)
                .map((point) => ({
                  ...point,
                  text: wording(textKey(point.id), point.text),
                  level: resume.design.points[point.id]?.level ?? point.level,
                }))
                .filter((point) => !isBlank(point.text)),
            }))
            .filter(entryHasContent),
        };
      case "skills":
        return {
          ...section,
          items: pick(section.id, section.items)
            .map((group) => ({
              ...group,
              skills: pick(group.id, group.skills).filter((skill) => hasText(skill.text)),
            }))
            .filter((group) => group.skills.length > 0),
        };
      case "credentials":
        return {
          ...section,
          items: pick(section.id, section.items).filter((item) =>
            hasText(item.name, item.issuer, item.note),
          ),
        };
      case "list":
        return {
          ...section,
          items: pick(section.id, section.items).filter((item) => hasText(item.text)),
        };
      case "references":
        return {
          ...section,
          items: pick(section.id, section.items).filter((item) =>
            hasText(item.name, item.company, item.email, item.phone),
          ),
        };
    }
  };

  const sections: ResolvedSection[] = [];
  for (const placement of resume.layout) {
    const section = sectionsById.get(placement.sectionId);
    if (!section || !placement.visible) continue;
    const resolved = resolveSection(section);
    if (resolved.items.length === 0) continue;
    sections.push({
      ...resolved,
      title: placement.title ?? section.title,
      region: placement.region,
    });
  }

  return {
    resumeId: resume.id,
    name: resume.name,
    discipline: resume.discipline,
    ...(resume.track ? { track: resume.track } : {}),
    stage: resume.stage,
    language: resume.language,
    target: resume.target,
    contact: profile.contact,
    design: resume.design,
    sections,
  };
}
