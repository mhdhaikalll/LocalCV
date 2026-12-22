"use client";

import { useState } from "react";
import { Alert, Button, Progress, Stack, Text, Title } from "@mantine/core";
import { IconAlertTriangle, IconCircleCheck, IconCircleDashed } from "@tabler/icons-react";
import type { CheckGroup, CheckItem } from "@/lib/check";
import type { Suggestion, SuggestionCategory } from "@/lib/suggestions";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import { useAnalysis } from "../suggest/analysis";
import { goTo } from "../suggest/actions";
import { SuggestionList } from "../suggest/SuggestionList";
import { useResume } from "../workspace";

const GROUPS: [CheckGroup, string][] = [
  ["job", "This job"],
  ["content", "Content"],
  ["writing", "Writing"],
  ["layout", "Layout"],
];

const CATEGORIES: [SuggestionCategory, string][] = [
  ["risk", "Check before you send"],
  ["keywords", "For this job"],
  ["impact", "Impact"],
  ["wording", "Wording"],
  ["length", "Length"],
  ["structure", "Structure"],
];

const INTRO_KEY = "rl.check-intro-seen";

function Intro() {
  const [seen, setSeen] = useState(() => {
    try {
      return window.localStorage.getItem(INTRO_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (seen) return null;
  return (
    <Alert
      color="gray"
      variant="light"
      withCloseButton
      closeButtonLabel="Got it"
      onClose={() => {
        setSeen(true);
        try {
          window.localStorage.setItem(INTRO_KEY, "1");
        } catch {
          // Shown again next time, which does no harm.
        }
      }}
    >
      <Text size="sm">
        This score is stricter than the one in the previous editor, so expect a lower number. It
        looks at what your field cares about, and every point can be earned.
      </Text>
    </Alert>
  );
}

function Item({ item }: { item: CheckItem }) {
  const passed = item.score >= 1;
  const { target } = item;
  return (
    <li className="rl-check" data-passed={passed || undefined}>
      {passed ? (
        <IconCircleCheck size={18} aria-label="Passed" role="img" />
      ) : item.score > 0 ? (
        <IconCircleDashed size={18} aria-label="Partly there" role="img" />
      ) : (
        <IconAlertTriangle size={18} aria-label="Needs work" role="img" />
      )}
      <div className="rl-check-text">
        <Text size="sm" fw={passed ? 400 : 600}>
          {item.label}
          {item.detail ? (
            <Text component="span" size="xs" c="dimmed">
              {" "}
              · {item.detail}
            </Text>
          ) : null}
        </Text>
        {passed ? null : (
          <Text size="xs" c="dimmed">
            {item.advice}
          </Text>
        )}
      </div>
      {!passed && target ? (
        <Button
          size="compact-sm"
          variant="subtle"
          className="rl-touch-row"
          aria-label={`Go to: ${item.label}`}
          onClick={() => goTo(target)}
        >
          Go to it
        </Button>
      ) : null}
    </li>
  );
}

export function CheckPanel() {
  const check = useAnalysis((state) => state.check);
  const suggestions = useAnalysis((state) => state.suggestions);
  const discipline = useResume((resume) => resume.discipline);
  if (!check) return null;
  const groups: [CheckGroup, string][] = [
    ...GROUPS,
    ["field", `For ${DISCIPLINE_PACKS[discipline].label}`],
  ];
  const byCategory = new Map<SuggestionCategory, Suggestion[]>();
  for (const suggestion of suggestions) {
    const list = byCategory.get(suggestion.category) ?? [];
    list.push(suggestion);
    byCategory.set(suggestion.category, list);
  }

  return (
    <>
      <div className="rl-section-bar">
        <Title order={2} className="rl-pane-heading">
          Resume check
        </Title>
      </div>
      <div className="rl-section-body">
        <Stack gap="lg">
          <Intro />
          <div>
            <Text fw={700} size="xl" component="p">
              {check.score} out of 100
            </Text>
            <Progress value={check.score} aria-label="Resume check score" mt={6} mb={6} />
            <Text size="xs" c="dimmed">
              A guide to what readers in your field look for. It does not copy any company&apos;s
              application system.
            </Text>
          </div>
          {groups.map(([group, label]) => {
            // What needs work comes first.
            const items = check.items
              .filter((item) => item.group === group)
              .sort((a, b) => Number(a.score >= 1) - Number(b.score >= 1));
            if (!items.length) return null;
            return (
              <section key={group}>
                <h3 className="rl-panel-label">{label}</h3>
                <ul className="rl-checks">
                  {items.map((item) => (
                    <Item key={item.id} item={item} />
                  ))}
                </ul>
                {group === "field" && discipline === "general" ? (
                  <Text size="xs" c="dimmed" mt={6}>
                    For checks made for IT, HR or accounting, choose your field under Suggested
                    order, below your sections.
                  </Text>
                ) : null}
              </section>
            );
          })}
          {CATEGORIES.map(([category, label]) => {
            const list = byCategory.get(category);
            return list ? <SuggestionList key={category} title={label} suggestions={list} /> : null;
          })}
          {suggestions.length === 0 ? (
            <Text size="sm">No suggestions left. Read it once more, then send it.</Text>
          ) : null}
        </Stack>
      </div>
    </>
  );
}
