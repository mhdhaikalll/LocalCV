/** Text with one look. A tab in it stands for a wide gap in the file. */
export interface Span {
  text: string;
  bold: boolean;
  italic: boolean;
}

/**
 * One paragraph of a file, with what its look says about it. PDF and Word files
 * both become a list of these, so there is one set of rules for reading them.
 */
export interface Block {
  spans: Span[];
  text: string;
  bold: boolean;
  /** Relative to other blocks of the same file; 0 when the file does not say. */
  size: number;
  /** Left edge in points. Always 0 for Word files, which mark lists properly. */
  x: number;
  /** Empty space above, in lines. */
  gap: number;
  /** 0 is not a list item, 1 a point, 2 a point under a point. */
  bullet: 0 | 1 | 2;
  /** Paragraph style in a Word file. */
  style?: string;
  links: string[];
}

const BULLET_CHARS = "•●▪◦·‣∙○■□◆◇►▶➢➤✓✔❖⁃*\uf0b7\uf0a7\uf0d8\uf0fc\uf076\uf02d\uf06f";
const BULLET = new RegExp(`^(?:[${BULLET_CHARS}][\\s\\t]*|[-–—][\\s\\t]+|o[\\t ]+(?=[A-Z0-9])|\\(?\\d{1,2}[.)][\\s\\t]+(?=\\D))`);

/** The list marker a line opens with, or an empty string. */
export function bulletOf(text: string): string {
  return text.match(BULLET)?.[0] ?? "";
}

const isSpaced = (text: string) => /^(?:\S\s+){3,}\S$/.test(text.trim());

/** "E D U C A T I O N" is drawn with gaps between letters, but is one word. */
export function closeLetterSpacing(text: string): string {
  if (!isSpaced(text)) return text;
  return text
    .trim()
    .split(/\t|\s{2,}/)
    .map((part) => {
      const letters = part.split(" ");
      return letters.every((letter) => [...letter].length === 1) ? letters.join("").replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").replace(/(\p{Ll})(binti?) (?=\p{Lu})/gu, "$1 $2 ") : part;
    })
    .join(" ");
}

/** Tidy the spans, take off the list marker and work out the rest. */
export function makeBlock(
  spans: Span[],
  look: Partial<Omit<Block, "spans" | "text" | "bold">> = {},
): Block | null {
  let list: Span[] = [];
  for (const span of spans) {
    // Icon fonts put their pictures in this range; the list markers there are known.
    const text = span.text.replace(/[\u200b\ufeff\u00ad]/g, "").replace(/[^\S\t]+/g, " ");
    const last = list[list.length - 1];
    if (last && (text.trim() === "" || (last.bold === span.bold && last.italic === span.italic))) last.text += text;
    else if (text !== "") list.push({ ...span, text });
  }
  // "Phone    : 012-345 6789" in a table is a label with its value.
  list.forEach((span, i) => {
    span.text = span.text.replace(/\s*\t\s*:\s*|\s+:\s+/g, ": ");
    if (/^\s*:/.test(list[i + 1]?.text ?? "")) span.text = span.text.trimEnd();
  });
  const whole = list.map((span) => span.text).join("");
  if (isSpaced(whole)) list = [{ ...list[0], text: closeLetterSpacing(whole) }];

  let bullet = look.bullet ?? 0;
  const marker = bulletOf(whole.trimStart());
  let drop = marker ? whole.length - whole.trimStart().length + marker.length : 0;
  if (marker) bullet ||= 1;
  for (const span of list) {
    const cut = Math.min(drop, span.text.length);
    span.text = span.text.slice(cut).replace(/[\ue000-\uf8ff]/g, "");
    drop -= cut;
  }
  list = list.filter((span) => span.text !== "");
  if (list.length) {
    list[0].text = list[0].text.trimStart();
    list[list.length - 1].text = list[list.length - 1].text.trimEnd();
  }
  const text = list.map((span) => span.text).join("");
  if (!/[\p{L}\p{N}]/u.test(text)) return null;
  return {
    spans: list,
    text,
    bold: list.every((span) => span.bold || !/[\p{L}\p{N}]/u.test(span.text)),
    size: look.size ?? 0,
    x: look.x ?? 0,
    gap: look.gap ?? 0,
    bullet,
    ...(look.style ? { style: look.style } : {}),
    links: look.links ?? [],
  };
}

export const isUpper = (text: string) => /\p{Lu}{2}/u.test(text) && !/\p{Ll}/u.test(text);

/** Text for a heading typed in capitals: "WORK EXPERIENCE" to "Work Experience". */
export function fromCapitals(text: string): string {
  if (!isUpper(text)) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s/(&-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(/\b(And|Of|The|In|For|To|Dan)\b/g, (word, _w, at: number) => (at ? word.toLowerCase() : word));
}
