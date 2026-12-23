"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button, Group, Loader, Text } from "@mantine/core";
import { IconSparkles } from "@tabler/icons-react";
import { registerFocus } from "../studio-ui";
import { aiFocusKey, askAi, closeJob, useAi, useAiJob, type AiJob } from "./ai-store";

/**
 * Where an answer appears: waiting, what went wrong, or what came back. Draws
 * nothing until something was asked here.
 */
export function AiAnswer({
  place,
  label,
  empty,
  note = "Written by AI. Check that every word is true.",
  children,
}: {
  place: string;
  /** Names the area for screen readers. */
  label: string;
  /** Said when the AI had nothing usable. */
  empty: string;
  /** Said above an answer. */
  note?: string;
  children: (outcome: NonNullable<AiJob["outcome"]>) => ReactNode;
}) {
  const job = useAiJob(place);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => registerFocus(aiFocusKey(place), () => ref.current?.focus()), [place]);
  if (!job) return null;
  const { status, outcome, problem, request, prepare } = job;
  const hasAnswer = Boolean(outcome && (outcome.suggestions.length || outcome.letter?.length || outcome.impression));
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={label} className="rl-ai" data-status={status}>
      <div className="rl-ai-head">
        <IconSparkles size={15} aria-hidden />
        {status === "running" ? (
          <Text size="xs" className="rl-ai-status">
            Waiting for the AI <Loader size={12} type="dots" aria-hidden />
          </Text>
        ) : status === "failed" ? (
          <Text size="xs" className="rl-ai-status">
            {problem}
          </Text>
        ) : (
          <Text size="xs" className="rl-ai-status">
            {hasAnswer ? note : empty}
          </Text>
        )}
        {status === "running" ? (
          <Button size="compact-xs" variant="default" className="rl-touch-row" onClick={() => closeJob(place)}>
            Cancel
          </Button>
        ) : null}
      </div>
      {hasAnswer ? children(outcome!) : null}
      {status === "running" ? null : (
        <Group gap={4} mt={6}>
          <Button size="compact-xs" variant="subtle" className="rl-touch-row" onClick={() => askAi(place, prepare)}>
            Try again
          </Button>
          {request ? (
            <Button
              size="compact-xs"
              variant="subtle"
              color="gray"
              className="rl-touch-row"
              onClick={() => useAi.setState({ viewing: request })}
            >
              What was sent
            </Button>
          ) : null}
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            className="rl-touch-row"
            onClick={() => closeJob(place)}
          >
            Close
          </Button>
        </Group>
      )}
    </div>
  );
}
