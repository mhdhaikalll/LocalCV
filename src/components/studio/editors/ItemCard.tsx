"use client";

import type { ReactNode } from "react";
import { ActionIcon, Badge, Collapse, Menu, Text, UnstyledButton } from "@mantine/core";
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronRight,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconGripVertical,
  IconPalette,
  IconTrash,
} from "@tabler/icons-react";
import * as model from "@/lib/model";
import { startDragSort } from "../drag-sort";
import { moveChild, placeChild } from "../items";
import { announce, registerFocus, setOpen, setUi, showPane, useStudioUi } from "../studio-ui";
import { act, isTailored, useResume } from "../workspace";

/** The frame around an entry, skill group, credential or reference. */
export function ItemCard({
  id,
  sectionId,
  title,
  subtitle,
  noun,
  styled = false,
  defaultOpen,
  children,
}: {
  id: string;
  sectionId: string;
  title: string;
  subtitle?: string;
  noun: string;
  /** Offers its own style controls. */
  styled?: boolean;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const open = useStudioUi((state) => state.open[id] ?? defaultOpen);
  const hidden = useResume((resume) => resume.selection.hidden.includes(id));
  const tailored = useResume(isTailored);
  const name = title || `New ${noun}`;
  const toggleKey = `toggle:${id}`;

  const setHidden = (value: boolean) => {
    act((ws, resumeId) => model.setHidden(ws, resumeId, id, value));
    announce(value ? `${name} hidden in this resume` : `${name} shown`, "undo");
  };
  const onMoveKey = (event: React.KeyboardEvent) => {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    moveChild(sectionId, id, event.key === "ArrowUp" ? -1 : 1, name, toggleKey);
  };

  return (
    <div
      className="rl-item"
      data-sort-item={id}
      data-restack={id}
      data-hidden={hidden || undefined}
      data-open={open || undefined}
      onFocus={(event) => {
        // A point inside reports itself; do not overwrite it.
        if ((event.target as Element).closest(".rl-line-row")) return;
        setUi({ target: { sectionId, itemId: id } });
      }}
    >
      <div className="rl-item-head">
        <ActionIcon
          variant="subtle"
          color="gray"
          className="rl-touch rl-grip"
          aria-label={`Move ${name}`}
          aria-describedby="rl-move-help"
          onPointerDown={(event) =>
            startDragSort(event, (drop) => placeChild(sectionId, id, drop.index, name))
          }
          onKeyDown={onMoveKey}
        >
          <IconGripVertical size={16} />
        </ActionIcon>
        <UnstyledButton
          ref={(element) => (element ? registerFocus(toggleKey, () => element.focus()) : undefined)}
          className="rl-item-toggle"
          aria-expanded={open}
          onClick={() => setOpen(id, !open)}
          onKeyDown={onMoveKey}
        >
          <IconChevronRight size={16} className="rl-chevron" aria-hidden />
          <span className="rl-item-names">
            <Text component="span" size="sm" fw={600} truncate>
              {name}
            </Text>
            {subtitle ? (
              <Text component="span" size="xs" c="dimmed" truncate>
                {subtitle}
              </Text>
            ) : null}
          </span>
          {hidden ? (
            <Badge size="xs" variant="light" color="gray">
              Hidden
            </Badge>
          ) : null}
        </UnstyledButton>
        <Menu position="bottom-end" withinPortal width={230}>
          <Menu.Target>
            <ActionIcon
              variant="subtle"
              color="gray"
              className="rl-touch"
              aria-label={`Actions for ${name}`}
            >
              <IconDotsVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<IconArrowUp size={16} />}
              onClick={() => moveChild(sectionId, id, -1, name)}
            >
              Move up
            </Menu.Item>
            <Menu.Item
              leftSection={<IconArrowDown size={16} />}
              onClick={() => moveChild(sectionId, id, 1, name)}
            >
              Move down
            </Menu.Item>
            {styled ? (
              <Menu.Item
                leftSection={<IconPalette size={16} />}
                onClick={() => {
                  setUi({ scope: "target", target: { sectionId, itemId: id } });
                  showPane("design");
                }}
              >
                Style this {noun}
              </Menu.Item>
            ) : null}
            <Menu.Divider />
            <Menu.Item
              leftSection={hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
              onClick={() => setHidden(!hidden)}
            >
              {hidden ? "Show in this resume" : "Hide in this resume"}
            </Menu.Item>
            <Menu.Item
              color="red"
              leftSection={<IconTrash size={16} />}
              onClick={() => setUi({ deleting: { id, label: name } })}
            >
              {tailored ? "Delete from every resume" : "Delete"}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
      <Collapse expanded={open} transitionDuration={0}>
        {open ? <div className="rl-item-body">{children}</div> : null}
      </Collapse>
    </div>
  );
}
