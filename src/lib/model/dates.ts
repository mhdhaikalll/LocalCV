import { z } from "zod";
import { PRESENT, type Language } from "./language";

/**
 * A date as the user wrote it, plus what could be understood from it. `text` is
 * always kept, so an unusual date ("Expected mid-2027") is never lost; it just
 * has no `year` and is flagged for review.
 */
export const DateValueSchema = z.object({
  text: z.string(),
  year: z.number().int().min(1900).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
});
export type DateValue = z.infer<typeof DateValueSchema>;

export const DATE_FORMATS = ["as-typed", "month-year", "numeric", "year"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

const MONTH_LABELS: Record<Language, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ms: ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"],
};

/** English and Malay month names, full and abbreviated. */
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, januari: 1,
  feb: 2, february: 2, februari: 2,
  mar: 3, march: 3, mac: 3,
  apr: 4, april: 4,
  may: 5, mei: 5,
  jun: 6, june: 6,
  jul: 7, july: 7, julai: 7,
  aug: 8, august: 8, ogos: 8, ogo: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, okt: 10, oktober: 10,
  nov: 11, november: 11,
  dec: 12, december: 12, dis: 12, disember: 12,
};

/** For finding dates inside longer text, longest first so "march" wins over "mar". */
export const MONTH_NAMES = Object.keys(MONTHS).sort((a, b) => b.length - a.length);

const YEAR = "((?:19|20)\\d{2})";
const YEAR_ONLY = new RegExp(`^${YEAR}$`);
const YEAR_MONTH = new RegExp(`^${YEAR}[-/.](\\d{1,2})$`);
const MONTH_YEAR = new RegExp(`^(\\d{1,2})[-/.]${YEAR}$`);
const NAME_YEAR = new RegExp(`^([a-z]+)\\.?,?\\s+${YEAR}$`, "i");

export function parseDate(input: string): DateValue {
  const text = input.trim();

  const year = text.match(YEAR_ONLY);
  if (year) return { text: input, year: Number(year[1]) };

  const yearMonth = text.match(YEAR_MONTH);
  if (yearMonth) return withMonth(input, Number(yearMonth[1]), Number(yearMonth[2]));

  const monthYear = text.match(MONTH_YEAR);
  if (monthYear) return withMonth(input, Number(monthYear[2]), Number(monthYear[1]));

  const named = text.match(NAME_YEAR);
  if (named) return withMonth(input, Number(named[2]), MONTHS[named[1].toLowerCase()]);

  return { text: input };
}

function withMonth(text: string, year: number, month: number | undefined): DateValue {
  if (month === undefined || month < 1 || month > 12) return { text };
  return { text, year, month };
}

/** "Present" typed into an end date, in English or Malay. */
export function isPresentWord(text: string): boolean {
  return /^(present|current|now|ongoing|today|sekarang|kini)$/i.test(text.trim());
}

/** Split "2023 – 2024" into two dates, only when both halves are understood. */
export function parseDateRange(
  text: string,
): { start: DateValue; end?: DateValue; current: boolean } | null {
  const parts = text.split(/\s+(?:-|–|—|to|hingga)\s+|\s*[–—]\s*/i);
  if (parts.length !== 2) return null;
  const start = parseDate(parts[0].trim());
  if (start.year === undefined) return null;
  if (isPresentWord(parts[1])) return { start, current: true };
  const end = parseDate(parts[1].trim());
  return end.year === undefined ? null : { start, end, current: false };
}

export function dateNeedsReview(date: DateValue | undefined): boolean {
  return Boolean(date && date.text.trim() !== "" && date.year === undefined);
}

/** Falls back to the user's own text whenever the format cannot be met. */
export function formatDate(date: DateValue, format: DateFormat, language: Language = "en"): string {
  if (format === "as-typed" || date.year === undefined) return date.text.trim();
  if (format === "year" || date.month === undefined) return String(date.year);
  return format === "numeric"
    ? `${String(date.month).padStart(2, "0")}/${date.year}`
    : `${MONTH_LABELS[language][date.month - 1]} ${date.year}`;
}

/** "Mar 2021 – Present", with whatever is missing left out. */
export function formatDateRange(
  { start, end, current }: { start?: DateValue; end?: DateValue; current?: boolean },
  format: DateFormat,
  language: Language = "en",
): string {
  return [
    start && formatDate(start, format, language),
    current ? PRESENT[language] : end && formatDate(end, format, language),
  ]
    .filter(Boolean)
    .join(" – ");
}
