import { toPlain, type ResolvedResume } from "@/lib/model";
import type { SuggestionTarget } from "@/lib/suggestions";

export interface LetterSource extends SuggestionTarget {
  itemId: string;
  label: string;
}

const key = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?]$/, "");

/** Shorter text could be there by coincidence. */
const MIN_LENGTH = 15;

/**
 * Where a paragraph's facts come from: the points it quotes. Worked out from the
 * text, so it stays right after editing and needs nothing stored.
 */
export function findSources(paragraph: string, resume: ResolvedResume): LetterSource[] {
  const text = key(paragraph);
  return resume.sections.flatMap((section) => {
    if (section.kind !== "entries") return [];
    return section.items.flatMap((entry) =>
      entry.points.flatMap((point, i) => {
        const quoted = key(toPlain(point.text));
        if (quoted.length < MIN_LENGTH || !text.includes(quoted)) return [];
        const name = entry.organisation.trim() || toPlain(entry.title).trim() || section.title;
        return [
          {
            sectionId: section.id,
            itemId: entry.id,
            childId: point.id,
            label: `${name}, point ${i + 1}`,
          },
        ];
      }),
    );
  });
}
