"use client";

import { useEffect, useReducer, useState } from "react";
import { ActionIcon, Button, Group, Popover, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconBold, IconItalic, IconLink, IconUnderline, type Icon } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { webHref } from "@/lib/render/contact";
import { KEEPS_LINE, useActiveLine } from "./active-line";

const MARKS: { name: "bold" | "italic" | "underline"; label: string; keys: string; icon: Icon }[] = [
  { name: "bold", label: "Bold", keys: "Ctrl/Cmd+B", icon: IconBold },
  { name: "italic", label: "Italic", keys: "Ctrl/Cmd+I", icon: IconItalic },
  { name: "underline", label: "Underline", keys: "Ctrl/Cmd+U", icon: IconUnderline },
];

const toggle = (editor: Editor, name: (typeof MARKS)[number]["name"]) => {
  const chain = editor.chain().focus(undefined, { scrollIntoView: false });
  if (name === "bold") chain.toggleBold().run();
  else if (name === "italic") chain.toggleItalic().run();
  else chain.toggleUnderline().run();
};

function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const current = String(editor.getAttributes("link").href ?? "");
  const [address, setAddress] = useState(current.replace(/^mailto:/, ""));
  const [error, setError] = useState<string | null>(null);
  const nothingSelected = editor.state.selection.empty && !current;

  const apply = () => {
    const text = address.trim();
    const href = /^\S+@\S+\.\S+$/.test(text) ? `mailto:${text}` : webHref(text);
    if (!href) {
      setError("Enter a web address, such as github.com/name, or an email.");
      return;
    }
    const chain = editor.chain().extendMarkRange("link");
    if (nothingSelected) {
      chain.insertContent({ type: "text", text, marks: [{ type: "link", attrs: { href } }] }).run();
    } else chain.setLink({ href }).run();
    onDone();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <Stack gap="xs">
        <TextInput
          label="Link address"
          placeholder="github.com/name"
          data-autofocus
          inputMode="url"
          autoComplete="off"
          value={address}
          error={error}
          onChange={(event) => {
            setAddress(event.currentTarget.value);
            setError(null);
          }}
        />
        {nothingSelected ? (
          <Text size="xs" c="dimmed">
            No text is selected, so the address itself will be added.
          </Text>
        ) : null}
        <Group gap="xs" justify="flex-end">
          {current ? (
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              onClick={() => {
                editor.chain().extendMarkRange("link").unsetLink().run();
                onDone();
              }}
            >
              Remove link
            </Button>
          ) : null}
          <Button type="submit" size="compact-sm">
            Apply
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

/** Formatting for whichever line is being edited. */
export function FormatBar() {
  const editor = useActiveLine((state) => state.editor);
  const linking = useActiveLine((state) => state.linking);
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", refresh);
    return () => void editor.off("transaction", refresh);
  }, [editor]);

  const closeLink = () => {
    useActiveLine.setState({ linking: false });
    editor?.view.focus();
  };

  return (
    <Group
      gap={2}
      wrap="nowrap"
      role="toolbar"
      aria-label="Text formatting"
      // Pressing a button must not take focus, and with it the selection, away.
      onMouseDown={(event) => event.preventDefault()}
      {...KEEPS_LINE}
    >
      {MARKS.map(({ name, label, keys, icon: MarkIcon }) => {
        const active = editor?.isActive(name) ?? false;
        return (
          <Tooltip key={name} label={`${label} (${keys})`} withArrow>
            <ActionIcon
              variant={active ? "light" : "subtle"}
              color={active ? "brand" : "gray"}
              className="rl-touch"
              aria-label={label}
              aria-pressed={active}
              disabled={!editor}
              onClick={() => editor && toggle(editor, name)}
            >
              <MarkIcon size={17} />
            </ActionIcon>
          </Tooltip>
        );
      })}
      <Popover
        opened={linking && editor !== null}
        onChange={(opened) => useActiveLine.setState({ linking: opened })}
        onDismiss={() => useActiveLine.setState({ linking: false })}
        position="bottom-start"
        width={280}
        trapFocus
        returnFocus={false}
        withinPortal
      >
        <Popover.Target>
          <Tooltip label="Link (Ctrl/Cmd+K)" withArrow disabled={linking}>
            <ActionIcon
              variant={editor?.isActive("link") ? "light" : "subtle"}
              color={editor?.isActive("link") ? "brand" : "gray"}
              className="rl-touch"
              aria-label="Link"
              disabled={!editor}
              onClick={() => useActiveLine.setState({ linking: !linking })}
            >
              <IconLink size={17} />
            </ActionIcon>
          </Tooltip>
        </Popover.Target>
        <Popover.Dropdown
          {...KEEPS_LINE}
          onMouseDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeLink();
          }}
        >
          {editor ? <LinkForm editor={editor} onDone={closeLink} /> : null}
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
