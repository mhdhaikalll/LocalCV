"use client";

import { useCallback, useDeferredValue, useEffect, useRef } from "react";
import { Text } from "@mantine/core";
import { installResumePrinting } from "@/lib/export/print-resume";
import { letterBody, wordCount } from "@/lib/cover-letter";
import { pageMetrics } from "@/lib/render";
import { LetterPages } from "@/components/resume/LetterPages";
import { ScaledPage } from "@/components/resume/ScaledPage";
import { PreviewTools } from "../PreviewTools";
import { changeAndFocus, setUi, showPane, useStudioUi } from "../studio-ui";
import { useProfile, useResume } from "../workspace";
import { hasLetter } from "./letter-actions";

function editFrom(element: Element): void {
  const edit = element.closest<HTMLElement>("[data-edit]")?.dataset.edit;
  if (!edit) return;
  changeAndFocus(() => {
    if (edit === "contact") setUi({ target: { sectionId: "contact" } });
    showPane(edit === "contact" ? "write" : "letter");
  }, edit);
}

export function LetterPreview() {
  const letter = useDeferredValue(
    useResume((resume) => (hasLetter(resume) ? resume.coverLetter : undefined)),
  );
  const design = useDeferredValue(useResume((resume) => resume.design));
  const contact = useDeferredValue(useProfile((profile) => profile.contact));
  const pages = useStudioUi((state) => state.letterPages);
  const zoom = useStudioUi((state) => state.zoom);
  const rootRef = useRef<HTMLDivElement>(null);
  const page = pageMetrics(design);
  const pageRef = useRef(page);
  useEffect(() => {
    pageRef.current = page;
  });
  useEffect(
    () =>
      installResumePrinting(
        () => rootRef.current?.querySelector<HTMLElement>(".resume-pages") ?? null,
        () => pageRef.current,
      ),
    [],
  );
  useEffect(() => () => setUi({ letterPages: null }), []);
  const onPages = useCallback((letterPages: number) => setUi({ letterPages }), []);

  return (
    <>
      <div
        ref={rootRef}
        className="rl-preview-stage"
        onClick={(event) => {
          event.preventDefault();
          editFrom(event.target as Element);
        }}
      >
        {letter ? (
          <ScaledPage
            pageWidthPx={Math.ceil(page.widthPx)}
            zoom={zoom}
            padding={16}
            background="transparent"
          >
            <LetterPages letter={letter} resume={{ contact, design }} onPages={onPages} />
          </ScaledPage>
        ) : (
          <div className="rl-empty-preview">
            <Text size="sm" c="dimmed">
              Your letter will appear here, on the same paper as your resume.
            </Text>
          </div>
        )}
      </div>
      {letter && pages ? (
        <div className="rl-page-readout">
          <Text size="xs" fw={600} role="status">
            {pages === 1 ? "1 page" : `${pages} pages`}, {wordCount(letterBody(letter))} words
          </Text>
          <PreviewTools canSave />
        </div>
      ) : null}
    </>
  );
}
