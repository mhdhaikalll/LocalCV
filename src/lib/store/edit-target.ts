/**
 * Work out which single field an edit touched, so typing can be merged into one
 * undo step.
 *
 * Returns:
 *  - `undefined` when nothing changed
 *  - a field path such as `experience.0.role` when exactly one text or number
 *    field changed. A list of strings (bullets, skill items) counts as one
 *    field, because the editor presents it as one text box.
 *  - `null` for anything else: entries added, removed or moved, a checkbox, or
 *    several fields at once. These are never merged.
 */
export function editTarget(before: unknown, after: unknown): string | null | undefined {
  const changed: (string | null)[] = [];
  collect(before, after, "", changed);
  if (!changed.length) return undefined;
  return changed.length === 1 ? changed[0] : null;
}

function collect(a: unknown, b: unknown, path: string, out: (string | null)[]): void {
  if (Object.is(a, b)) return;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (isStringList(a) && isStringList(b)) {
      if (a.length !== b.length || a.some((item, i) => item !== b[i])) out.push(path);
      return;
    }
    if (a.length !== b.length || a.some((item, i) => idOf(item) !== idOf(b[i]))) {
      out.push(null);
      return;
    }
    a.forEach((item, i) => collect(item, b[i], `${path}.${i}`, out));
    return;
  }

  if (isRecord(a) && isRecord(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      collect(a[key], b[key], path ? `${path}.${key}` : key, out);
    }
    return;
  }

  out.push(isTypedValue(a) && isTypedValue(b) ? path : null);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown[]): boolean {
  return value.every((item) => typeof item === "string");
}

/** Optional fields go from absent to a string on the first keystroke. */
function isTypedValue(value: unknown): boolean {
  return value === undefined || typeof value === "string" || typeof value === "number";
}

function idOf(value: unknown): unknown {
  return isRecord(value) ? value.id : undefined;
}
