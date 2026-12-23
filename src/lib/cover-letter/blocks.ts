import type { CoverLetter } from "@/lib/schema/cover-letter";
import { formatDate } from "./to-text";

export interface LetterLine {
  text: string;
  strong?: boolean;
  /** Space above, in lines. */
  gap?: number;
}

/** A part of a letter, in print order. The page and the Word file both draw these. */
export interface LetterBlock {
  id: string;
  /** Space above, in lines. */
  gap: number;
  /** Which control a click in the preview leads to. */
  edit: string;
  lines: LetterLine[];
}

export function letterBlocks(letter: CoverLetter, name: string): LetterBlock[] {
  const { recipient } = letter;
  const address = [recipient.name, recipient.title, ...(recipient.address ?? "").split("\n")].flatMap(
    (line) => (line?.trim() ? [{ text: line }] : []),
  );
  const blocks: LetterBlock[] = [
    { id: "date", gap: 1, edit: "letter:date", lines: [{ text: formatDate(letter.date) }] },
  ];
  if (address.length) blocks.push({ id: "recipient", gap: 1, edit: "letter:recipient", lines: address });
  if (letter.subject) {
    const lines = [{ text: letter.subject, strong: true }];
    blocks.push({ id: "subject", gap: 1.2, edit: "letter:subject", lines });
  }
  if (letter.greeting) {
    blocks.push({ id: "greeting", gap: 1.2, edit: "letter:greeting", lines: [{ text: letter.greeting }] });
  }
  letter.paragraphs.forEach((text, i) => {
    if (!text.trim()) return;
    blocks.push({ id: `paragraph-${i}`, gap: 0.8, edit: `letter:paragraph:${i}`, lines: [{ text }] });
  });
  blocks.push({
    id: "closing",
    gap: 1.2,
    edit: "letter:sign-off",
    lines: [
      { text: letter.signOff },
      { text: letter.signature.trim() || name, strong: true, gap: 1 },
    ],
  });
  return blocks;
}
