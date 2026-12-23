"use client";

import { Alert, Button, Group, Text } from "@mantine/core";
import { IconHelpCircle, IconHistory, IconInfoCircle } from "@tabler/icons-react";
import { BASE_RESUME_NAME, updateResume } from "@/lib/model";
import { EXAMPLE_RESUME_NAME, isExample } from "@/lib/examples";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, setUi, useStudioUi } from "../studio-ui";
import { declineTour, startTour } from "../tour/Tour";
import { act } from "../workspace";
import { startBlank } from "./begin";

/** After an import, until dismissed. */
function ImportNotice() {
  const notice = useStudioUi((state) => state.notice);
  if (!notice) return null;
  const dismiss = () => setUi({ notice: null });
  return (
    <Alert color="brand" radius={0} icon={<IconInfoCircle size={18} />} title={notice.title}>
      <div className="rl-alert-row">
        <div>
          {notice.lines.map((line) => (
            <Text key={line} size="sm">
              {line}
            </Text>
          ))}
        </div>
        <Group gap="xs">
          {notice.undo ? (
            <Button
              size="compact-sm" className="rl-touch-row"
              variant="default"
              onClick={() => {
                useWorkspaceStore.getState().undo();
                dismiss();
                announce("Import undone");
              }}
            >
              {notice.undo}
            </Button>
          ) : null}
          <Button size="compact-sm" className="rl-touch-row" onClick={dismiss}>
            Got it
          </Button>
        </Group>
      </div>
    </Alert>
  );
}

/** Someone else's name must not end up on an application. */
function ExampleNotice() {
  const shown = useWorkspaceStore((state) => isExample(state.workspace!));
  const offered = useStudioUi((state) => state.tour === "offer");
  if (!shown) return null;
  return (
    <Alert color="yellow" radius={0} className="rl-notice" icon={<IconInfoCircle size={18} />}>
      <div className="rl-alert-row">
        <Text size="sm">
          This is an example
          <Text span inherit visibleFrom="sm">
            , about an invented person. Look around and change anything
          </Text>
          .
        </Text>
        <Group gap="xs">
          {offered ? (
            <Button size="compact-sm" className="rl-touch-row" variant="subtle" onClick={startTour}>
              Show me around
            </Button>
          ) : null}
          <Button
            size="compact-sm" className="rl-touch-row"
            variant="default"
            onClick={() => {
              act((ws) => {
                const base = ws.resumes.find(({ name }) => name === EXAMPLE_RESUME_NAME);
                if (base) updateResume(ws, base.id, { name: BASE_RESUME_NAME });
              });
              announce("This is now your resume");
            }}
          >
            Write over it
          </Button>
          <Button size="compact-sm" className="rl-touch-row" onClick={() => startBlank()}>
            Start my own
          </Button>
        </Group>
      </div>
    </Alert>
  );
}

/** One notice at a time: an import or an example has something to say first. */
function TourNotice() {
  const offered = useStudioUi((state) => state.tour === "offer" && !state.notice);
  const example = useWorkspaceStore((state) => isExample(state.workspace!));
  if (!offered || example) return null;
  return (
    <Alert color="brand" radius={0} icon={<IconHelpCircle size={18} />}>
      <div className="rl-alert-row">
        <Text size="sm">
          New here?
          <Text span inherit visibleFrom="sm">
            {" "}
            A quick look shows you where everything is.
          </Text>
        </Text>
        <Group gap="xs">
          <Button size="compact-sm" className="rl-touch-row" variant="default" onClick={declineTour}>
            No thanks
          </Button>
          <Button size="compact-sm" className="rl-touch-row" onClick={startTour}>
            Show me around
          </Button>
        </Group>
      </div>
    </Alert>
  );
}

/** The editor before this one was used again, for example after going back to it. */
function PreviousEditorNotice() {
  const id = useWorkspaceStore((state) => state.previousEditorCopy);
  if (id === null) return null;
  const { dismissPreviousEditorCopy: dismiss, restoreSnapshot } = useWorkspaceStore.getState();
  return (
    <Alert color="yellow" radius={0} icon={<IconHistory size={18} />}>
      <div className="rl-alert-row">
        <Text size="sm">
          The previous editor has a version of your resume that is not in here. Both are kept, and
          you can switch under Earlier versions at any time.
        </Text>
        <Group gap="xs">
          <Button
            size="compact-sm" className="rl-touch-row"
            variant="default"
            onClick={() => {
              void restoreSnapshot(id).then((done) => {
                if (done) dismiss();
                announce(done ? "Opened the previous editor's version" : "It could not be opened");
              });
            }}
          >
            Use that version
          </Button>
          <Button size="compact-sm" className="rl-touch-row" onClick={dismiss}>
            Keep this one
          </Button>
        </Group>
      </div>
    </Alert>
  );
}

export function Notices() {
  return (
    <>
      <PreviousEditorNotice />
      <ImportNotice />
      <ExampleNotice />
      <TourNotice />
    </>
  );
}
