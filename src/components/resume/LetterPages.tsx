"use client";

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { formatDate } from "@/lib/cover-letter";
import type { ResolvedResume } from "@/lib/model";
import { headerStyle, pageMetrics, planResume, PX_PER_PT, specOf } from "@/lib/render";
import type { CoverLetter } from "@/lib/schema/cover-letter";
import { ResumeHeader } from "./ResumeHeader";
import { SLACK_PX } from "./ResumePages";
import { usePieceHeights } from "./use-piece-heights";

/** A letter needs more air than a resume, whose margins may be very small. */
const MIN_MARGIN_PT = 54;

interface Block {
  id: string;
  /** Space above, in lines. */
  gap: number;
  /** Which control a click in the preview leads to. */
  edit?: string;
  style?: CSSProperties;
  content: ReactNode;
}

function blocksOf(letter: CoverLetter, name: string): Block[] {
  const { recipient } = letter;
  const address = [recipient.name, recipient.title, ...(recipient.address ?? "").split("\n")].filter(
    (line) => line?.trim(),
  );
  const bold = { fontWeight: 600 };
  return [
    { id: "date", gap: 1, edit: "letter:date", content: formatDate(letter.date) },
    ...(address.length
      ? [
          {
            id: "recipient",
            gap: 1,
            edit: "letter:recipient",
            content: address.map((line, i) => <div key={i}>{line}</div>),
          },
        ]
      : []),
    ...(letter.subject
      ? [{ id: "subject", gap: 1.2, edit: "letter:subject", style: bold, content: letter.subject }]
      : []),
    ...(letter.greeting
      ? [{ id: "greeting", gap: 1.2, edit: "letter:greeting", content: letter.greeting }]
      : []),
    ...letter.paragraphs.flatMap((text, i) =>
      text.trim()
        ? [{ id: `paragraph-${i}`, gap: 0.8, edit: `letter:paragraph:${i}`, content: text }]
        : [],
    ),
    {
      id: "closing",
      gap: 1.2,
      edit: "letter:sign-off",
      content: (
        <>
          <div>{letter.signOff}</div>
          <div style={{ ...bold, marginTop: "1.4em" }}>{letter.signature.trim() || name}</div>
        </>
      ),
    },
  ];
}

/**
 * A letter on the same paper as its resume: same letterhead, fonts and page
 * size. Drawn as separate sheets, like the resume, so it prints as shown.
 */
export function LetterPages({
  letter,
  resume,
  onPages,
}: {
  letter: CoverLetter;
  resume: Pick<ResolvedResume, "contact" | "design">;
  onPages?: (count: number) => void;
}) {
  const { contact, design } = resume;
  const rootRef = useRef<HTMLDivElement>(null);
  const page = useMemo(() => {
    const margins = Math.max(design.margins, MIN_MARGIN_PT);
    return pageMetrics({
      ...design,
      margins,
      marginY: Math.max(design.marginY ?? design.margins, MIN_MARGIN_PT),
    });
  }, [design]);
  const header = useMemo(() => ({ ...headerStyle(design), photo: false }), [design]);
  const blocks = useMemo(() => blocksOf(letter, contact.name.trim()), [letter, contact.name]);
  const heights = usePieceHeights(rootRef, useMemo(() => ({ blocks, page, header, contact }), [blocks, page, header, contact]));

  const line = page.fontSize * page.lineHeight;
  const plan = useMemo(
    () =>
      planResume(
        {
          main: [
            {
              id: "letter",
              pieces: blocks.map(({ id, gap }) => ({
                id,
                group: id,
                gap: gap * line * PX_PER_PT,
                height: heights.get(id) ?? 0,
                keepWithNext: id === "greeting" || id === "subject",
              })),
            },
          ],
          side: [],
        },
        {
          height: page.heightPx - page.marginYPx * 2 - SLACK_PX,
          headerHeight: (heights.get("header") ?? 0) + line * PX_PER_PT,
        },
      ),
    [blocks, heights, page, line],
  );

  const { pageCount } = plan;
  useEffect(() => onPages?.(pageCount), [onPages, pageCount]);
  const oversized = new Set(plan.oversized);

  return (
    <div
      ref={rootRef}
      className="resume-pages"
      style={{
        width: page.width,
        fontFamily: page.bodyFont,
        fontSize: `${page.fontSize}pt`,
        lineHeight: page.lineHeight,
      }}
    >
      {Array.from({ length: pageCount }, (_, index) => {
        const shown = (plan.main[index] ?? []).flatMap(({ from, to }) => blocks.slice(from, to));
        const grows = shown.some((block) => oversized.has(block.id));
        return (
          <div
            key={index}
            className="resume-page"
            data-page={index + 1}
            data-grows={grows || undefined}
            style={{
              width: page.width,
              [grows ? "minHeight" : "height"]: page.height,
              padding: `${page.marginYPx}px ${page.marginXPx}px`,
            }}
          >
            {index === 0 ? (
              <>
                <ResumeHeader contact={contact} header={header} page={page} spec={specOf(design)} />
                <div style={{ height: `${line}pt` }} />
              </>
            ) : null}
            {shown.map((block, i) => (
              <div
                key={block.id}
                style={{ paddingTop: i === 0 ? undefined : `${block.gap * line}pt` }}
              >
                <div
                  data-piece={block.id}
                  data-edit={block.edit}
                  style={{ whiteSpace: "pre-line", overflowWrap: "anywhere", ...block.style }}
                >
                  {block.content}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
