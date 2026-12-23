"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ActionIcon, Alert, Button, Text, TextInput, Tooltip } from "@mantine/core";
import { IconEye, IconEyeOff, IconPalette, IconPlus } from "@tabler/icons-react";
import * as model from "@/lib/model";
import type { Section } from "@/lib/model";
import { SummaryHelp } from "../ai/AiHelp";
import { addSectionItem, itemFocusKey, itemNoun } from "../items";
import { registerFocus, setUi, showPane } from "../studio-ui";
import { FormatBar } from "../text/FormatBar";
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

function Items({ section }: { section: Section }) {
  const order = useResume((resume) => resume.selection.order[section.id]);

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
        <Items section={section} />
      </div>
    </>
  );
}
