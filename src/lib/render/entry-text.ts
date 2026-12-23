import {
  formatDate,
  formatDateRange,
  isBlank,
  textKey,
  type Credential,
  type DateFormat,
  type Entry,
  type Language,
  type RichText,
} from "@/lib/model";
import type { EntryTokens } from "./styles";

/** What an entry prints above its points. The page and the Word file both draw this. */
export interface EntryText {
  heading: EntryLine | null;
  subheading: EntryLine | null;
  /** Beside the heading, unless they are printed below. */
  dates: string;
  /** Dates when printed below, and the place. */
  below: string;
  /** One line, or one line for each fact. */
  facts: string[];
}

export interface EntryLine {
  text: RichText;
  /** For a title, whose wording can differ between resumes. */
  key?: string;
}

export function entryText(
  entry: Entry,
  style: EntryTokens,
  dateFormat: DateFormat,
  language: Language,
): EntryText {
  const title: EntryLine | null = isBlank(entry.title)
    ? null
    : { text: entry.title, key: textKey(entry.id, "title") };
  const name = entry.organisation.trim();
  const organisation: EntryLine | null = name ? { text: [{ text: name }] } : null;
  const [first, second] = style.order === "role" ? [title, organisation] : [organisation, title];

  const dates = formatDateRange(entry, dateFormat, language);
  const location = style.location ? entry.location.trim() : "";
  const facts = entry.fields.flatMap(({ key, label, value }) => {
    if (!value.trim()) return [];
    // "Field of study" reads as part of the degree, not as a labelled fact.
    const plain = key === "field" || !label.trim();
    return [plain ? value.trim() : `${label.trim()}: ${value.trim()}`];
  });
  return {
    heading: first ?? second,
    subheading: first ? second : null,
    dates: style.dates === "below" ? "" : dates,
    below: [style.dates === "below" ? dates : "", location].filter(Boolean).join(" · "),
    facts: style.fields === "inline" && facts.length ? [facts.join(" · ")] : facts,
  };
}

/** A credential's line in two parts: its name stands out, the rest follows it. */
export function credentialText(
  { name, issuer, date }: Credential,
  dateFormat: DateFormat,
  language: Language,
): { name: string; rest: string } {
  const own = name.trim();
  const from = issuer.trim();
  const when = date ? formatDate(date, dateFormat, language) : "";
  return {
    name: own,
    rest: `${from ? `${own ? " — " : ""}${from}` : ""}${when ? ` (${when})` : ""}`,
  };
}

export function joinTexts(items: readonly { text: string }[]): string {
  return items.map((item) => item.text.trim()).join(", ");
}

export function linkText({ url, label }: { url: string; label: string }): string {
  return label.trim() || url.trim();
}
