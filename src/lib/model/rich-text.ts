import { z } from "zod";

/**
 * Formatted text as a list of runs, never HTML: there is nothing to inject, and
 * it is simple to compare, print and export.
 */
export const RunSchema = z.object({
  text: z.string(),
  bold: z.literal(true).optional(),
  italic: z.literal(true).optional(),
  underline: z.literal(true).optional(),
  href: z.string().optional(),
});
export type Run = z.infer<typeof RunSchema>;

export const RichTextSchema = z.array(RunSchema);
export type RichText = z.infer<typeof RichTextSchema>;

export function fromPlain(text: string): RichText {
  return text === "" ? [] : [{ text }];
}

export function toPlain(text: RichText): string {
  return text.map((run) => run.text).join("");
}

export function isBlank(text: RichText): boolean {
  return toPlain(text).trim() === "";
}

/** Links are only ever followed for these schemes. */
export function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:)\S+$/i.test(href.trim());
}

function sameFormat(a: Run, b: Run): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.href === b.href
  );
}

/**
 * Canonical form: no empty runs, neighbours with equal formatting joined and
 * unsafe links reduced to plain text. Two texts that look the same are then
 * structurally equal.
 */
export function normalizeRichText(text: RichText): RichText {
  const out: Run[] = [];
  for (const run of text) {
    if (run.text === "") continue;
    const next: Run = { text: run.text };
    if (run.bold) next.bold = true;
    if (run.italic) next.italic = true;
    if (run.underline) next.underline = true;
    if (run.href && isSafeHref(run.href)) next.href = run.href.trim();

    const last = out[out.length - 1];
    if (last && sameFormat(last, next)) last.text += next.text;
    else out.push(next);
  }
  return out;
}

export function sameRichText(a: RichText, b: RichText): boolean {
  const left = normalizeRichText(a);
  const right = normalizeRichText(b);
  return (
    left.length === right.length &&
    left.every((run, i) => run.text === right[i].text && sameFormat(run, right[i]))
  );
}
