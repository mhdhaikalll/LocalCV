"use client";

import { Box } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { ResumePages } from "@/components/resume/ResumePages";
import type { ExamplePage } from "./example-page";

/**
 * The first page of a real resume, scaled to the space there is. The frame has
 * the shape of the page from the start, so nothing moves when it is measured.
 */
export function ResumeFrame({ page, ariaLabel }: { page: ExamplePage; ariaLabel: string }) {
  const { ref, width } = useElementSize();
  const { layout } = page;
  const { widthPx, heightPx } = layout.page;
  return (
    <Box
      ref={ref}
      role="img"
      // An invented person: never the text a search result quotes.
      data-nosnippet=""
      aria-label={ariaLabel}
      className="resume-frame"
      style={{ aspectRatio: `${widthPx} / ${heightPx}` }}
    >
      <Box
        className="resume-frame-inner"
        inert
        style={{
          width: widthPx,
          transform: `scale(${width > 0 ? width / widthPx : 0.5})`,
          transformOrigin: "top left",
        }}
      >
        <ResumePages layout={layout} picture />
      </Box>
    </Box>
  );
}
