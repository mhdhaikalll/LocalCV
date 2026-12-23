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
  IconFileTypeDocx,
  IconFileTypePdf,
  IconInfoCircle,
  IconFileText,
  IconListCheck,
  IconMail,
  IconPalette,
  IconPencil,
  IconTargetArrow,
  IconWifiOff,
  type Icon,
} from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import { downloadText } from "@/lib/export/download";
import { isBlankWorkspace, serializeBackup } from "@/lib/model";
import { useOnline } from "@/lib/use-online";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { ColorSchemeMenuItem, ColorSchemeToggle } from "./ColorSchemeToggle";
import { hasLetter } from "./letter/letter-actions";
import { printPreview } from "./print";
import { ResumeMenu } from "./resumes/ResumeMenu";
import { useAnalysis } from "./suggest/analysis";
import { setUi, showPane, useStudioUi, type Pane } from "./studio-ui";
import { saveAsWord } from "./word";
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
        leftSection={<IconFileTypeDocx size={16} />}
        disabled={inLetter ? !written : blank}
        onClick={() => void saveAsWord()}
      >
        {inLetter ? "Cover letter as Word" : "Word"}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconInfoCircle size={16} />}
        onClick={() => setUi({ dialog: "pdf-tips" })}
      >
        About PDF and Word files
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

const MODES: { value: Pane; label: string; icon: Icon }[] = [
  { value: "write", label: "Write", icon: IconPencil },
  { value: "tailor", label: "Tailor", icon: IconTargetArrow },
  { value: "design", label: "Design", icon: IconPalette },
];

function OfflineMark() {
  if (useOnline()) return null;
  return (
    <Tooltip label="You can keep working. Everything still saves in this browser." withArrow>
      <span className="rl-offline" role="status">
        <IconWifiOff size={15} aria-hidden />
        Offline
      </span>
    </Tooltip>
  );
}

const tab = (value: Pane, label: string, TabIcon: Icon) => ({
  value,
  label: (
    <span className="rl-tab">
      <TabIcon size={22} stroke={1.75} aria-hidden />
      {label}
    </span>
  ),
});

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
        <OfflineMark />
      </Group>
      <Box visibleFrom="md">
        <SegmentedControl
          aria-label="Mode"
          value={mode}
          onChange={(value) => showPane(value as Pane)}
          data={[
            ...MODES.map(({ value, label }) => ({ value, label })),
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
              visibleFrom="sm"
              data-tour="export"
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
            <Box hiddenFrom="sm">
              <ExportItems />
              <Menu.Divider />
            </Box>
            <ColorSchemeMenuItem />
          </Menu.Dropdown>
        </Menu>
      </Group>
    </header>
  );
}

/** Phones and narrow windows: one pane at a time, switched within reach of a thumb. */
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
          data={[tab("letter", "Letter", IconMail), tab("preview", "Preview", IconFileText)]}
        />
      </div>
    );
  }
  return (
    <div className="rl-pane-tabs">
      <SegmentedControl
        fullWidth
        className="rl-pane-switch"
        aria-label="View"
        value={pane}
        onChange={(value) => showPane(value as Pane)}
        data={[
          ...MODES.map(({ value, label, icon }) => tab(value, label, icon)),
          tab("check", "Check", IconListCheck),
          tab("preview", "Preview", IconFileText),
        ]}
      />
    </div>
  );
}
