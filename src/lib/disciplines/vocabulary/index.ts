import { buildVocabulary, type Vocabulary } from "@/lib/matching/vocabulary";
import type { DisciplineId } from "@/lib/model";
import { accountingVocabulary } from "./accounting";
import { hrVocabulary } from "./hr";
import { itVocabulary } from "./it";
import { sharedVocabulary } from "./shared";

const FIELDS = { it: itVocabulary, hr: hrVocabulary, accounting: accountingVocabulary };

const built = new Map<DisciplineId, Vocabulary>();

/** Built on first use and kept, because it takes a few milliseconds. */
export function vocabularyFor(discipline: DisciplineId): Vocabulary {
  let vocabulary = built.get(discipline);
  if (!vocabulary) {
    vocabulary = buildVocabulary(
      discipline === "general"
        ? // Knows every field, since it cannot tell which one applies.
          [sharedVocabulary, ...Object.values(FIELDS)]
        : [FIELDS[discipline], sharedVocabulary],
    );
    built.set(discipline, vocabulary);
  }
  return vocabulary;
}
