"use client";

import { Button, Group, List, Modal, Stack, Text } from "@mantine/core";
import { printPreview } from "../print";
import { setUi, useStudioUi } from "../studio-ui";

export function PdfTips() {
  const opened = useStudioUi((state) => state.dialog === "pdf-tips");
  const close = () => setUi({ dialog: null });
  return (
    <Modal opened={opened} onClose={close} title="PDF or Word?" centered>
      <Stack gap="md">
        <Text size="sm">
          Send a PDF unless you are asked for something else. It looks the same everywhere. A Word
          file can be edited, by you or a recruiter.
        </Text>
        <Text size="sm" fw={600}>
          For a clean PDF
        </Text>
        <List listStyleType="disc" size="sm" spacing="xs">
          <List.Item>Your browser makes it, in its print window. Choose “Save as PDF” as the printer or destination.</List.Item>
          <List.Item>Leave the paper size, margins and scale as they are. They are already set.</List.Item>
          <List.Item>Turn on “Background graphics” if a colour is missing.</List.Item>
          <List.Item>On an iPhone, choose Print, then share the preview and save it to Files.</List.Item>
          <List.Item>Open the PDF and select some text. If you can, software can read it too.</List.Item>
        </List>
        <Text size="sm" fw={600}>
          Before you send a Word file
        </Text>
        <List listStyleType="disc" size="sm" spacing="xs">
          <List.Item>Open it and look at the page breaks. Word sets them itself, so they can differ from the preview.</List.Item>
          <List.Item>Inter and Helvetica become Arial, which more computers have.</List.Item>
          <List.Item>Contact icons and the line of the Timeline template are left out.</List.Item>
          <List.Item>Changes you make in Word stay in that file. They do not come back here.</List.Item>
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
