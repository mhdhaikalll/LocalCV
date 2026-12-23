"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Radio, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconFilePlus, IconFileText } from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import type { DisciplineId, Stage } from "@/lib/model";
import { ColorSchemeToggle } from "../ColorSchemeToggle";
import { STAGES } from "../stages";
import { useResume } from "../workspace";
import { openExample, startBlank } from "./begin";
import { ImportFile } from "./ImportFile";

const FIELD_NOTES: Record<DisciplineId, string> = {
  it: "Skills and projects up front",
  hr: "Headcount, systems and compliance",
  accounting: "Qualifications first",
  general: "The usual order",
};
const FIELD_ORDER: DisciplineId[] = ["it", "hr", "accounting", "general"];

/** Asked once, before there is anything to edit. Both answers can be changed later. */
export function FirstRun() {
  const resume = useResume((current) => current);
  const [discipline, setDiscipline] = useState<DisciplineId>(resume.discipline);
  const [stage, setStage] = useState<Stage>(resume.stage);
  const field = { discipline, stage };
  return (
    <div className="rl-first-run">
      <header className="rl-studio-header">
        <Link href="/" className="rl-brand" aria-label="ResumeLah home">
          <LogoMark />
        </Link>
        <ColorSchemeToggle />
      </header>
      <main>
        <Stack gap="xl">
          <div>
            <Title order={1} size="h2">
              Start your resume
            </Title>
            <Text c="dimmed" mt={4}>
              Fields order a resume differently. Choose yours and the sections are set out for it.
            </Text>
          </div>
          <Radio.Group
            label="What kind of work is it for?"
            value={discipline}
            onChange={(value) => setDiscipline(value as DisciplineId)}
          >
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs" mt="xs">
              {FIELD_ORDER.map((id) => (
                <Radio.Card key={id} value={id} className="rl-choice" aria-label={DISCIPLINE_PACKS[id].label}>
                  <Radio.Indicator />
                  <span className="rl-item-names">
                    <Text component="span" size="sm" fw={600}>
                      {DISCIPLINE_PACKS[id].label}
                    </Text>
                    <Text component="span" size="xs" c="dimmed">
                      {FIELD_NOTES[id]}
                    </Text>
                  </span>
                </Radio.Card>
              ))}
            </SimpleGrid>
          </Radio.Group>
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
                onClick={() => startBlank(field)}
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
      </main>
    </div>
  );
}
