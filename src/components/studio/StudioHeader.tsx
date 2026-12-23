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
  IconArrowLeft,
  IconArrowForwardUp,
  IconChevronDown,
  IconDotsVertical,
  IconDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconListDetails,
  IconMail,
} from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import { downloadText } from "@/lib/export/download";
import { isBlankWorkspace, serializeBackup } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { ColorSchemeMenuItem, ColorSchemeToggle } from "./ColorSchemeToggle";
import { hasLetter } from "./letter/letter-actions";
import { printPreview } from "./print";
import { ResumeMenu } from "./resumes/ResumeMenu";
import { useAnalysis } from "./suggest/analysis";
import { setUi, showPane, useStudioUi, type Pane } from "./studio-ui";
import { currentWorkspace, useProfile, useResume } from "./workspace";

const downloadBackup = () =>
  downloadText("resumelah-backup.json", serializeBackup(currentWorkspace()));

function ExportItems() {
  const inLetter = useStudioUi((state) => state.mode === "letter");
  const written = useResume(hasLetter);
  const blank = useWorkspaceStore((state) => isBlankWorkspace(state.workspace!));
  return (
    <>
      <Menu.Label>Export</Menu.Label>
      <Menu.Item
        leftSection={<IconFileTypePdf size={16} />}
        disabled={inLetter ? !written : blank}
        onClick={printPreview}
      >
        {inLetter ? "Cover letter as PDF" : "PDF"}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconInfoCircle size={16} />}
        onClick={() => setUi({ dialog: "pdf-tips" })}
      >
        Tips for a clean PDF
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
          data={[
            ...MODES,
            { value: "check", label: <CheckLabel /> },
            { value: "letter", label: "Letter" },
          ]}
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
            <Menu.Item leftSection={<IconMail size={16} />} onClick={() => showPane("letter")}>
              Cover letter
            </Menu.Item>
            <Menu.Divider />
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
  const inLetter = useStudioUi((state) => state.mode === "letter");
  if (inLetter) {
    return (
      <div className="rl-pane-tabs">
        <ActionIcon
          variant="default"
          className="rl-touch"
          aria-label="Back to the resume"
          onClick={() => showPane("write")}
        >
          <IconArrowLeft size={18} />
        </ActionIcon>
        <SegmentedControl
          fullWidth
          className="rl-pane-switch"
          aria-label="View"
          value={pane}
          onChange={(value) => showPane(value as Pane)}
          data={[
            { value: "letter", label: "Letter" },
            { value: "preview", label: "Preview" },
          ]}
        />
      </div>
    );
  }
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
