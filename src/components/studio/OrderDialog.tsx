"use client";

import { useMemo, useState } from "react";
import { Button, Group, Modal, Select, SimpleGrid, Stack, Text } from "@mantine/core";
import { applyPack, DISCIPLINE_PACKS, proposePack, suggestStage } from "@/lib/disciplines";
import type { DisciplineId, Stage } from "@/lib/model";
import { announce } from "./studio-ui";
import { act, useProfile, useResume } from "./workspace";

const STAGES: { value: Stage; label: string }[] = [
  { value: "entry", label: "Student or fresh graduate" },
  { value: "mid", label: "Some years of experience" },
  { value: "senior", label: "Senior or lead" },
];

function Proposal({ onClose }: { onClose: () => void }) {
  const profile = useProfile((current) => current);
  const resume = useResume((current) => current);
  const [discipline, setDiscipline] = useState<DisciplineId>(resume.discipline);
  // "General" is where everyone starts, so nothing has been chosen yet.
  const [stage, setStage] = useState<Stage>(
    resume.discipline === "general" ? suggestStage(profile).stage : resume.stage,
  );
  const proposal = useMemo(
    () => proposePack(profile, resume, discipline, stage),
    [profile, resume, discipline, stage],
  );
  const pack = DISCIPLINE_PACKS[discipline];
  const oldTitles = new Set(proposal.before.map((row) => row.title));

  return (
    <Stack gap="md">
      <SimpleGrid cols={1} spacing="sm">
        <Select
          label="Field"
          allowDeselect={false}
          data={Object.values(DISCIPLINE_PACKS).map(({ id, label }) => ({ value: id, label }))}
          value={discipline}
          onChange={(value) => value && setDiscipline(value as DisciplineId)}
        />
        <Select
          label="Career stage"
          allowDeselect={false}
          data={STAGES}
          value={stage}
          onChange={(value) => value && setStage(value as Stage)}
        />
      </SimpleGrid>
      {proposal.changesOutline ? (
        <ol className="rl-order-preview" aria-label="Suggested order">
          {proposal.after
            .filter((row) => row.visible)
            .map((row, i) => (
              <li key={row.sectionId ?? `new-${i}`}>
                <Text component="span" size="sm" fw={600}>
                  {row.title}
                </Text>
                {row.sectionId === undefined ? (
                  <Text component="span" size="xs" c="dimmed">
                    {" "}
                    new, empty until you fill it
                  </Text>
                ) : oldTitles.has(row.title) ? null : (
                  <Text component="span" size="xs" c="dimmed">
                    {" "}
                    renamed
                  </Text>
                )}
              </li>
            ))}
        </ol>
      ) : (
        <Text size="sm">Your resume already follows this order.</Text>
      )}
      <Text size="xs" c="dimmed">
        {pack.reviewed
          ? "Nothing you wrote is removed."
          : "A suggested order, not yet checked by someone who works in the field. Nothing you wrote is removed."}
      </Text>
      <Group justify="flex-end" gap="xs">
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            act((ws, resumeId) => applyPack(ws, resumeId, discipline, stage));
            announce("Order applied");
            onClose();
          }}
        >
          {proposal.changesOutline ? "Apply order" : "Save field"}
        </Button>
      </Group>
    </Stack>
  );
}

/** Sections and their order for a field and career stage, shown before applying. */
export function OrderDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} title="Suggested order" centered>
      {opened ? <Proposal onClose={onClose} /> : null}
    </Modal>
  );
}
