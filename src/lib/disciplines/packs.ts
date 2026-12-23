import type { DisciplineId, Resume } from "@/lib/model";
import { accountingPack } from "./accounting";
import { engineeringPack } from "./engineering";
import { generalPack } from "./general";
import { hrPack } from "./hr";
import { itPack } from "./it";
import { marketingPack } from "./marketing";
import type { DisciplinePack, FieldSpec, SectionRecipe, Track } from "./types";

export const DISCIPLINE_PACKS: Record<DisciplineId, DisciplinePack> = {
  general: generalPack,
  it: itPack,
  hr: hrPack,
  accounting: accountingPack,
  marketing: marketingPack,
  engineering: engineeringPack,
};

/** The order fields are offered in. */
export const FIELD_ORDER: DisciplineId[] = [
  "it",
  "hr",
  "accounting",
  "marketing",
  "engineering",
  "general",
];

export type FieldChoice = Pick<Resume, "discipline" | "track">;

export function trackOf({ discipline, track }: FieldChoice): Track | undefined {
  return track ? DISCIPLINE_PACKS[discipline].tracks?.find(({ id }) => id === track) : undefined;
}

const first = <T>(own: readonly T[] | undefined, shared: readonly T[]): T[] =>
  own ? [...own, ...shared.filter((item) => !own.includes(item))] : [...shared];

function withTrack(pack: DisciplinePack, track: Track): DisciplinePack {
  const dropped = new Set(track.rubric?.drop);
  return {
    ...pack,
    label: track.label,
    recipes: { ...pack.recipes, ...track.recipes },
    entryFields: { ...pack.entryFields, ...track.entryFields },
    verbs: { ...pack.verbs, strong: first(track.strongVerbs, pack.verbs.strong) },
    metricPrompts: first(track.metricPrompts, pack.metricPrompts),
    pointPatterns: first(track.pointPatterns, pack.pointPatterns),
    rubric: [...(track.rubric?.add ?? []), ...pack.rubric.filter(({ id }) => !dropped.has(id))],
    designs: track.designs ?? pack.designs,
    aiGuidance: [pack.aiGuidance, track.aiGuidance].filter(Boolean).join(" "),
  };
}

const merged = new Map<string, DisciplinePack>();

/** What a resume should follow: its field, narrowed to a speciality if it has one. */
export function packFor(choice: FieldChoice): DisciplinePack {
  const pack = DISCIPLINE_PACKS[choice.discipline];
  const track = trackOf(choice);
  if (!track) return pack;
  const key = `${pack.id}/${track.id}`;
  let result = merged.get(key);
  if (!result) merged.set(key, (result = withTrack(pack, track)));
  return result;
}

const everyPart = () =>
  Object.values(DISCIPLINE_PACKS).flatMap((pack) => [pack, ...(pack.tracks ?? [])]);

/** Every section any field or speciality recommends. */
export const allRecipeSections = (): SectionRecipe[] =>
  everyPart().flatMap(({ recipes }) => Object.values(recipes ?? {}).flat());

/** Every fact any field or speciality asks for. */
export const allFieldSpecs = (): FieldSpec[] =>
  everyPart().flatMap(({ entryFields }) => Object.values(entryFields ?? {}).flat());
