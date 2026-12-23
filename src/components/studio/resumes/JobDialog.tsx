"use client";

import { useState } from "react";
import { Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";
import { vocabularyFor } from "@/lib/disciplines";
import { parseJobPost } from "@/lib/matching";
import * as model from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { useAiOn } from "../ai/ai-store";
import { announce, setUi, showPane, useStudioUi } from "../studio-ui";
import { act, currentResume } from "../workspace";

export function resumeNameFor(jobTitle: string, company: string): string {
  const title = jobTitle.trim();
  const at = company.trim();
  if (title && at) return `${title} at ${at}`;
  return title || at || "Tailored resume";
}

function JobForm({ editing, onClose }: { editing: boolean; onClose: () => void }) {
  const [open] = useState(currentResume);
  const aiOn = useAiOn();
  const resumes = useWorkspaceStore((state) => state.workspace!.resumes);
  const [fromId, setFromId] = useState(open.id);
  const [target, setTarget] = useState<model.Target>(
    (editing && open.target) || { company: "", jobTitle: "", description: "" },
  );
  const change = (patch: Partial<model.Target>) => setTarget((now) => ({ ...now, ...patch }));
  const ready = Boolean(target.jobTitle.trim() || target.description.trim());

  const save = () => {
    if (editing) {
      act((ws, resumeId) => model.updateResume(ws, resumeId, { target }));
      announce("Job post saved", "show");
    } else {
      const name = resumeNameFor(target.jobTitle, target.company);
      act((ws) => model.createTailoredResume(ws, fromId, { name, target }));
      announce(`${name} created`, "show");
    }
    showPane("tailor");
    onClose();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) save();
      }}
    >
      <Stack gap="md">
        {editing ? null : (
          <Text size="sm" c="dimmed">
            Makes a copy you can change for one job. Your other resumes stay as they are.
          </Text>
        )}
        <Textarea
          label="Job post"
          description={
            aiOn
              ? "Paste the whole post. It is read in this browser, and sent only if you ask the AI for help."
              : "Paste the whole post. It is read in this browser and not sent anywhere."
          }
          autosize
          minRows={7}
          maxRows={12}
          data-autofocus
          value={target.description}
          onChange={(event) => change({ description: event.currentTarget.value })}
          onBlur={() => {
            if (target.jobTitle.trim() || !target.description.trim()) return;
            change({ jobTitle: parseJobPost(target.description, vocabularyFor(open.discipline)).title });
          }}
        />
        <TextInput
          label="Job title"
          value={target.jobTitle}
          onChange={(event) => change({ jobTitle: event.currentTarget.value })}
        />
        <TextInput
          label="Company"
          value={target.company}
          onChange={(event) => change({ company: event.currentTarget.value })}
        />
        {!editing && resumes.length > 1 ? (
          <Select
            label="Start from"
            allowDeselect={false}
            data={resumes
              .filter((resume) => !resume.archived)
              .map((resume) => ({ value: resume.id, label: resume.name }))}
            value={fromId}
            onChange={(value) => value && setFromId(value)}
          />
        ) : null}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            {editing ? "Save" : "Create resume"}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function JobDialog() {
  const mode = useStudioUi((state) => state.jobDialog);
  const close = () => setUi({ jobDialog: null });
  return (
    <Modal
      opened={mode !== null}
      onClose={close}
      title={mode === "edit" ? "Job post" : "Tailor for a job"}
      size="lg"
    >
      {mode ? <JobForm editing={mode === "edit"} onClose={close} /> : null}
    </Modal>
  );
}
