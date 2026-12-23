"use client";

import { useEffect, useMemo, useRef } from "react";
import { letterBlocks } from "@/lib/cover-letter";
import type { ResolvedResume } from "@/lib/model";
import { letterPage, planResume, PX_PER_PT, specOf } from "@/lib/render";
import type { CoverLetter } from "@/lib/schema/cover-letter";
import { ResumeHeader } from "./ResumeHeader";
import { SLACK_PX } from "./ResumePages";
import { usePieceHeights } from "./use-piece-heights";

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
  const { page, header } = useMemo(() => letterPage(design), [design]);
  const blocks = useMemo(() => letterBlocks(letter, contact.name.trim()), [letter, contact.name]);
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
                  style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}
                >
                  {block.lines.map(({ text, strong, gap }, n) => (
                    <div
                      key={n}
                      style={{
                        fontWeight: strong ? 600 : undefined,
                        marginTop: gap ? `${gap * line}pt` : undefined,
                      }}
                    >
                      {text}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
