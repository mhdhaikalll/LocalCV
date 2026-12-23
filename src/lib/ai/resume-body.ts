import { toPlain, type Entry, type ResolvedResume, type ResolvedSection, type Section, type SectionRole } from "@/lib/model";
import type { SuggestionTarget } from "@/lib/suggestions";
import type { Redactor } from "./redact";
import type { EntryBody, SectionBody } from "./tasks";

/** A line or an entry the provider was told about. */
export interface Place {
  target: SuggestionTarget;
  /** As shown in the resume. Empty for an entry. */
  text: string;
  entry?: Entry;
}

/**
 * Short names for lines and entries. They are easier for a model to repeat
 * correctly than our ids, and mean nothing outside this one request.
 */
export class Places {
  private readonly byAlias = new Map<string, Place>();
  private lines = 0;
  private entries = 0;

  line(place: Place): string {
    return this.add(`p${++this.lines}`, place);
  }
  entry(place: Place): string {
    return this.add(`e${++this.entries}`, place);
  }
  /** Undefined for anything that was not in the request. */
  find(alias: string): Place | undefined {
    return this.byAlias.get(alias.trim().replace(/^\[|\]$/g, ""));
  }
  private add(alias: string, place: Place): string {
    this.byAlias.set(alias, place);
    return alias;
  }
}

/** Never sent: other people's details, and nothing an employer needs to weigh. */
const LEFT_OUT = new Set<SectionRole>(["references", "interests"]);
/** Sections of birth dates, IC numbers, religion and the like. */
const PERSONAL = /\b(?:personal (?:details?|information|particulars?|data)|particulars|contacts?|biodata|maklumat (?:peribadi|diri)|butiran (?:peribadi|diri))\b/i;

/** Sections no request may draw on, whatever the user asks for. */
export const isPrivateSection = ({ role, title }: Pick<Section, "role" | "title">) =>
  LEFT_OUT.has(role) || PERSONAL.test(title);

/** What fits in the request's limits. Real text is far shorter. */
const cut = (text: string, length: number) => text.trim().slice(0, length);

export function entryBody(entry: Entry, sectionId: string, places: Places, { hide }: Redactor): EntryBody {
  const target = { sectionId, itemId: entry.id };
  const end = entry.current ? "Present" : entry.end?.text;
  return {
    id: places.entry({ target, text: "", entry }),
    title: cut(hide(toPlain(entry.title)), 300),
    organisation: cut(hide(entry.organisation), 300),
    dates: cut(hide([entry.start?.text, end].filter((date) => date?.trim()).join(" to ")), 80),
    facts: entry.fields
      .filter((field) => field.value.trim())
      .slice(0, 12)
      .map((field) => cut(hide(`${field.label}: ${field.value}`), 300)),
    summary: cut(hide(toPlain(entry.summary)), 1_500),
    points: entry.points.slice(0, 40).map((point) => {
      const text = toPlain(point.text);
      return {
        id: places.line({ target: { ...target, childId: point.id }, text, entry }),
        text: cut(hide(text), 1_500),
      };
    }),
  };
}

function sectionBody(section: ResolvedSection, places: Places, redactor: Redactor): SectionBody {
  const { hide } = redactor;
  const base = { heading: cut(hide(section.title), 300), role: section.role };
  const items = (list: string[]) =>
    list.filter((text) => text.trim()).slice(0, 150).map((text) => cut(hide(text), 300));
  switch (section.kind) {
    case "entries":
      return {
        ...base,
        entries: section.items.slice(0, 40).map((entry) => entryBody(entry, section.id, places, redactor)),
      };
    case "text":
      return {
        ...base,
        paragraphs: section.items.slice(0, 20).map((item) => {
          const text = toPlain(item.text);
          return {
            id: places.line({ target: { sectionId: section.id, itemId: item.id }, text }),
            text: cut(hide(text), 1_500),
          };
        }),
      };
    case "skills":
      return { ...base, items: items(section.items.flatMap((group) => group.skills.map((skill) => skill.text))) };
    case "list":
      return { ...base, items: items(section.items.map((item) => item.text)) };
    case "credentials":
      return {
        ...base,
        items: items(
          section.items.map((item) =>
            [item.name, item.issuer, item.note, item.date?.text].filter((part) => part?.trim()).join(", "),
          ),
        ),
      };
    case "references":
      return base;
  }
}

/** The resume as printed, without anything that says whose it is. */
export function resumeBody(resolved: ResolvedResume, places: Places, redactor: Redactor) {
  return {
    sections: resolved.sections
      .filter((section) => !isPrivateSection(section))
      .slice(0, 30)
      .map((section) => sectionBody(section, places, redactor)),
  };
}
