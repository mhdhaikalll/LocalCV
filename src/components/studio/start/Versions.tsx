"use client";

import { useEffect, useState } from "react";
import { Button, Loader, Modal, Stack, Text } from "@mantine/core";
import type { SnapshotInfo } from "@/lib/store/workspace-storage";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, setUi, useStudioUi } from "../studio-ui";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Snapshots, newest first. `onOpen` says what choosing one does. */
export function VersionList({
  empty,
  onOpen,
}: {
  empty: string;
  onOpen: (id: number) => Promise<boolean>;
}) {
  const [versions, setVersions] = useState<SnapshotInfo[] | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  useEffect(() => {
    void useWorkspaceStore.getState().listSnapshots().then(setVersions);
  }, []);

  if (!versions) return <Loader size="sm" aria-label="Loading earlier versions" />;
  if (!versions.length) return <Text size="sm">{empty}</Text>;
  return (
    <ul className="rl-versions">
      {versions.map(({ id, reason, createdAt }) => (
        <li key={id}>
          <div>
            <Text size="sm" fw={600}>
              {reason}
            </Text>
            <Text size="xs" c={failed === id ? "red" : "dimmed"} role={failed === id ? "alert" : undefined}>
              {failed === id ? "This one could not be opened." : when(createdAt)}
            </Text>
          </div>
          <Button
            size="compact-sm"
            variant="default"
            className="rl-touch-row"
            aria-label={`Go back to: ${reason}, ${when(createdAt)}`}
            onClick={async () => {
              if (!(await onOpen(id))) setFailed(id);
            }}
          >
            Go back
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function VersionsDialog() {
  const opened = useStudioUi((state) => state.dialog === "versions");
  const close = () => setUi({ dialog: null });
  const open = async (id: number) => {
    const done = await useWorkspaceStore.getState().restoreSnapshot(id);
    if (!done) return false;
    close();
    setUi({ target: { sectionId: "contact" }, open: {}, notice: null });
    announce("Earlier version opened. Undo takes you back.");
    return true;
  };
  return (
    <Modal opened={opened} onClose={close} title="Earlier versions" centered>
      {opened ? (
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            A copy is kept in this browser before every import and every other big change, up to 20.
            Going back replaces all your resumes, and keeps a copy of what you have now.
          </Text>
          <VersionList empty="There are none yet." onOpen={open} />
        </Stack>
      ) : null}
    </Modal>
  );
}
