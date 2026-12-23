"use client";

import { Button, Group, List, Modal, Stack, Text } from "@mantine/core";
import { printPreview } from "../print";
import { setUi, useStudioUi } from "../studio-ui";

export function PdfTips() {
  const opened = useStudioUi((state) => state.dialog === "pdf-tips");
  const close = () => setUi({ dialog: null });
  return (
    <Modal opened={opened} onClose={close} title="Saving a clean PDF" centered>
      <Stack gap="md">
        <Text size="sm">Your browser makes the PDF, in its print window:</Text>
        <List size="sm" spacing="xs">
          <List.Item>Choose “Save as PDF” as the printer or destination.</List.Item>
          <List.Item>Leave the paper size, margins and scale as they are. They are already set.</List.Item>
          <List.Item>Turn on “Background graphics” if a colour is missing.</List.Item>
          <List.Item>On an iPhone, choose Print, then share the preview and save it to Files.</List.Item>
          <List.Item>Open the PDF and select some text. If you can, software can read it too.</List.Item>
        </List>
        <Group justify="flex-end">
          <Button
            onClick={() => {
              close();
              printPreview();
            }}
          >
            Open the print window
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
