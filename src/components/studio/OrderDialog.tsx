"use client";

import { useMemo, useState } from "react";
import { Button, Group, Modal, Select, SimpleGrid, Stack, Text } from "@mantine/core";
import {
  applyPack,
  DISCIPLINE_PACKS,
  FIELD_ORDER,
  packFor,
  proposePack,
  suggestStage,
} from "@/lib/disciplines";
import type { DisciplineId, Stage } from "@/lib/model";
import { STAGES } from "./stages";
import { announce } from "./studio-ui";
import { TrackSelect } from "./TrackSelect";
import { act, useProfile, useResume } from "./workspace";

function Proposal({ onClose }: { onClose: () => void }) {
  const profile = useProfile((current) => current);
  const resume = useResume((current) => current);
  const [discipline, setDiscipline] = useState<DisciplineId>(resume.discipline);
  const [track, setTrack] = useState(resume.track);
  // "General" is where everyone starts, so nothing has been chosen yet.
  const [stage, setStage] = useState<Stage>(
    resume.discipline === "general" ? suggestStage(profile).stage : resume.stage,
  );
  const proposal = useMemo(
    () => proposePack(profile, resume, { discipline, track, stage }),
    [profile, resume, discipline, track, stage],
  );
  const pack = packFor({ discipline, track });
  const oldTitles = new Set(proposal.before.map((row) => row.title));

  return (
    <Stack gap="md">
      <SimpleGrid cols={1} spacing="sm">
        <Select
          label="Field"
          allowDeselect={false}
          data={FIELD_ORDER.map((id) => ({ value: id, label: DISCIPLINE_PACKS[id].label }))}
          value={discipline}
          onChange={(value) => {
            if (!value || value === discipline) return;
            setDiscipline(value as DisciplineId);
            setTrack(undefined);
          }}
        />
        <TrackSelect discipline={discipline} value={track} onChange={setTrack} />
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
            act((ws, resumeId) => applyPack(ws, resumeId, { discipline, track, stage }));
            announce("Order applied", "undo");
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
