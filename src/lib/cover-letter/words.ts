export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const SMALL = new Set("a an and at for in of on or the to with".split(" "));

/** Content words, cut to a stem: "engineering" and "engineer" count as one. */
export function stems(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}+#.]+/gu) ?? [])
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter((word) => word.length > 1 && !SMALL.has(word))
    .map((word) => (word.length > 4 ? word.replace(/(?:ing|ed|es|s|e)$/, "") : word));
}
