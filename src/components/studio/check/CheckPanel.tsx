"use client";

import { useState } from "react";
import { Alert, Stack, Text, Title } from "@mantine/core";
import type { Layer } from "@/components/brand/layers";
import type { CheckGroup, CheckItem } from "@/lib/check";
import type { Suggestion, SuggestionCategory } from "@/lib/suggestions";
import { packFor } from "@/lib/disciplines";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { useAnalysis } from "../suggest/analysis";
import { ReviewHelp } from "../ai/AiHelp";
import { goTo } from "../suggest/actions";
import { SuggestionList } from "../suggest/SuggestionList";
import { useResume } from "../workspace";
import { CheckRow } from "./CheckRow";

const GROUPS: [CheckGroup, string][] = [
  ["job", "This job"],
  ["content", "Content"],
  ["writing", "Writing"],
  ["layout", "Layout"],
];

const GROUP_LAYERS: Record<CheckGroup, Layer> = {
  job: "corn",
  content: "pandan",
  writing: "telang",
  layout: "ubi",
  field: "jingga",
};

/** The score as layers: each part of the check, filled as far as it has got. */
function Meter({ groups, items }: { groups: readonly [CheckGroup, string][]; items: CheckItem[] }) {
  return (
    <dl className="rl-meter">
      {groups.map(([group, label]) => {
        const own = items.filter((item) => item.group === group);
        const weight = own.reduce((sum, item) => sum + item.weight, 0);
        if (!weight) return null;
        const share = own.reduce((sum, item) => sum + item.weight * item.score, 0) / weight;
        return (
          <div key={group} data-layer={GROUP_LAYERS[group]}>
            <dt>{label}</dt>
            <dd>
              <span className="rl-meter-bar" aria-hidden>
                <span style={{ transform: `scaleX(${share})` }} />
              </span>
              {Math.round(share * 100)}%
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

const CATEGORIES: [SuggestionCategory, string][] = [
  ["risk", "Check before you send"],
  ["keywords", "For this job"],
  ["impact", "Impact"],
  ["wording", "Wording"],
  ["length", "Length"],
  ["structure", "Structure"],
];

const INTRO_KEY = "rl.check-intro-seen";

/** Only for people who know the score of the editor before this one. */
function Intro() {
  const [seen, setSeen] = useState(() => {
    if (!useWorkspaceStore.getState().hasPreviousEditorData()) return true;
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
  const { target, ...check } = item;
  return <CheckRow {...check} onGo={target ? () => goTo(target) : undefined} />;
}

export function CheckPanel() {
  const check = useAnalysis((state) => state.check);
  const suggestions = useAnalysis((state) => state.suggestions);
  const pack = useResume(packFor);
  if (!check) return null;
  const groups: [CheckGroup, string][] = [
    ...GROUPS,
    ["field", `For ${pack.label}`],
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
            <p className="rl-score">
              <strong>{check.score}</strong> out of 100
            </p>
            <Meter groups={groups} items={check.items} />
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
                {group === "field" && pack.id === "general" ? (
                  <Text size="xs" c="dimmed" mt={6}>
                    For checks made for your field, choose it under Suggested order, below your
                    sections.
                  </Text>
                ) : null}
              </section>
            );
          })}
          {CATEGORIES.map(([category, label]) => {
            const list = byCategory.get(category);
            return list ? <SuggestionList key={category} title={label} suggestions={list} /> : null;
          })}
          <ReviewHelp />
          {suggestions.length === 0 ? (
            <Text size="sm">No suggestions left. Read it once more, then send it.</Text>
          ) : null}
        </Stack>
      </div>
    </>
  );
}
