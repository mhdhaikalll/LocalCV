"use client";

import { useState } from "react";
import { Button, Menu, Text, TextInput, UnstyledButton } from "@mantine/core";
import {
  IconArrowLeft,
  IconArrowRight,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { uuid } from "@/lib/uuid";
import * as model from "@/lib/model";
import { moveChild } from "../items";
import { announce, registerFocus, setUi } from "../studio-ui";
import { act, isTailored, useResume } from "../workspace";
import { Field } from "./fields";

type Chip = { id: string; text: string };

/** Skills, languages or interests: short words, each with its own menu. */
export function ChipList({
  parentId,
  items,
  label,
  placeholder,
  focusKey,
  onAdd,
  onRename,
}: {
  parentId: string;
  items: readonly Chip[];
  label: string;
  placeholder: string;
  focusKey?: string;
  onAdd: (chips: Chip[]) => void;
  onRename: (id: string, text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const order = useResume((resume) => resume.selection.order[parentId]);
  const hiddenIds = useResume((resume) => resume.selection.hidden);
  const tailored = useResume(isTailored);
  const shown = model.applyOrder(items, order);
  const known = new Set(items.map((item) => item.text.trim().toLowerCase()));

  const add = () => {
    const names = draft
      .split(/[,;\n]/)
      .map((name) => name.trim())
      .filter(Boolean);
    const fresh = names.filter((name, i) => {
      const key = name.toLowerCase();
      return !known.has(key) && names.findIndex((other) => other.toLowerCase() === key) === i;
    });
    if (fresh.length) onAdd(fresh.map((text) => ({ id: uuid(), text })));
    if (names.length) {
      announce(fresh.length ? `Added ${fresh.join(", ")}` : "Already in the list");
      setDraft("");
    }
  };

  return (
    <div>
      {shown.length ? (
        <ul className="rl-chips" aria-label={label}>
          {shown.map((chip) => {
            const hidden = hiddenIds.includes(chip.id);
            if (renaming === chip.id) {
              return (
                <li key={chip.id}>
                  <TextInput
                    size="xs"
                    autoFocus
                    aria-label={`Rename ${chip.text}`}
                    defaultValue={chip.text}
                    onBlur={(event) => {
                      const text = event.currentTarget.value.trim();
                      if (text && text !== chip.text) onRename(chip.id, text);
                      setRenaming(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                      if (event.key === "Escape") setRenaming(null);
                    }}
                  />
                </li>
              );
            }
            return (
              <li key={chip.id}>
                <Menu position="bottom-start" withinPortal width={220}>
                  <Menu.Target>
                    <UnstyledButton
                      ref={(element) =>
                        element ? registerFocus(`chip:${chip.id}`, () => element.focus()) : undefined
                      }
                      className="rl-chip"
                      data-hidden={hidden || undefined}
                      aria-label={`${chip.text}${hidden ? ", hidden in this resume" : ""}`}
                      onKeyDown={(event) => {
                        if (!event.altKey) return;
                        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                        event.preventDefault();
                        moveChild(
                          parentId,
                          chip.id,
                          event.key === "ArrowLeft" ? -1 : 1,
                          chip.text,
                          `chip:${chip.id}`,
                        );
                      }}
                    >
                      {chip.text}
                    </UnstyledButton>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      leftSection={<IconPencil size={16} />}
                      onClick={() => setRenaming(chip.id)}
                    >
                      Rename
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconArrowLeft size={16} />}
                      onClick={() => moveChild(parentId, chip.id, -1, chip.text)}
                    >
                      Move earlier
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconArrowRight size={16} />}
                      onClick={() => moveChild(parentId, chip.id, 1, chip.text)}
                    >
                      Move later
                    </Menu.Item>
                    <Menu.Divider />
                    <Menu.Item
                      leftSection={hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                      onClick={() =>
                        act((ws, resumeId) => model.setHidden(ws, resumeId, chip.id, !hidden))
                      }
                    >
                      {hidden ? "Show in this resume" : "Hide in this resume"}
                    </Menu.Item>
                    <Menu.Item
                      color="red"
                      leftSection={<IconTrash size={16} />}
                      onClick={() => setUi({ deleting: { id: chip.id, label: chip.text } })}
                    >
                      {tailored ? "Delete from every resume" : "Delete"}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="rl-add-row">
        <Field
          aria-label={`Add to ${label}`}
          placeholder={placeholder}
          focusKey={focusKey}
          value={draft}
          onText={setDraft}
          enterKeyHint="done"
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
        />
        <Button
          variant="default"
          leftSection={<IconPlus size={15} />}
          disabled={!draft.trim()}
          onClick={add}
        >
          Add
        </Button>
      </div>
      <Text size="xs" c="dimmed" mt={4}>
        Separate several with commas.
      </Text>
    </div>
  );
}
