import { toPlain, type ResolvedResume } from "@/lib/model";

/** Everything a resume says about the person, without their contact details. */
export function resumeText({ sections }: ResolvedResume): string {
  return sections
    .flatMap((section): string[] => {
      switch (section.kind) {
        case "text":
          return section.items.map((item) => toPlain(item.text));
        case "entries":
          return section.items.flatMap((entry) => [
            toPlain(entry.title),
            entry.organisation,
            entry.start?.text ?? "",
            entry.end?.text ?? "",
            toPlain(entry.summary),
            ...entry.fields.map((field) => field.value),
            ...entry.points.map((point) => toPlain(point.text)),
          ]);
        case "skills":
          return section.items.flatMap((group) => [group.title, ...group.skills.map((skill) => skill.text)]);
        case "list":
          return section.items.map((item) => item.text);
        case "credentials":
          return section.items.flatMap((item) => [item.name, item.issuer, item.note, item.date?.text ?? ""]);
        // What a referee does is not a fact about the candidate.
        case "references":
          return [];
      }
    })
    .filter((text) => text.trim())
    .join("\n");
}
