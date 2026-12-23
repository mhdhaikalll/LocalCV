"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  planResume,
  PX_PER_PT,
  type PageSlice,
  type ResumeLayout,
  type ResumePlan,
} from "@/lib/render";
import { ResumeHeader } from "./ResumeHeader";
import { ResumeSection } from "./ResumeSection";
import { usePieceHeights, type Heights } from "./use-piece-heights";

/** Left free at the bottom of each page, for rounding between screen and print. */
export const SLACK_PX = 1.5;

export interface PageReport {
  layout: ResumeLayout;
  plan: ResumePlan;
  /** Measured height of every piece in unscaled px, by id. */
  heights: Heights;
}

/**
 * The resume as real sheets of paper.
 *
 * Every piece is drawn once, on the page the plan gives it, and measured there.
 * A piece's height does not depend on which page it is on, so one correction
 * before the browser paints is enough and the plan cannot swing back and forth.
 */
export function ResumePages({
  layout,
  onReport,
  picture = false,
}: {
  layout: ResumeLayout;
  /** Shown as an illustration: no links, and the name is not the page's heading. */
  picture?: boolean;
  onReport?: (report: PageReport) => void;
}) {
  const { page, spec, contact, header, sections, dateFormat, language } = layout;
  const rootRef = useRef<HTMLDivElement>(null);
  const heights = usePieceHeights(rootRef, layout);

  const plan = useMemo(() => {
    const column = (region: "main" | "side") =>
      sections
        .filter((section) => section.region === region)
        .map((section) => ({
          id: section.id,
          pieces: section.pieces.map((piece) => ({
            id: piece.id,
            group: piece.group,
            gap: piece.gap * PX_PER_PT,
            height: heights.get(piece.id) ?? 0,
            keepWithNext: piece.keepWithNext,
            startOnNewPage: piece.startOnNewPage,
          })),
        }));
    return planResume(
      { main: column("main"), side: column("side") },
      {
        height: page.heightPx - page.marginYPx * 2 - SLACK_PX,
        headerHeight: (heights.get("header") ?? 0) + page.headerGap * PX_PER_PT,
      },
    );
  }, [sections, page, heights]);

  useEffect(() => {
    onReport?.({ layout, plan, heights });
  }, [layout, plan, heights, onReport]);

  const byId = useMemo(() => new Map(sections.map((section) => [section.id, section])), [sections]);
  const oversized = new Set(plan.oversized);
  const column = (slices: readonly PageSlice[] | undefined) =>
    slices?.map((slice, i) => (
      <ResumeSection
        key={slice.sectionId}
        section={byId.get(slice.sectionId)!}
        from={slice.from}
        to={slice.to}
        topOfColumn={i === 0}
        page={page}
        dateFormat={dateFormat}
        language={language}
        timeline={spec.tokens.timeline}
      />
    ));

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
      {Array.from({ length: plan.pageCount }, (_, index) => {
        // Never cut a line off: a page holding one that is too tall grows.
        const grows = [...(plan.main[index] ?? []), ...(plan.side[index] ?? [])].some((slice) =>
          byId
            .get(slice.sectionId)!
            .pieces.slice(slice.from, slice.to)
            .some((piece) => oversized.has(piece.id)),
        );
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
                <ResumeHeader contact={contact} header={header} page={page} spec={spec} picture={picture} />
                <div style={{ height: `${page.headerGap}pt` }} />
              </>
            ) : null}
            {spec.side ? (
              // The main column comes first in the document, so software reads
              // the experience before the side column whatever the page shows.
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `${spec.side.widthPercent}% minmax(0, 1fr)`,
                }}
              >
                <div
                  style={{
                    gridColumn: 2,
                    gridRow: 1,
                    paddingLeft: `${spec.side.gutterPt}pt`,
                    borderLeft: spec.side.divider ? `1pt solid ${page.accentColor}` : undefined,
                  }}
                >
                  {column(plan.main[index])}
                </div>
                <div
                  style={{
                    gridColumn: 1,
                    gridRow: 1,
                    minWidth: 0,
                    paddingRight: `${spec.side.gutterPt}pt`,
                  }}
                >
                  {column(plan.side[index])}
                </div>
              </div>
            ) : (
              column(plan.main[index])
            )}
          </div>
        );
      })}
    </div>
  );
}
