"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ActionIcon, Alert, Button, Text, TextInput, Tooltip } from "@mantine/core";
import { IconEye, IconEyeOff, IconPalette, IconPlus } from "@tabler/icons-react";
import { ROLE_LAYERS } from "@/components/brand/layers";
import * as model from "@/lib/model";
import type { Section } from "@/lib/model";
import { useRestack } from "@/lib/use-restack";
import { SummaryHelp } from "../ai/AiHelp";
import { addSectionItem, itemFocusKey, itemNoun } from "../items";
import { registerFocus, setUi, showPane } from "../studio-ui";
import { FormatBar } from "../text/FormatBar";
import { SectionSteps } from "../SectionNav";
import { act, isTailored, usePlacement, useResume, useSectionTitle } from "../workspace";
import { ChipList } from "./ChipList";
import { EntryEditor } from "./EntryEditor";
import { CredentialEditor, ReferenceEditor, SkillGroupEditor } from "./FactItems";
import { LineList } from "./LineRow";

function Heading({ section }: { section: Section }) {
  const title = useSectionTitle(section.id);
  const ref = useRef<HTMLInputElement>(null);
  const key = `section:${section.id}`;
  useEffect(() => registerFocus(key, () => ref.current?.select()), [key]);
  return (
    <TextInput
      ref={ref}
      className="rl-heading-input"
      variant="unstyled"
      aria-label="Section heading"
      value={title}
      onChange={(event) => {
        const text = event.currentTarget.value;
        act((ws, resumeId) => model.renameSection(ws, resumeId, section.id, text), key);
      }}
    />
  );
}

/** What belongs here, until something does. */
const TIPS: Partial<Record<Section["role"], string>> = {
  summary: "Two or three sentences: what you do, for how long, and what you are good at.",
  achievements: "Three or four results you are proud of, from any job.",
  experience: "Latest job first. For each one, a few points on what you did and what came of it.",
  engagements: "The client or project, your part in it, and how it ended.",
  education: "Latest first. Add your result if it helps you.",
  projects: "What you made, what you used, and who it was for. Coursework counts.",
  skills: "Only what you could talk about in an interview. Groups make a long list easier to read.",
  systems: "The systems you have worked in, not only seen.",
  certifications: "The full name, who issued it and when. Say so if you are still studying for it.",
  activities: "Societies, volunteering and events, with what you did in them.",
  awards: "What it was for, who gave it and when.",
  languages: "Add how well you speak each one, such as Malay (native).",
  interests: "Leave this out if you need the space.",
  references: "Ask first. “Available on request” is the default, so most people can leave this out.",
};

const isEmpty = (section: Section) =>
  section.kind === "text"
    ? section.items.every(({ text }) => model.isBlank(text))
    : section.items.length === 0;

function Items({ section }: { section: Section }) {
  const order = useResume((resume) => resume.selection.order[section.id]);
  const root = useRef<HTMLDivElement>(null);
  useRestack(root, model.applyOrder<{ id: string }>(section.items, order).map(({ id }) => id).join());

  if (section.kind === "text") {
    return (
      <>
        <LineList
          parentId={section.id}
          sectionId={section.id}
          lines={section.items}
          noun="Paragraph"
        />
        {section.role === "summary" ? (
          <SummaryHelp
            sectionId={section.id}
            written={section.items.some((item) => !model.isBlank(item.text))}
          />
        ) : null}
      </>
    );
  }
  if (section.kind === "list") {
    return (
      <ChipList
        parentId={section.id}
        items={section.items}
        label={section.title}
        placeholder={section.role === "languages" ? "Malay (native), English" : "Badminton, chess"}
        focusKey={itemFocusKey(section.id)}
        onAdd={(chips) =>
          act((ws, resumeId) => {
            for (const chip of chips) model.addItem(ws, resumeId, section.id, chip);
          })
        }
        onRename={(id, text) => act((ws) => model.updateItem(ws, id, { text }))}
      />
    );
  }

  // Only the first starts open: with ten jobs, the list itself is the overview.
  const props = (index: number) => ({ sectionId: section.id, defaultOpen: index === 0 });
  let items: ReactNode;
  switch (section.kind) {
    case "entries":
      items = model
        .applyOrder(section.items, order)
        .map((item, i) => (
          <EntryEditor key={item.id} entry={item} role={section.role} {...props(i)} />
        ));
      break;
    case "skills":
      items = model
        .applyOrder(section.items, order)
        .map((item, i) => <SkillGroupEditor key={item.id} item={item} {...props(i)} />);
      break;
    case "credentials":
      items = model
        .applyOrder(section.items, order)
        .map((item, i) => <CredentialEditor key={item.id} item={item} {...props(i)} />);
      break;
    case "references":
      items = model
        .applyOrder(section.items, order)
        .map((item, i) => <ReferenceEditor key={item.id} item={item} {...props(i)} />);
      break;
  }

  return (
    <>
      <div
        ref={root}
        className="rl-item-list"
        data-sort-list={`items:${section.id}`}
        data-sort-container={section.id}
      >
        {items}
      </div>
      <Button
        variant="light"
        className="rl-touch-row"
        leftSection={<IconPlus size={16} />}
        onClick={() => addSectionItem(section)}
      >
        Add {itemNoun(section)}
      </Button>
    </>
  );
}

const FORMATTED = new Set<Section["kind"]>(["text", "entries"]);

export function SectionEditor({ section }: { section: Section }) {
  const visible = usePlacement(section.id)?.visible ?? true;
  const tailored = useResume(isTailored);
  return (
    <>
      <div className="rl-section-bar">
        <span className="rl-swatch" data-layer={ROLE_LAYERS[section.role]} />
        <Heading section={section} />
        {FORMATTED.has(section.kind) ? <FormatBar /> : null}
        <Tooltip label="Style this section" withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            className="rl-touch"
            aria-label="Style this section"
            onClick={() => {
              setUi({ scope: "target", target: { sectionId: section.id } });
              showPane("design");
            }}
          >
            <IconPalette size={17} />
          </ActionIcon>
        </Tooltip>
      </div>
      <div className="rl-section-body">
        {visible ? null : (
          <Alert color="gray" variant="light" icon={<IconEyeOff size={16} />} mb="sm">
            <div className="rl-alert-row">
              <Text size="sm">This section is hidden in this resume.</Text>
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<IconEye size={14} />}
                onClick={() =>
                  act((ws, resumeId) =>
                    model.updatePlacement(ws, resumeId, section.id, { visible: true }),
                  )
                }
              >
                Show it
              </Button>
            </div>
          </Alert>
        )}
        {tailored ? (
          <Text size="xs" c="dimmed" mb="sm">
            Wording, order and hiding change this resume only. Names, dates and skills change every
            resume.
          </Text>
        ) : null}
        {isEmpty(section) && TIPS[section.role] ? (
          <p className="rl-tip" data-layer={ROLE_LAYERS[section.role]}>
            {TIPS[section.role]}
          </p>
        ) : null}
        <Items section={section} />
        <SectionSteps />
      </div>
    </>
  );
}
