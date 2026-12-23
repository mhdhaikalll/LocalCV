import {
  addSection,
  DEFAULT_SECTIONS,
  getResume,
  headingIn,
  type DisciplineId,
  type Language,
  type Profile,
  type Resume,
  type SectionPlacement,
  type SectionRole,
  type Stage,
  type Workspace,
} from "@/lib/model";
import { allRecipeSections, packFor } from "./packs";
import type { SectionRecipe } from "./types";

export interface OutlineRow {
  /** Absent for a section that accepting would add. */
  sectionId?: string;
  role: SectionRole;
  title: string;
  visible: boolean;
}

/** What a resume is made for. */
export interface PackChoice {
  discipline: DisciplineId;
  track?: string;
  stage: Stage;
}

/** What applying a pack would do, to show before the user accepts. */
export interface PackProposal extends PackChoice {
  before: OutlineRow[];
  after: OutlineRow[];
  added: string[];
  renamed: { from: string; to: string }[];
  /** False when the resume already follows the pack. */
  changesOutline: boolean;
}

/** Headings v1 and older packs gave sections, besides those in today's packs. */
const OTHER_DEFAULT_TITLES: [SectionRole, string][] = [
  ["activities", "Extracurricular Activities"],
  ["certifications", "Certifications"],
  ["languages", "Languages"],
];

let defaultTitles: Set<string> | undefined;

/** Whether a heading came from us, in any language. One the user wrote is never replaced. */
function isDefaultTitle(role: SectionRole, title: string): boolean {
  const key = (r: SectionRole, t: string) => `${r}:${t.trim().toLowerCase()}`;
  defaultTitles ??= new Set([
    ...DEFAULT_SECTIONS.map((section) => key(section.role, section.title)),
    ...OTHER_DEFAULT_TITLES.map(([r, t]) => key(r, t)),
    ...allRecipeSections().map((section) => key(section.role, section.title)),
  ]);
  return title.trim() === "" || defaultTitles.has(key(role, headingIn("en", title)));
}

type Slot =
  | { placement: SectionPlacement; role: SectionRole; title: string }
  | { placement: null; role: SectionRole; title: string; recipe: SectionRecipe };

/**
 * The new outline. Every existing section appears exactly once: those in the
 * recipe in its order, then the rest as they were, with references last.
 */
function arrange(profile: Profile, resume: Resume, recipe: SectionRecipe[]): Slot[] {
  const sections = new Map(profile.sections.map((section) => [section.id, section]));
  const left = resume.layout.filter((placement) => sections.has(placement.sectionId));
  const slots: Slot[] = [];

  const keep = (placement: SectionPlacement): Slot => {
    const section = sections.get(placement.sectionId)!;
    return { placement, role: section.role, title: placement.title ?? section.title };
  };
  const take = (role: SectionRole) => {
    const taken = left.filter((p) => sections.get(p.sectionId)!.role === role);
    for (const placement of taken) left.splice(left.indexOf(placement), 1);
    return taken;
  };

  for (const step of recipe) {
    const existing = take(step.role);
    for (const placement of existing) {
      const section = sections.get(placement.sectionId)!;
      const { title } = keep(placement);
      slots.push({
        role: step.role,
        title: isDefaultTitle(step.role, title) ? headingIn(resume.language, step.title) : title,
        placement: {
          ...placement,
          region: step.region,
          // Showing an empty section prints nothing, but lets the user fill it.
          // One hidden with content in it was hidden on purpose.
          visible: placement.visible || (!step.optional && section.items.length === 0),
        },
      });
    }
    if (existing.length === 0 && !step.optional) {
      const title = headingIn(resume.language, step.title);
      slots.push({ placement: null, role: step.role, title, recipe: step });
    }
    // Systems are part of skills in recipes that do not list them separately.
    if (step.role === "skills" && !recipe.some((other) => other.role === "systems")) {
      slots.push(...take("systems").map(keep));
    }
  }

  const references = take("references");
  return [...slots, ...left.map(keep), ...references.map(keep)];
}

const row = ({ placement, role, title }: Slot): OutlineRow => ({
  ...(placement ? { sectionId: placement.sectionId } : {}),
  role,
  title,
  visible: placement?.visible ?? true,
});

export function proposePack(
  profile: Profile,
  resume: Resume,
  choice: PackChoice,
): PackProposal {
  const sections = new Map(profile.sections.map((section) => [section.id, section]));
  const before = resume.layout.flatMap((placement): OutlineRow[] => {
    const section = sections.get(placement.sectionId);
    if (!section) return [];
    const { sectionId, visible, title = section.title } = placement;
    return [{ sectionId, role: section.role, title, visible }];
  });

  const after = arrange(profile, resume, packFor(choice).recipes[choice.stage]).map(row);
  const oldTitles = new Map(before.map((item) => [item.sectionId, item.title]));
  return {
    discipline: choice.discipline,
    ...(choice.track ? { track: choice.track } : {}),
    stage: choice.stage,
    before,
    after,
    added: after.filter((item) => !item.sectionId).map((item) => item.title),
    renamed: after.flatMap((item) => {
      const from = item.sectionId ? oldTitles.get(item.sectionId) : undefined;
      return from !== undefined && from !== item.title ? [{ from, to: item.title }] : [];
    }),
    changesOutline: JSON.stringify(before) !== JSON.stringify(after),
  };
}

/**
 * Reorder, rename and add sections to follow a pack. Content is never removed,
 * hidden or changed. Runs inside one `store.apply`, so it is one undo step.
 *
 * Headings are set on this resume alone, even on the base: choosing a field for
 * one resume must not rename sections in another.
 */
export function applyPack(
  ws: Workspace,
  resumeId: string,
  choice: PackChoice,
): void {
  const resume = getResume(ws, resumeId);
  if (!resume) return;

  // Worked out again rather than taken from the proposal, which may be stale.
  const slots = arrange(ws.profile, resume, packFor(choice).recipes[choice.stage]);
  resume.layout = slots.map(({ placement, title, ...slot }) => {
    if (placement) {
      const next: SectionPlacement = { ...placement };
      const own = ws.profile.sections.find((section) => section.id === placement.sectionId)!;
      if (title === own.title) delete next.title;
      else next.title = title;
      return next;
    }
    const { recipe } = slot as { recipe: SectionRecipe };
    const sectionId = addSection(ws, resumeId, {
      role: recipe.role,
      kind: recipe.kind,
      title: recipe.title,
    })!;
    return {
      sectionId,
      region: recipe.region,
      visible: true,
      ...(title === recipe.title ? {} : { title }),
    };
  });
  resume.discipline = choice.discipline;
  resume.stage = choice.stage;
  if (choice.track) resume.track = choice.track;
  else delete resume.track;
}

/**
 * Change the language of the headings we gave, on this resume alone. Headings
 * and text the user wrote stay as they are.
 */
export function setLanguage(ws: Workspace, resumeId: string, language: Language): void {
  const resume = getResume(ws, resumeId);
  if (!resume) return;
  resume.language = language;
  for (const placement of resume.layout) {
    const section = ws.profile.sections.find(({ id }) => id === placement.sectionId);
    const title = placement.title ?? section?.title ?? "";
    if (!section || !title.trim() || !isDefaultTitle(section.role, title)) continue;
    const next = headingIn(language, title);
    if (next === section.title) delete placement.title;
    else placement.title = next;
  }
}
