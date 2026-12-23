"use client";

import { useEffect, useRef } from "react";
import { Button } from "@mantine/core";
import { IconArrowLeft, IconArrowRight, IconListDetails } from "@tabler/icons-react";
import { ROLE_LAYERS, type Layer } from "@/components/brand/layers";
import { openSection, outlineColumns } from "./outline-actions";
import { focusOn, setUi, showPane, useStudioUi } from "./studio-ui";
import { useProfile, useResume } from "./workspace";

interface Stop {
  id: string;
  title: string;
  layer: Layer;
  hidden: boolean;
}

/** Contact, then every section in the order it prints. */
function useStops(): Stop[] {
  const resume = useResume((current) => current);
  const sections = useProfile((profile) => profile.sections);
  const byId = new Map(sections.map((section) => [section.id, section]));
  const placements = new Map(resume.layout.map((placement) => [placement.sectionId, placement]));
  return [
    { id: "contact", title: "Contact", layer: "santan", hidden: false },
    ...outlineColumns(resume)
      .flatMap(({ ids }) => ids)
      .flatMap((id): Stop[] => {
        const section = byId.get(id);
        const placement = placements.get(id);
        if (!section) return [];
        return [
          {
            id,
            title: (placement?.title ?? section.title).trim() || "Untitled section",
            layer: ROLE_LAYERS[section.role],
            hidden: placement?.visible === false,
          },
        ];
      }),
  ];
}

/** Phones: every section one tap away, and the whole outline behind the button. */
export function SectionStrip() {
  const stops = useStops();
  const active = useStudioUi((state) => state.target.sectionId);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const chip = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !chip) return;
    // Only sideways: `scrollIntoView` could move the page under the keyboard.
    row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [active]);

  return (
    <div className="rl-strip">
      <button
        type="button"
        className="rl-strip-all"
        aria-label="Sections"
        onClick={() => setUi({ outlineOpen: true })}
      >
        <IconListDetails size={20} aria-hidden />
      </button>
      <div ref={strip} className="rl-strip-row" role="group" aria-label="Go to a section">
        {stops.map(({ id, title, layer, hidden }) => (
          <button
            key={id}
            type="button"
            className="rl-strip-chip"
            data-layer={layer}
            data-hidden={hidden || undefined}
            aria-current={id === active ? "true" : undefined}
            onClick={() => openSection(id)}
          >
            <span className="rl-swatch" />
            {title}
          </button>
        ))}
      </div>
    </div>
  );
}

/** After a section, the next one: nobody has to work out where to go. */
export function SectionSteps() {
  const stops = useStops();
  const active = useStudioUi((state) => state.target.sectionId);
  const at = Math.max(0, stops.findIndex(({ id }) => id === active));
  const previous = stops[at - 1];
  const next = stops.slice(at + 1).find(({ hidden }) => !hidden);
  const open = (id: string) => {
    openSection(id);
    focusOn("pane");
  };
  return (
    <nav className="rl-steps" aria-label="Previous and next section">
      {previous ? (
        <Button
          variant="subtle"
          color="gray"
          className="rl-touch-row"
          leftSection={<IconArrowLeft size={18} />}
          onClick={() => open(previous.id)}
        >
          {previous.title}
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button
          variant="default"
          className="rl-touch-row"
          rightSection={<IconArrowRight size={18} />}
          onClick={() => open(next.id)}
        >
          Next: {next.title}
        </Button>
      ) : (
        <Button
          className="rl-touch-row"
          rightSection={<IconArrowRight size={18} />}
          onClick={() => showPane("check")}
        >
          Check my resume
        </Button>
      )}
    </nav>
  );
}
