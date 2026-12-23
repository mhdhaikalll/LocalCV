"use client";

import { useState } from "react";
import { Badge, Button, Group, Menu, Modal, Stack, Text, TextInput } from "@mantine/core";
import {
  IconArchive,
  IconArchiveOff,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconHelpCircle,
  IconHistory,
  IconPencil,
  IconTargetArrow,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";
import { packFor } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { Resume } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, setUi } from "../studio-ui";
import { startTour } from "../tour/Tour";
import { act, currentWorkspace, useResume } from "../workspace";

const open = (id: string) => useWorkspaceStore.getState().setActiveResume(id);

function duplicate(resume: Resume) {
  const name = `${resume.name} (copy)`;
  act((ws, resumeId) => {
    const id = model.createTailoredResume(ws, resumeId, {
      name,
      ...(resume.target ? { target: resume.target } : {}),
    });
    if (id && resume.coverLetter) model.updateResume(ws, id, { coverLetter: resume.coverLetter });
  });
  announce(`${name} created`, "show");
}

function setArchived(resume: Resume, archived: boolean) {
  act((ws) => {
    model.updateResume(ws, resume.id, { archived });
    if (archived) ws.activeResumeId = ws.resumes.find(({ kind }) => kind === "base")!.id;
    else ws.activeResumeId = resume.id;
  });
  announce(`${resume.name} ${archived ? "archived" : "restored"}`, "undo");
}

function RenameForm({ resume, onClose }: { resume: Resume; onClose: () => void }) {
  const [name, setName] = useState(resume.name);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        act((ws) => model.updateResume(ws, resume.id, { name: name.trim() }));
        onClose();
      }}
    >
      <Stack gap="md">
        <TextInput
          label="Name"
          description="Only you see this."
          data-autofocus
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            Rename
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

/** Switch resume, start one for a job, and look after the open one. */
export function ResumeMenu() {
  const resume = useResume((current) => current);
  const resumes = useWorkspaceStore((state) => state.workspace!.resumes);
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const close = () => setDialog(null);
  const current = resumes.filter((other) => !other.archived);
  const archived = resumes.filter((other) => other.archived);
  const tailored = resume.kind === "tailored";

  const remove = () => {
    const { name, id } = resume;
    act((ws) => model.deleteResume(ws, id));
    announce(`${name} deleted`, "undo");
    close();
  };

  return (
    <>
      <Menu position="bottom-start" withinPortal width={290}>
        <Menu.Target>
          <Button
            variant="subtle"
            color="gray"
            className="rl-resume-button"
            rightSection={<IconChevronDown size={14} />}
            aria-label={`Resume: ${resume.name}. Switch or manage`}
          >
            <span className="rl-item-names">
              <Text component="span" size="sm" fw={600} truncate>
                {resume.name}
              </Text>
              <Text component="span" size="xs" c="dimmed" truncate visibleFrom="xs">
                {tailored ? "Tailored" : packFor(resume).label}
              </Text>
            </span>
          </Button>
        </Menu.Target>
        <Menu.Dropdown className="rl-resume-list">
          <Menu.Label>Your resumes</Menu.Label>
          {current.map((other) => (
            <Menu.Item
              key={other.id}
              aria-current={other.id === resume.id ? "true" : undefined}
              leftSection={
                <IconCheck size={16} style={{ opacity: other.id === resume.id ? 1 : 0 }} />
              }
              rightSection={
                other.kind === "base" ? (
                  <Badge size="xs" variant="light" color="gray">
                    Main
                  </Badge>
                ) : null
              }
              onClick={() => open(other.id)}
            >
              {other.name}
            </Menu.Item>
          ))}
          <Menu.Item
            leftSection={<IconTargetArrow size={16} />}
            onClick={() => setUi({ jobDialog: "new" })}
          >
            Tailor for a job…
          </Menu.Item>
          <Menu.Divider />
          <Menu.Label>This resume</Menu.Label>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => setDialog("rename")}>
            Rename
          </Menu.Item>
          <Menu.Item leftSection={<IconCopy size={16} />} onClick={() => duplicate(resume)}>
            Duplicate
          </Menu.Item>
          {tailored ? (
            <>
              <Menu.Item
                leftSection={<IconArchive size={16} />}
                onClick={() => setArchived(resume, true)}
              >
                Archive
              </Menu.Item>
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={() => setDialog("delete")}
              >
                Delete resume
              </Menu.Item>
            </>
          ) : null}
          <Menu.Divider />
          <Menu.Item leftSection={<IconUpload size={16} />} onClick={() => setUi({ dialog: "import" })}>
            Import a resume or backup
          </Menu.Item>
          <Menu.Item
            leftSection={<IconHistory size={16} />}
            onClick={() => setUi({ dialog: "versions" })}
          >
            Earlier versions
          </Menu.Item>
          <Menu.Item leftSection={<IconHelpCircle size={16} />} onClick={startTour}>
            Show me around
          </Menu.Item>
          {archived.length ? (
            <>
              <Menu.Divider />
              <Menu.Label>Archived</Menu.Label>
              {archived.map((other) => (
                <Menu.Item
                  key={other.id}
                  leftSection={<IconArchiveOff size={16} />}
                  aria-label={`Restore ${other.name}`}
                  onClick={() => setArchived(other, false)}
                >
                  {other.name}
                </Menu.Item>
              ))}
            </>
          ) : null}
        </Menu.Dropdown>
      </Menu>
      <Modal opened={dialog === "rename"} onClose={close} title="Rename resume" centered>
        {dialog === "rename" ? <RenameForm resume={resume} onClose={close} /> : null}
      </Modal>
      <Modal opened={dialog === "delete"} onClose={close} title="Delete this resume?" centered>
        <Stack gap="md">
          <Text size="sm">
            {resume.name}, with its wording, job post and cover letter, will be deleted. Your{" "}
            {currentWorkspace().resumes.length > 2 ? "other resumes are" : "main resume is"} not
            affected. You can undo this until you close the tab.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button color="red" onClick={remove} data-autofocus>
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
