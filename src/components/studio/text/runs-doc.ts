import type { JSONContent } from "@tiptap/core";
import { normalizeRichText, type RichText, type Run } from "@/lib/model";

/** `Run[]` to the editor's document, which is always exactly one paragraph. */
export function runsToDoc(text: RichText): JSONContent {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: normalizeRichText(text).map((run) => ({
          type: "text",
          text: run.text,
          marks: [
            ...(run.bold ? [{ type: "bold" }] : []),
            ...(run.italic ? [{ type: "italic" }] : []),
            ...(run.underline ? [{ type: "underline" }] : []),
            ...(run.href ? [{ type: "link", attrs: { href: run.href } }] : []),
          ],
        })),
      },
    ],
  };
}

export function docToRuns(doc: JSONContent): RichText {
  const nodes = doc.content?.[0]?.content ?? [];
  return normalizeRichText(
    nodes.map((node) => {
      const run: Run = { text: node.text ?? "" };
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") run.bold = true;
        if (mark.type === "italic") run.italic = true;
        if (mark.type === "underline") run.underline = true;
        if (mark.type === "link" && mark.attrs?.href) run.href = String(mark.attrs.href);
      }
      return run;
    }),
  );
}
