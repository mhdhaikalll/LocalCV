"use client";

import { useState } from "react";
import { Button, Group, Stack, Text, Title } from "@mantine/core";
import { downloadText } from "@/lib/export/download";
import { useWorkspaceStore, type RecoverySource } from "@/lib/store/workspace-store";
import { VersionList } from "./Versions";

/** Saved data exists and cannot be read. Nothing is replaced without a copy of it. */
export function Unreadable() {
  const { startFrom, readUnreadable, hasPreviousEditorData } = useWorkspaceStore.getState();
  const [failed, setFailed] = useState(false);
  const [previous] = useState(hasPreviousEditorData);
  const start = async (source: RecoverySource) => {
    const done = await startFrom(source);
    setFailed(!done);
    return done;
  };
  return (
    <Stack gap="lg" maw={520} w="100%">
      <div>
        <Title order={1} size="h3">
          Your saved resume could not be opened
        </Title>
        <Text mt="xs">
          It may be damaged, or saved by a newer version. It is still in this browser and nothing has
          been changed. Reload the page first, in case that is enough.
        </Text>
      </div>
      <Group gap="xs">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button
          variant="default"
          onClick={async () => {
            const text = await readUnreadable();
            if (text) downloadText("resumelah-unreadable.json", text);
          }}
        >
          Download the saved data
        </Button>
      </Group>
      <div>
        <Title order={2} size="h5" mb="xs">
          Or carry on from something else
        </Title>
        <Text size="sm" c="dimmed" mb="sm">
          The data that cannot be opened is kept under Earlier versions.
        </Text>
        <Stack gap="sm">
          <VersionList
            empty="There are no earlier versions in this browser."
            onOpen={(snapshot) => start({ snapshot })}
          />
          <Group gap="xs">
            {previous ? (
              <Button variant="default" onClick={() => void start("previous-editor")}>
                Use the previous editor&apos;s copy
              </Button>
            ) : null}
            <Button variant="default" onClick={() => void start("blank")}>
              Start a new resume
            </Button>
          </Group>
          {failed ? (
            <Text size="sm" c="red" role="alert">
              That did not work, and nothing was changed. Download the saved data before trying
              anything else.
            </Text>
          ) : null}
        </Stack>
      </div>
    </Stack>
  );
}
