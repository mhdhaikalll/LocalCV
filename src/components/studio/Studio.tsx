"use client";

import { useEffect, type ComponentType } from "react";
import {
  Alert,
  Button,
  Drawer,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  Title,
  VisuallyHidden,
} from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import * as model from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { startAi } from "./ai/ai-store";
import { AiConsent } from "./ai/AiConsent";
import { CheckPanel } from "./check/CheckPanel";
import { DesignPanel } from "./design/DesignPanel";
import { ContactEditor } from "./editors/ContactEditor";
import { SectionEditor } from "./editors/SectionEditor";
import { Outline } from "./Outline";
import { Preview } from "./Preview";
import { LetterPanel } from "./letter/LetterPanel";
import { LetterPreview } from "./letter/LetterPreview";
import { JobDialog } from "./resumes/JobDialog";
import { FirstRun } from "./start/FirstRun";
import { ImportDialog } from "./start/ImportFile";
import { ImportReview } from "./start/ImportReview";
import { Notices } from "./start/Notices";
import { PdfTips } from "./start/PdfTips";
import { Unreadable } from "./start/Unreadable";
import { VersionsDialog } from "./start/Versions";
import { PaneTabs, StudioHeader } from "./StudioHeader";
import { announce, registerFocus, setUi, useStudioUi, type Mode } from "./studio-ui";
import { startAnalysis } from "./suggest/analysis";
import { TailorPanel } from "./tailor/TailorPanel";
import { act, useSection } from "./workspace";

function SaveProblem() {
  const save = useWorkspaceStore((state) => state.save);
  const { retrySave, resolveConflict } = useWorkspaceStore.getState();
  if (save.status === "conflict") {
    return (
      <Alert color="yellow" radius={0} icon={<IconAlertTriangle size={18} />} role="alert">
        <div className="rl-alert-row">
          <Text size="sm">
            This resume was changed in another tab. Choose which version to keep. A copy of the
            other is saved.
          </Text>
          <Group gap="xs">
            <Button size="compact-sm" variant="default" onClick={() => void resolveConflict("reload")}>
              Load the other tab&apos;s
            </Button>
            <Button size="compact-sm" onClick={() => void resolveConflict("overwrite")}>
              Keep this one
            </Button>
          </Group>
        </div>
      </Alert>
    );
  }
  if (save.status === "error") {
    return (
      <Alert color="red" radius={0} icon={<IconAlertTriangle size={18} />} role="alert">
        <div className="rl-alert-row">
          <Text size="sm">
            Your changes are not being saved in this browser. Export a backup before closing this
            tab.
          </Text>
          <Button size="compact-sm" variant="default" onClick={() => void retrySave()}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }
  return null;
}

/** Deleting reaches every resume, so say which ones and offer hiding instead. */
function DeleteDialog() {
  const deleting = useStudioUi((state) => state.deleting);
  const workspace = useWorkspaceStore((state) => state.workspace!);
  const close = () => setUi({ deleting: null });
  const others = deleting
    ? model.resumesShowing(workspace, deleting.id).filter((r) => r.id !== workspace.activeResumeId)
    : [];
  const isSection =
    deleting !== null && workspace.profile.sections.some((section) => section.id === deleting.id);

  const hide = () => {
    if (!deleting) return;
    act((ws, resumeId) =>
      isSection
        ? model.updatePlacement(ws, resumeId, deleting.id, { visible: false })
        : model.setHidden(ws, resumeId, deleting.id, true),
    );
    announce(`${deleting.label} hidden in this resume`);
    close();
  };
  const remove = () => {
    if (!deleting) return;
    act((ws) => model.deleteForever(ws, deleting.id));
    announce(`${deleting.label} deleted`);
    close();
  };

  return (
    <Modal opened={deleting !== null} onClose={close} title="Delete this?" centered>
      <Stack gap="md">
        <Text size="sm" style={{ overflowWrap: "anywhere" }}>
          {deleting?.label} will be deleted
          {others.length
            ? `, also from ${others.map((resume) => resume.name).join(", ")}.`
            : "."}{" "}
          You can undo this until you close the tab. To leave it out of this resume only, hide it
          instead.
        </Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={hide}>
            Hide instead
          </Button>
          <Button color="red" onClick={remove} data-autofocus>
            Delete
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function WritePane() {
  const sectionId = useStudioUi((state) => state.target.sectionId);
  const section = useSection(sectionId);
  // Undo can remove the section that is open; contact is always there.
  if (section) return <SectionEditor key={section.id} section={section} />;
  return (
    <>
      <div className="rl-section-bar">
        <Title order={2} className="rl-pane-heading">
          Contact
        </Title>
      </div>
      <div className="rl-section-body">
        <ContactEditor />
      </div>
    </>
  );
}

function PageReadout() {
  const plan = useStudioUi((state) => state.plan);
  if (!plan) return null;
  const { pageCount, lastPageFill, oversized } = plan;
  return (
    <div className="rl-page-readout">
      <Text size="xs" fw={600} role="status">
        {pageCount === 1
          ? `1 page, ${lastPageFill}% full`
          : `${pageCount} pages, last one ${lastPageFill}% full`}
      </Text>
      {oversized.length ? (
        <Text size="xs" c="red">
          One item is longer than a page. Split it into shorter ones.
        </Text>
      ) : pageCount > 1 && lastPageFill < 15 ? (
        <Text size="xs" c="dimmed">
          The last page is nearly empty. Smaller margins or spacing may remove it.
        </Text>
      ) : null}
    </div>
  );
}

/** Ctrl/Cmd+Z outside a text field, where the browser's own undo applies. */
function useUndoKeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || target?.closest("input, textarea, select")) return;
      event.preventDefault();
      const { undo, redo } = useWorkspaceStore.getState();
      if (key === "y" || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

const PANES: Record<Mode, { label: string; Pane: ComponentType }> = {
  write: { label: "Edit", Pane: WritePane },
  tailor: { label: "Tailor", Pane: TailorPanel },
  design: { label: "Design", Pane: DesignPanel },
  check: { label: "Check", Pane: CheckPanel },
  letter: { label: "Cover letter", Pane: LetterPanel },
};

function Workspace() {
  const mode = useStudioUi((state) => state.mode);
  const pane = useStudioUi((state) => state.pane);
  const outlineOpen = useStudioUi((state) => state.outlineOpen);
  const { Pane: ModePane } = PANES[mode];
  const announcement = useStudioUi((state) => state.announcement);
  useUndoKeys();
  useEffect(startAnalysis, []);
  useEffect(startAi, []);

  return (
    <div className="rl-studio" data-pane={pane} data-mode={mode}>
      <VisuallyHidden component="h1">Resume editor</VisuallyHidden>
      <StudioHeader />
      <SaveProblem />
      <Notices />
      <PaneTabs />
      <main className="rl-studio-panes">
        {mode === "letter" ? null : (
          <div className="rl-outline-pane">
            <Outline />
          </div>
        )}
        <section
          // Each mode starts at its own top.
          key={mode}
          ref={(element) =>
            element ? registerFocus("pane", () => element.focus()) : undefined
          }
          tabIndex={-1}
          className="rl-edit-pane"
          aria-label={PANES[mode].label}
        >
          <ModePane />
        </section>
        <section className="rl-preview-pane" aria-label="Preview">
          {mode === "letter" ? (
            <LetterPreview />
          ) : (
            <>
              <Preview />
              <PageReadout />
            </>
          )}
        </section>
      </main>
      <Drawer
        opened={outlineOpen}
        onClose={() => setUi({ outlineOpen: false })}
        title="Sections"
        position="left"
        size="min(88vw, 340px)"
      >
        {outlineOpen ? <Outline /> : null}
      </Drawer>
      <DeleteDialog />
      <JobDialog />
      <ImportDialog />
      <VersionsDialog />
      <PdfTips />
      <AiConsent />
      <p id="rl-move-help" hidden>
        Drag, or press Alt with the up or down arrow, to move it.
      </p>
      <VisuallyHidden role="status" aria-live="polite" data-testid="announcer">
        {announcement}
      </VisuallyHidden>
    </div>
  );
}

export function Studio() {
  const status = useWorkspaceStore((state) => state.status);
  const blank = useWorkspaceStore(
    (state) => state.workspace !== null && model.isBlankWorkspace(state.workspace),
  );
  const started = useStudioUi((state) => state.started);
  // Emptying the resume while working on it must not bring the first screen back.
  useEffect(() => {
    if (status !== "ready" || blank) return;
    setUi({ started: true });
    // This browser has the only copy, so ask it not to clear that by itself.
    void navigator.storage?.persist?.().catch(() => {});
  }, [status, blank]);
  useEffect(() => {
    void useWorkspaceStore.getState().init();
  }, []);

  if (status === "ready") {
    return (
      <>
        {blank && !started ? <FirstRun /> : <Workspace />}
        <ImportReview />
      </>
    );
  }
  return (
    <main className="rl-studio-message">
      {status === "loading" ? <Loader aria-label="Opening your resume" /> : <Unreadable />}
    </main>
  );
}
