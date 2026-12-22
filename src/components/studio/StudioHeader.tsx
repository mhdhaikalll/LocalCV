"use client";

import Link from "next/link";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  SegmentedControl,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconChevronDown,
  IconDotsVertical,
  IconDownload,
  IconFileTypePdf,
  IconListDetails,
} from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import { ColorSchemeMenuItem, ColorSchemeToggle } from "@/components/editor/ColorSchemeToggle";
import { printResume } from "@/lib/export/print-resume";
import { serializeBackup } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { ResumeMenu } from "./resumes/ResumeMenu";
import { useAnalysis } from "./suggest/analysis";
import { setUi, showPane, useStudioUi, type Pane } from "./studio-ui";
import { currentWorkspace, useProfile } from "./workspace";

function downloadBackup() {
  const file = new Blob([serializeBackup(currentWorkspace())], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "resumelah-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

const downloadPdf = () => printResume(currentWorkspace().profile.contact.name);

function ExportItems() {
  return (
    <>
      <Menu.Item leftSection={<IconFileTypePdf size={16} />} onClick={downloadPdf}>
        PDF
      </Menu.Item>
      <Menu.Item leftSection={<IconDownload size={16} />} onClick={downloadBackup}>
        Backup of everything (JSON)
      </Menu.Item>
    </>
  );
}

function SaveState() {
  const save = useWorkspaceStore((state) => state.save);
  const failed = save.status === "error" || save.status === "conflict";
  const text = { saved: "Saved", saving: "Saving…", error: "Not saved", conflict: "Not saved" }[
    save.status
  ];
  return (
    <span className="rl-save-status" role="status">
      {failed ? (
        <IconAlertTriangle size={14} color="var(--mantine-color-red-6)" aria-hidden />
      ) : (
        <span className="rl-save-status-dot" data-busy={save.status === "saving" || undefined} aria-hidden />
      )}
      <span className="rl-save-text" data-failed={failed || undefined}>
        {text}
      </span>
    </span>
  );
}

/** The score in the tab says there is something to look at, and updates as it is fixed. */
function CheckLabel() {
  const score = useAnalysis((state) => state.check?.score);
  return <>Check{score === undefined ? "" : ` ${score}`}</>;
}

const MODES = [
  { value: "write", label: "Write" },
  { value: "tailor", label: "Tailor" },
  { value: "design", label: "Design" },
];

export function StudioHeader() {
  const undo = useWorkspaceStore((state) => state.undo);
  const redo = useWorkspaceStore((state) => state.redo);
  const canUndo = useWorkspaceStore((state) => state.past.length > 0);
  const canRedo = useWorkspaceStore((state) => state.future.length > 0);
  const mode = useStudioUi((state) => state.mode);
  const named = useProfile((profile) => profile.contact.name.trim() !== "");

  return (
    <header className="rl-studio-header">
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        <Link href="/" className="rl-brand" aria-label="ResumeLah home">
          <LogoMark />
        </Link>
        <ResumeMenu />
        <SaveState />
      </Group>
      <Box visibleFrom="md">
        <SegmentedControl
          aria-label="Mode"
          value={mode}
          onChange={(value) => showPane(value as Pane)}
          data={[...MODES, { value: "check", label: <CheckLabel /> }]}
        />
      </Box>
      <Group gap={2} wrap="nowrap">
        <Tooltip label="Undo (Ctrl/Cmd+Z)" withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            className="rl-touch"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={undo}
          >
            <IconArrowBackUp size={18} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Redo (Ctrl/Cmd+Shift+Z)" withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            className="rl-touch"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={redo}
          >
            <IconArrowForwardUp size={18} />
          </ActionIcon>
        </Tooltip>
        <Box visibleFrom="md">
          <ColorSchemeToggle />
        </Box>
        <Menu position="bottom-end" withinPortal width={250}>
          <Menu.Target>
            <Button
              visibleFrom="md"
              size="sm"
              ml="xs"
              variant={named ? "filled" : "default"}
              rightSection={<IconChevronDown size={14} />}
            >
              Export
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            <ExportItems />
          </Menu.Dropdown>
        </Menu>
        <Menu position="bottom-end" withinPortal width={250}>
          <Menu.Target>
            <ActionIcon
              hiddenFrom="md"
              variant="subtle"
              color="gray"
              className="rl-touch"
              aria-label="Export and more"
            >
              <IconDotsVertical size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Export</Menu.Label>
            <ExportItems />
            <Menu.Divider />
            <ColorSchemeMenuItem />
          </Menu.Dropdown>
        </Menu>
      </Group>
    </header>
  );
}

/** Phones and narrow windows: one pane at a time, the outline in a sheet. */
export function PaneTabs() {
  const pane = useStudioUi((state) => state.pane);
  return (
    <div className="rl-pane-tabs">
      <ActionIcon
        variant="default"
        className="rl-touch"
        aria-label="Sections"
        onClick={() => setUi({ outlineOpen: true })}
      >
        <IconListDetails size={18} />
      </ActionIcon>
      <SegmentedControl
        fullWidth
        className="rl-pane-switch"
        aria-label="View"
        value={pane}
        onChange={(value) => showPane(value as Pane)}
        data={[
          ...MODES,
          { value: "check", label: "Check" },
          { value: "preview", label: "Preview" },
        ]}
      />
    </div>
  );
}
