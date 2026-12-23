"use client";

import { useRef, useState } from "react";
import { Alert, Button, Group, Modal, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconUpload } from "@tabler/icons-react";
import { IMPORT_ACCEPT, readImportFile } from "@/lib/import/import-file";
import type { PackChoice } from "@/lib/disciplines";
import { isBlankWorkspace, type Workspace } from "@/lib/model";
import { isExample } from "@/lib/examples";
import { setUi, useStudioUi } from "../studio-ui";
import { currentResume, currentWorkspace } from "../workspace";
import { openImported } from "./begin";

interface Backup {
  name: string;
  workspace: Workspace;
}

const finish = ({ workspace, name }: Backup) =>
  openImported(workspace, name, ["Everything in the backup is here."]);

/**
 * Choose or drop a file. What it replaces is confirmed first, unless there is
 * nothing to lose.
 */
export function ImportFile({
  field,
  children,
}: {
  /** For the first-run screen, where the field is chosen beside it. */
  field?: PackChoice;
  children?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [state, setState] = useState<
    { status: "idle" } | { status: "reading" } | { status: "error"; message: string } | { status: "confirm"; read: Backup }
  >({ status: "idle" });

  const take = async (file: File | undefined) => {
    if (!file) return;
    setState({ status: "reading" });
    try {
      const read = await readImportFile(file);
      const workspace = currentWorkspace();
      const replaces = isBlankWorkspace(workspace) || isExample(workspace) ? 0 : workspace.resumes.length;
      if (!read.exact) {
        const { discipline, track, stage, design } = currentResume();
        setState({ status: "idle" });
        setUi({
          dialog: null,
          review: {
            fileName: file.name,
            found: read.found,
            warnings: read.warnings,
            settings: { ...(field ?? { discipline, track, stage }), design },
            replaces,
          },
        });
        return;
      }
      const backup = { workspace: read.workspace, name: file.name };
      if (replaces) setState({ status: "confirm", read: backup });
      else await finish(backup);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setState({
        status: "error",
        message: message || "This file could not be read. Nothing was changed.",
      });
    }
  };

  if (state.status === "confirm") {
    const count = currentWorkspace().resumes.length;
    return (
      <Stack gap="md">
        <Text size="sm" style={{ overflowWrap: "anywhere" }}>
          {state.read.name} will replace{" "}
          {count === 1 ? "your resume" : `everything here: your main resume and ${count - 1} tailored`}
          . A copy of what you have now goes to Earlier versions, and you can undo it.
        </Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={() => setState({ status: "idle" })}>
            Cancel
          </Button>
          <Button data-autofocus onClick={() => void finish(state.read)}>
            Replace
          </Button>
        </Group>
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      <UnstyledButton
        className="dropzone"
        data-active={over || undefined}
        disabled={state.status === "reading"}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void take(event.dataTransfer.files[0]);
        }}
      >
        {state.status === "reading" ? (
          <span className="rl-reading" aria-hidden>
            <span data-layer="rose" />
            <span data-layer="pandan" />
            <span data-layer="corn" />
          </span>
        ) : (
          <span className="dropzone-icon" aria-hidden>
            <IconUpload size={24} />
          </span>
        )}
        <Text size="sm" fw={600} component="span">
          {state.status === "reading" ? "Reading the file…" : (children ?? "Choose a file, or drop it here")}
        </Text>
        <Text size="xs" c="dimmed" component="span">
          PDF, Word (.docx) or a ResumeLah backup (.json). It is read in this browser and not
          uploaded.
        </Text>
      </UnstyledButton>
      <input
        ref={inputRef}
        type="file"
        aria-label="Resume file"
        accept={IMPORT_ACCEPT}
        hidden
        onChange={(event) => {
          void take(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      {state.status === "error" ? (
        <Alert color="red" variant="light" role="alert">
          <Text size="sm" fw={600}>
            {state.message}
          </Text>
          <Text size="sm">Choose another file above, or start blank and paste your text in.</Text>
        </Alert>
      ) : null}
    </Stack>
  );
}

export function ImportDialog() {
  const opened = useStudioUi((state) => state.dialog === "import");
  return (
    <Modal opened={opened} onClose={() => setUi({ dialog: null })} title="Import a resume" centered>
      {opened ? <ImportFile /> : null}
    </Modal>
  );
}
