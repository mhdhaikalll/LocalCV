"use client";

import { useState } from "react";
import { ActionIcon, Button, Menu, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconArrowDown,
  IconArrowsLeftRight,
  IconArrowUp,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconGripVertical,
  IconListNumbers,
  IconPalette,
  IconPlus,
  IconTrash,
  IconUserCircle,
} from "@tabler/icons-react";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { SectionDefault, SectionPlacement } from "@/lib/model";
import { startDragSort } from "./drag-sort";
import { itemNoun } from "./items";
import {
  moveSection,
  outlineColumns,
  outlineFocusKey,
  placeSection,
  type Region,
} from "./outline-actions";
import { OrderDialog } from "./OrderDialog";
import { ROLE_ICONS } from "./section-icons";
import { useAnalysis } from "./suggest/analysis";
import { announce, changeAndFocus, registerFocus, setUi, showPane, useStudioUi } from "./studio-ui";
import { act, currentResume, isTailored, useProfile, useResume, useSection } from "./workspace";

/** Open a section, or its style when designing. */
function openSection(sectionId: string): void {
  const designing = useStudioUi.getState().mode === "design";
  setUi({ target: { sectionId }, outlineOpen: false });
  if (designing) setUi({ scope: sectionId === "contact" ? "header" : "target" });
  showPane(designing ? "design" : "write");
}

function count(section: model.Section): string {
  const total = section.items.length;
  if (!total) return "Empty";
  const noun = itemNoun(section);
  const plural = { education: "entries", entry: "entries", activity: "activities" }[noun];
  return `${total} ${total === 1 ? (noun === "education" ? "entry" : noun) : (plural ?? `${noun}s`)}`;
}

function Row({
  placement,
  region,
  twoColumns,
}: {
  placement: SectionPlacement;
  region: Region;
  twoColumns: boolean;
}) {
  const { sectionId: id, visible } = placement;
  const section = useSection(id);
  const active = useStudioUi((state) => state.target.sectionId === id);
  const tailored = useResume(isTailored);
  const suggestions = useAnalysis((state) => state.bySection[id] ?? 0);
  if (!section) return null;
  const title = (placement.title ?? section.title).trim() || "Untitled section";
  const RoleIcon = ROLE_ICONS[section.role];

  const onMoveKey = (event: React.KeyboardEvent) => {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    moveSection(id, event.key === "ArrowUp" ? -1 : 1, title, true);
  };
  const setVisible = (value: boolean) => {
    act((ws, resumeId) => model.updatePlacement(ws, resumeId, id, { visible: value }));
    announce(value ? `${title} shown` : `${title} hidden in this resume`);
  };

  return (
    <div
      className="rl-outline-row"
      data-sort-item={id}
      data-active={active || undefined}
      data-hidden={!visible || undefined}
    >
      <ActionIcon
        variant="subtle"
        color="gray"
        className="rl-touch rl-grip"
        aria-label={`Move ${title}`}
        aria-describedby="rl-move-help"
        onKeyDown={onMoveKey}
        onPointerDown={(event) =>
          startDragSort(event, (drop) =>
            placeSection(id, drop.containerId as Region, drop.index, title),
          )
        }
      >
        <IconGripVertical size={16} />
      </ActionIcon>
      <UnstyledButton
        ref={(element) =>
          element ? registerFocus(outlineFocusKey(id), () => element.focus()) : undefined
        }
        className="rl-outline-button"
        aria-current={active ? "true" : undefined}
        aria-describedby="rl-move-help"
        onClick={() => openSection(id)}
        onKeyDown={onMoveKey}
      >
        <RoleIcon size={16} aria-hidden />
        <span className="rl-item-names">
          <Text component="span" size="sm" fw={600} truncate>
            {title}
          </Text>
          <Text component="span" size="xs" c="dimmed" truncate>
            {visible ? count(section) : "Hidden"}
          </Text>
        </span>
        {suggestions ? (
          <span
            className="rl-dot"
            role="img"
            aria-label={`${suggestions} ${suggestions === 1 ? "suggestion" : "suggestions"}`}
          />
        ) : null}
      </UnstyledButton>
      <Menu position="bottom-end" withinPortal width={230}>
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            className="rl-touch"
            aria-label={`Actions for ${title}`}
          >
            <IconDotsVertical size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconArrowUp size={16} />}
            onClick={() => moveSection(id, -1, title)}
          >
            Move up
          </Menu.Item>
          <Menu.Item
            leftSection={<IconArrowDown size={16} />}
            onClick={() => moveSection(id, 1, title)}
          >
            Move down
          </Menu.Item>
          {twoColumns ? (
            <Menu.Item
              leftSection={<IconArrowsLeftRight size={16} />}
              onClick={() => {
                const to = region === "main" ? "side" : "main";
                const column = outlineColumns(currentResume()).find(
                  (candidate) => candidate.region === to,
                );
                placeSection(id, to, column?.ids.length ?? 0, title);
              }}
            >
              Move to the {region === "main" ? "side" : "main"} column
            </Menu.Item>
          ) : null}
          <Menu.Item
            leftSection={<IconPalette size={16} />}
            onClick={() => {
              setUi({ scope: "target", target: { sectionId: id }, outlineOpen: false });
              showPane("design");
            }}
          >
            Style this section
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            leftSection={visible ? <IconEyeOff size={16} /> : <IconEye size={16} />}
            onClick={() => setVisible(!visible)}
          >
            {visible ? "Hide in this resume" : "Show in this resume"}
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={() => setUi({ deleting: { id, label: title } })}
          >
            {tailored ? "Delete from every resume" : "Delete"}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
}

const CUSTOM: SectionDefault[] = [
  { role: "custom", kind: "entries", title: "Custom section" },
  { role: "custom", kind: "text", title: "Custom text" },
];

/** Always on offer, whatever the field. */
const COMMON: SectionDefault[] = [
  { role: "projects", kind: "entries", title: "Projects" },
  { role: "certifications", kind: "credentials", title: "Certifications" },
  { role: "awards", kind: "entries", title: "Awards" },
  { role: "activities", kind: "entries", title: "Activities" },
  { role: "languages", kind: "list", title: "Languages" },
  { role: "interests", kind: "list", title: "Interests" },
  { role: "references", kind: "references", title: "References" },
];

function AddSection() {
  const sections = useProfile((profile) => profile.sections);
  const discipline = useResume((resume) => resume.discipline);
  const stage = useResume((resume) => resume.stage);
  const roles = new Set(sections.map((section) => section.role));
  const offered = new Map<string, SectionDefault>();
  for (const option of [...DISCIPLINE_PACKS[discipline].recipes[stage], ...COMMON]) {
    if (!roles.has(option.role) && !offered.has(option.role)) offered.set(option.role, option);
  }

  const add = ({ role, kind, title }: SectionDefault) => {
    let id: string | undefined;
    changeAndFocus(() => {
      act((ws, resumeId) => {
        id = model.addSection(ws, resumeId, { role, kind, title });
      });
      if (id) openSection(id);
    });
    announce(`${title} added`);
  };

  return (
    <Menu position="bottom-start" withinPortal width={240}>
      <Menu.Target>
        <Button
          variant="subtle"
          size="compact-sm"
          className="rl-touch-row"
          leftSection={<IconPlus size={16} />}
        >
          Add section
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {[...offered.values(), ...CUSTOM].map((option) => {
          const OptionIcon = ROLE_ICONS[option.role];
          return (
            <Menu.Item
              key={`${option.role}:${option.title}`}
              leftSection={<OptionIcon size={16} />}
              onClick={() => add(option)}
            >
              {option.title}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
}

export function Outline() {
  const resume = useResume((current) => current);
  const contactActive = useStudioUi((state) => state.target.sectionId === "contact");
  const [ordering, setOrdering] = useState(false);
  const columns = outlineColumns(resume);
  const placements = new Map(resume.layout.map((placement) => [placement.sectionId, placement]));

  return (
    <nav className="rl-outline" aria-label="Resume outline">
      <div className="rl-outline-row" data-active={contactActive || undefined}>
        <UnstyledButton
          className="rl-outline-button"
          data-fixed=""
          aria-current={contactActive ? "true" : undefined}
          onClick={() => openSection("contact")}
        >
          <IconUserCircle size={16} aria-hidden />
          <Text component="span" size="sm" fw={600}>
            Contact
          </Text>
        </UnstyledButton>
      </div>
      {columns.map(({ region, ids }) => (
        <div key={region}>
          {columns.length > 1 ? (
            <Text className="rl-panel-label" px="xs" pt="sm" pb={4}>
              {region === "main" ? "Main column" : "Side column"}
            </Text>
          ) : null}
          <div
            className="rl-outline-list"
            data-sort-list="sections"
            data-sort-container={region}
          >
            {ids.map((id) => (
              <Row
                key={id}
                placement={placements.get(id)!}
                region={region}
                twoColumns={columns.length > 1}
              />
            ))}
          </div>
        </div>
      ))}
      <Stack gap={4} mt="xs" align="flex-start">
        <AddSection />
        <Tooltip label="Sections and order that suit your field" withArrow>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            className="rl-touch-row"
            leftSection={<IconListNumbers size={16} />}
            onClick={() => setOrdering(true)}
          >
            Suggested order
          </Button>
        </Tooltip>
      </Stack>
      <OrderDialog opened={ordering} onClose={() => setOrdering(false)} />
    </nav>
  );
}
