"use client";

import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { DateFormat } from "@/lib/model";
import {
  planResume,
  PX_PER_PT,
  type PageSlice,
  type ResumeLayout,
  type ResumePlan,
} from "@/lib/render";
import { ResumeHeader } from "./ResumeHeader";
import { ResumeSection } from "./ResumeSection";

/** Left free at the bottom of each page, for rounding between screen and print. */
const SLACK_PX = 1.5;

export interface PageReport {
  layout: ResumeLayout;
  plan: ResumePlan;
  /** Measured height of every piece in unscaled px, by id. */
  heights: ReadonlyMap<string, number>;
}

function sameHeights(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [id, height] of b) {
    const known = a.get(id);
    if (known === undefined || Math.abs(known - height) > 0.25) return false;
  }
  return true;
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
  dateFormat,
  onReport,
}: {
  layout: ResumeLayout;
  dateFormat: DateFormat;
  onReport?: (report: PageReport) => void;
}) {
  const { page, spec, contact, header, sections } = layout;
  const rootRef = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [fontLoads, fontLoaded] = useReducer((count: number) => count + 1, 0);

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

  // Only a real change in height causes another render.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || root.offsetWidth === 0) return;
    // The preview is scaled with a transform, which rects include.
    const scale = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const measured = new Map<string, number>();
    for (const element of root.querySelectorAll<HTMLElement>("[data-piece]")) {
      measured.set(element.dataset.piece!, element.getBoundingClientRect().height / scale);
    }
    // Heights exist only once the browser has laid the text out, so this cannot
    // be worked out while rendering. It settles after one correction.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!sameHeights(heights, measured)) setHeights(measured);
  }, [layout, heights, fontLoads]);

  useEffect(() => {
    onReport?.({ layout, plan, heights });
  }, [layout, plan, heights, onReport]);

  // Text is laid out in a fallback font until the chosen one has loaded.
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    fonts.addEventListener("loadingdone", fontLoaded);
    return () => fonts.removeEventListener("loadingdone", fontLoaded);
  }, []);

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
                <ResumeHeader contact={contact} header={header} page={page} spec={spec} />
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
