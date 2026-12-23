"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button, Radio, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconFilePlus, IconFileText } from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import { ROLE_LAYERS } from "@/components/brand/layers";
import { DISCIPLINE_PACKS, FIELD_ORDER, packFor, type PackChoice } from "@/lib/disciplines";
import type { DisciplineId, Stage } from "@/lib/model";
import { useRestack } from "@/lib/use-restack";
import { ColorSchemeToggle } from "../ColorSchemeToggle";
import { STAGES } from "../stages";
import { TrackSelect } from "../TrackSelect";
import { useStudioUi } from "../studio-ui";
import { useResume } from "../workspace";
import { openExample, startBlank } from "./begin";
import { ImportFile } from "./ImportFile";

const FIELD_NOTES: Record<DisciplineId, string> = {
  it: "Skills and projects up front",
  hr: "Headcount, systems and compliance",
  accounting: "Qualifications first",
  marketing: "Results, channels and campaigns",
  engineering: "Registration, projects and standards",
  general: "The usual order",
};

/** The order the answers lead to, re-laid as they change. */
function OrderPreview({ field, name }: { field: PackChoice; name?: string }) {
  const root = useRef<HTMLOListElement>(null);
  const sections = packFor(field).recipes[field.stage];
  useRestack(root, sections.map(({ role, title }) => `${role}:${title}`).join(), {
    duration: 420,
    pull: 24,
  });
  return (
    <aside className="rl-first-order" aria-label="Your sections, in this order">
      <ol ref={root}>
        <li data-layer="santan">{name || "Your name"}</li>
        {sections.map(({ role, title, kind }) => (
          <li key={`${role}:${kind}`} data-restack={`${role}:${kind}`} data-layer={ROLE_LAYERS[role]}>
            {title}
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** Asked once, before there is anything to edit. Both answers can be changed later. */
export function FirstRun() {
  const resume = useResume((current) => current);
  // Someone who came to import a file has already said this much.
  const chosen = useStudioUi((state) => state.field);
  const [discipline, setDiscipline] = useState<DisciplineId>(chosen?.discipline ?? resume.discipline);
  const [track, setTrack] = useState(chosen ? chosen.track : resume.track);
  const [stage, setStage] = useState<Stage>(chosen?.stage ?? resume.stage);
  const field = { discipline, track, stage };
  return (
    <div className="rl-first-run">
      <header className="rl-studio-header">
        <Link href="/" className="rl-brand" aria-label="ResumeLah home">
          <LogoMark />
          <span className="rl-wordmark">ResumeLah</span>
        </Link>
        <ColorSchemeToggle />
      </header>
      <main>
        <Stack gap="xl">
          <div>
            <Title order={1} className="rl-first-title">
              Start your resume
            </Title>
            <Text c="dimmed" mt={6} size="lg">
              Fields order a resume differently. Choose yours and the sections are set out for it.
              You can change all of this later.
            </Text>
          </div>
          <Radio.Group
            label="What kind of work is it for?"
            value={discipline}
            onChange={(value) => {
              setDiscipline(value as DisciplineId);
              setTrack(undefined);
            }}
          >
            <SimpleGrid cols={2} spacing="xs" mt="xs">
              {FIELD_ORDER.map((id) => (
                <Radio.Card key={id} value={id} className="rl-choice" aria-label={DISCIPLINE_PACKS[id].label}>
                  <Radio.Indicator />
                  <span className="rl-item-names">
                    <Text component="span" size="sm" fw={600}>
                      {DISCIPLINE_PACKS[id].label}
                    </Text>
                    <Text component="span" size="xs" c="dimmed" visibleFrom="xs">
                      {FIELD_NOTES[id]}
                    </Text>
                  </span>
                </Radio.Card>
              ))}
            </SimpleGrid>
          </Radio.Group>
          <TrackSelect discipline={discipline} value={track} onChange={setTrack} />
          <Radio.Group
            label="Where are you in your career?"
            value={stage}
            onChange={(value) => setStage(value as Stage)}
          >
            <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="xs" mt="xs">
              {STAGES.map(({ value, label }) => (
                <Radio.Card key={value} value={value} className="rl-choice" aria-label={label}>
                  <Radio.Indicator />
                  <Text component="span" size="sm" fw={600}>
                    {label}
                  </Text>
                </Radio.Card>
              ))}
            </SimpleGrid>
          </Radio.Group>
          <div>
            <Text size="sm" fw={600} mb="xs">
              How do you want to begin?
            </Text>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs" mb="xs">
              <Button
                size="md"
                leftSection={<IconFilePlus size={18} />}
                onClick={() => startBlank(field, chosen?.name)}
              >
                Start blank
              </Button>
              <Button
                size="md"
                variant="default"
                leftSection={<IconFileText size={18} />}
                onClick={() => openExample(field)}
              >
                See an example
              </Button>
            </SimpleGrid>
            <ImportFile field={field}>Or bring in a resume you have</ImportFile>
          </div>
          <Text size="xs" c="dimmed">
            Your resume is saved in this browser only. There is no account, so download a backup
            before you clear your browser or change computers.
          </Text>
        </Stack>
        <OrderPreview field={field} name={chosen?.name} />
      </main>
    </div>
  );
}
