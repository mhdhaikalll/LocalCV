import { buildVocabulary, type Vocabulary } from "@/lib/matching/vocabulary";
import type { DisciplineId } from "@/lib/model";
import { accountingVocabulary } from "./accounting";
import { engineeringVocabulary } from "./engineering";
import { hrVocabulary } from "./hr";
import { itVocabulary } from "./it";
import { marketingVocabulary } from "./marketing";
import { sharedVocabulary } from "./shared";

const FIELDS = {
  it: itVocabulary,
  hr: hrVocabulary,
  accounting: accountingVocabulary,
  marketing: marketingVocabulary,
  engineering: engineeringVocabulary,
};

const built = new Map<DisciplineId, Vocabulary>();

/** Kept for the last list of added terms only; there is one open resume. */
let extended: { key: string; vocabulary: Vocabulary } | undefined;

/**
 * Built on first use and kept, because it takes a few milliseconds. `added` are
 * terms the user named that no list knows.
 */
export function vocabularyFor(
  discipline: DisciplineId,
  added: readonly string[] = [],
): Vocabulary {
  const sources =
    discipline === "general"
      ? // Knows every field, since it cannot tell which one applies.
        [sharedVocabulary, ...Object.values(FIELDS)]
      : [FIELDS[discipline], sharedVocabulary];
  if (added.length) {
    const key = JSON.stringify([discipline, added]);
    if (extended?.key !== key) {
      const terms = Object.fromEntries(added.map((label) => [label, []]));
      extended = {
        key,
        vocabulary: buildVocabulary([
          ...sources,
          { groups: [{ title: "", terms }], credentials: {} },
        ]),
      };
    }
    return extended.vocabulary;
  }
  let vocabulary = built.get(discipline);
  if (!vocabulary) {
    vocabulary = buildVocabulary(sources);
    built.set(discipline, vocabulary);
  }
  return vocabulary;
}
