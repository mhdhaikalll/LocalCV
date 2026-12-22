/**
 * Clean AI-generated strings before they are shown or stored.
 *
 * Only control characters are removed. HTML is deliberately *not* escaped here:
 * React escapes text when it renders, so escaping first would show the user
 * literal entities ("R&amp;D") and save them into the document. Code that ever
 * writes these strings somewhere other than React must escape for that target.
 */
export function sanitizeAiText(input: string): string {
  // Everything below U+0020 except tab and newline, plus DEL.
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}
