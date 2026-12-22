"use client";

import { ActionIcon, Button, Text } from "@mantine/core";
import { IconBulb, IconX } from "@tabler/icons-react";
import { accept, dismiss } from "./actions";
import { useAnalysis } from "./analysis";

/**
 * The first suggestion for a line or entry, right below it. The next one takes
 * its place once it is dealt with, so a line never carries a stack of advice.
 */
export function Advice({ id, fallback }: { id: string; fallback: string }) {
  const suggestion = useAnalysis((state) => state.byPlace[id]?.[0]);
  if (!suggestion) return null;
  const { title, reason, question, operation } = suggestion;
  return (
    <div className="rl-advice" role="note" aria-label="Suggestion" data-risk={suggestion.category === "risk" || undefined}>
      <IconBulb size={15} aria-hidden />
      <Text size="xs" className="rl-advice-text">
        <strong>{title}.</strong> {question ?? reason}
      </Text>
      {operation && !question ? (
        <Button
          size="compact-xs"
          variant="light"
          className="rl-touch-row"
          aria-label={`Apply: ${title}`}
          onClick={() => accept(suggestion, fallback)}
        >
          Apply
        </Button>
      ) : null}
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        className="rl-advice-close"
        aria-label={`Dismiss: ${title}`}
        onClick={() => dismiss(suggestion, fallback)}
      >
        <IconX size={14} />
      </ActionIcon>
    </div>
  );
}
