"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { resolveResume, type ResolvedResume } from "@/lib/model";
import { layoutResume, PX_PER_PT, reuseUnchanged, type ResumeLayout } from "@/lib/render";
import { installResumePrinting } from "@/lib/export/print-resume";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { ScaledPage } from "@/components/resume/ScaledPage";
import { ResumePages, type PageReport } from "@/components/resume/ResumePages";
import { changeAndFocus, setOpen, setUi, showPane, useStudioUi } from "./studio-ui";
import { currentWorkspace } from "./workspace";

/** Lays a resume out, keeping every part an edit did not touch. */
function createLayoutCache() {
  let last: ResumeLayout | undefined;
  return (resume: ResolvedResume): ResumeLayout => (last = reuseUnchanged(last, layoutResume(resume)));
}

/** Where a click in the preview leads. */
function editFrom(element: Element): void {
  const edit = element.closest<HTMLElement>("[data-edit]")?.dataset.edit;
  if (!edit) return;
  const designing = useStudioUi.getState().mode === "design";
  if (edit === "contact") {
    changeAndFocus(() => {
      setUi({ target: { sectionId: "contact" }, ...(designing ? { scope: "header" } : {}) });
      showPane(designing ? "design" : "write");
    }, "contact");
    return;
  }

  const [, id, part] = edit.match(/^\w+:([^:]+)(?::(\w+))?$/) ?? [];
  const section = currentWorkspace().profile.sections.find(
    (candidate) =>
      candidate.id === id ||
      candidate.items.some(
        (item) => item.id === id || ("points" in item && item.points.some((p) => p.id === id)),
      ),
  );
  if (!section) return;
  const item = section.items.find(
    (candidate) =>
      candidate.id === id || ("points" in candidate && candidate.points.some((p) => p.id === id)),
  );
  const isPoint = item !== undefined && item.id !== id;
  changeAndFocus(
    () => {
      if (item) setOpen(item.id, true);
      setUi({
        // Clicking around while designing picks whole sections; one entry or
        // point is styled from its own menu.
        target: designing
          ? { sectionId: section.id }
          : { sectionId: section.id, itemId: item?.id, ...(isPoint ? { pointId: id } : {}) },
        ...(designing ? { scope: "target" } : {}),
      });
      showPane(designing ? "design" : "write");
    },
    part || isPoint || section.kind === "text" ? edit : item ? `item:${id}` : edit,
  );
}

const Pages = memo(ResumePages);

export function Preview() {
  // Typing always comes first; the page follows as soon as there is time.
  const workspace = useDeferredValue(useWorkspaceStore((state) => state.workspace!));
  const [layoutOf] = useState(createLayoutCache);
  const resume = workspace.resumes.find((candidate) => candidate.id === workspace.activeResumeId)!;
  const layout = useMemo(
    () => layoutOf(resolveResume(workspace.profile, resume)),
    [layoutOf, workspace.profile, resume],
  );
  const zoom = useStudioUi((state) => state.zoom);
  const rootRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  useEffect(
    () =>
      installResumePrinting(
        () => rootRef.current?.querySelector<HTMLElement>(".resume-pages") ?? null,
        () => layoutRef.current.page,
      ),
    [],
  );

  const onReport = useCallback(({ layout: { page, sections }, plan, heights }: PageReport) => {
    const lines: Record<string, number> = {};
    for (const section of sections) {
      for (const piece of section.pieces) {
        if (piece.kind !== "point") continue;
        const line = page.fontSize * piece.style.textSize * page.lineHeight * PX_PER_PT;
        lines[piece.id] = Math.round((heights.get(piece.id) ?? 0) / line);
      }
    }
    setUi((state) => ({
      plan: reuseUnchanged(state.plan, {
        pageCount: plan.pageCount,
        lastPageFill: plan.lastPageFill,
        oversized: plan.oversized,
      }),
      lines: reuseUnchanged(state.lines, lines),
    }));
  }, []);

  // The section being worked on is marked on the page. Attributes React does
  // not know about, so marking one never renders the page again.
  const active = useStudioUi((state) => state.target.sectionId);
  const designing = useStudioUi((state) => state.mode === "design" && state.scope === "target");
  useEffect(() => {
    const marked = rootRef.current?.querySelectorAll<HTMLElement>("[data-section]") ?? [];
    for (const element of marked) {
      element.toggleAttribute("data-marked", designing && element.dataset.section === active);
    }
  });

  return (
    <div
      ref={rootRef}
      className="rl-preview-stage"
      onClick={(event) => {
        event.preventDefault();
        editFrom(event.target as Element);
      }}
    >
      <ScaledPage
        pageWidthPx={Math.ceil(layout.page.widthPx)}
        zoom={zoom}
        padding={16}
        background="transparent"
      >
        <Pages layout={layout} onReport={onReport} />
      </ScaledPage>
    </div>
  );
}
