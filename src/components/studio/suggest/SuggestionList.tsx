"use client";

import { useEffect, useRef } from "react";
import { Button, Group, Text } from "@mantine/core";
import { isSettled, type Suggestion } from "@/lib/suggestions";
import { RichTextView } from "@/components/resume/RichTextView";
import { registerFocus } from "../studio-ui";
import { accept, acceptAll, dismiss, goTo } from "./actions";

function Row({ suggestion, fallback }: { suggestion: Suggestion; fallback: string }) {
  const { title, reason, question, operation, target, basedOn } = suggestion;
  const wording = operation?.op === "replaceText" ? operation.options : [];
  return (
    <li className="rl-suggestion">
      <Text size="sm" fw={600}>
        {title}
      </Text>
      <Text size="xs" c="dimmed">
        {question ? `${reason} ${question}` : reason}
      </Text>
      {basedOn && !wording.length ? (
        <Text size="xs" className="rl-quote" lineClamp={2}>
          {basedOn}
        </Text>
      ) : null}
      {wording.map((text, i) => (
        <Text key={i} component="div" size="xs" className="rl-quote">
          <RichTextView text={text} inert />
        </Text>
      ))}
      <Group gap={4} mt={6}>
        {operation && wording.length < 2 ? (
          <Button
            size="compact-sm"
            variant="light"
            className="rl-touch-row"
            aria-label={question ? `Yes, add it: ${title}` : `Accept: ${title}`}
            onClick={() => accept(suggestion, fallback)}
          >
            {question ? "Yes, add it" : "Accept"}
          </Button>
        ) : null}
        {wording.length > 1
          ? wording.map((_, i) => (
              <Button
                key={i}
                size="compact-sm"
                variant="light"
                className="rl-touch-row"
                onClick={() => accept(suggestion, fallback, i)}
              >
                Use {i + 1}
              </Button>
            ))
          : null}
        {target ? (
          <Button
            size="compact-sm"
            variant="subtle"
            color="gray"
            className="rl-touch-row"
            aria-label={`Go to: ${title}`}
            onClick={() => goTo(target)}
          >
            Go to it
          </Button>
        ) : null}
        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          className="rl-touch-row"
          aria-label={`Reject: ${title}`}
          onClick={() => dismiss(suggestion, fallback)}
        >
          {question && operation ? "No" : "Reject"}
        </Button>
      </Group>
    </li>
  );
}

/** Suggestions to review one by one, or accept together where that is safe. */
export function SuggestionList({
  title,
  suggestions,
}: {
  title: string;
  suggestions: readonly Suggestion[];
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const key = `suggestions:${title}`;
  useEffect(() => registerFocus(key, () => ref.current?.focus()), [key]);
  const settled = suggestions.filter(isSettled);
  return (
    <section>
      <div className="rl-list-head">
        <h3 ref={ref} tabIndex={-1} className="rl-panel-label">
          {title} ({suggestions.length})
        </h3>
        {settled.length > 1 ? (
          <Button
            size="compact-sm"
            variant="default"
            className="rl-touch-row"
            onClick={() => acceptAll(settled, key)}
          >
            Accept {settled.length === suggestions.length ? "all" : `these ${settled.length}`}
          </Button>
        ) : null}
      </div>
      <ul className="rl-suggestions">
        {suggestions.map((suggestion) => (
          <Row key={suggestion.id} suggestion={suggestion} fallback={key} />
        ))}
      </ul>
    </section>
  );
}
