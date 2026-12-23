import { toPlain, type Entry, type Profile } from "@/lib/model";

/** All an entry says, dates included. */
export function entryText(entry: Entry): string {
  return [
    toPlain(entry.title),
    entry.organisation,
    entry.location,
    entry.start?.text ?? "",
    entry.end?.text ?? "",
    toPlain(entry.summary),
    ...entry.fields.map((field) => field.value),
    ...entry.points.map((point) => toPlain(point.text)),
  ].join("\n");
}

/**
 * Everything the user has written about their own work, hidden or not. What a
 * referee does is not a fact about them.
 */
export function profileText({ contact, sections }: Profile): string {
  const parts = sections.flatMap((section): string[] => {
    switch (section.kind) {
      case "text":
        return section.items.map((item) => toPlain(item.text));
      case "entries":
        return section.items.map(entryText);
      case "skills":
        return section.items.flatMap((group) => [group.title, ...group.skills.map((skill) => skill.text)]);
      case "list":
        return section.items.map((item) => item.text);
      case "credentials":
        return section.items.flatMap((item) => [item.name, item.issuer, item.note, item.date?.text ?? ""]);
      case "references":
        return [];
    }
  });
  return [contact.name, contact.headline, contact.location, ...parts].join("\n");
}
