import { normalizeRichText, type RichText } from "@/lib/model";
import type { Vocabulary } from "@/lib/matching";

export const wordCount = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,/&%-]*/gu)?.length ?? 0;

/** Replace the first `length` characters, keeping the formatting of the rest. */
export function replaceStart(text: RichText, length: number, replacement: string): RichText {
  let left = length;
  const rest = text.flatMap((run) => {
    const cut = Math.min(left, run.text.length);
    left -= cut;
    return cut < run.text.length ? [{ ...run, text: run.text.slice(cut) }] : [];
  });
  return normalizeRichText([{ ...text[0], text: replacement }, ...rest]);
}

/** Replace a stretch further in, which keeps the formatting it had. */
export function replaceAt(text: RichText, start: number, length: number, replacement: string): RichText {
  let position = 0;
  let placed = false;
  return normalizeRichText(
    text.flatMap((run) => {
      const from = Math.max(0, start - position);
      const to = Math.min(run.text.length, start + length - position);
      position += run.text.length;
      if (from >= to) return [run];
      const middle = placed ? "" : replacement;
      placed = true;
      return [{ ...run, text: run.text.slice(0, from) + middle + run.text.slice(to) }];
    }),
  );
}

const NUMBER_WORD =
  /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|dozens?|hundreds?|thousands?|millions?|billions?|half|halved|doubled|tripled)\b/i;

/**
 * Whether a point gives a figure. Years and numbers inside names, such as
 * Microsoft 365 or ISO 9001, say nothing about results.
 */
export function hasFigure(text: string, vocabulary: Vocabulary): boolean {
  let rest = text;
  for (const { start, end } of vocabulary.find(text).reverse()) {
    rest = `${rest.slice(0, start)} ${rest.slice(end)}`;
  }
  rest = rest
    .replace(/\b(?:19|20)\d{2}\b(?!\s*(?:%|\p{L}*(?:users?|staff|people|employees|invoices)))/gu, " ")
    .replace(/\b(?:ISO|IFRS|MFRS|IAS|Section|Act|Form|Phase|Level|Tier|Version|v)\s*\d[\d.:]*/gi, " ")
    // Names such as "B2B", "S3" and "H1".
    .replace(/\b\p{L}+\d+\p{L}*\b/gu, (word) => (/^RM|^USD|^SGD/i.test(word) ? word : " "));
  return /\d/.test(rest) || NUMBER_WORD.test(rest);
}

/** "I" as a person, not as in "Phase I". */
const FIRST_PERSON =
  /(?<!\b(?:[Pp]hase|[Ll]evel|[Pp]art|[Tt]ype|[Cc]lass|[Tt]ier|[Gg]rade|[Ss]tage) )(?:\bI\b(?=\s+[a-z]|['’](?:m|ve|d|ll)\b)|\b(?:[Mm]y|[Mm]yself|[Ww]e|[Oo]ur)\b)/;

export function isFirstPerson(text: string): boolean {
  return FIRST_PERSON.test(text);
}

const COMMON = new Set("a an and at by for from in into of on or the to with".split(" "));

export function contentWords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((word) => !COMMON.has(word)));
}

/** Nearly the same words, whatever their order. */
export function isSameClaim(a: Set<string>, b: Set<string>): boolean {
  if (Math.min(a.size, b.size) < 4) return false;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  return shared / (a.size + b.size - shared) >= 0.8;
}
