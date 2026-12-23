"use client";

import { useEffect, useRef } from "react";
import { Button, Group, Text } from "@mantine/core";
import { toPlain } from "@/lib/model";
import { isOutdated, isSettled, lostFigures, type Suggestion } from "@/lib/suggestions";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { Wording } from "../ai/Wording";
import { RichTextView } from "@/components/resume/RichTextView";
import { registerFocus } from "../studio-ui";
import { accept, acceptAll, dismiss, goTo } from "./actions";

function Row({ suggestion, fallback }: { suggestion: Suggestion; fallback: string }) {
  const { title, reason, question, operation, target, basedOn, claims = [] } = suggestion;
  // Rules look again after every change. An answer from the AI stays as it was.
  const outdated = useWorkspaceStore((state) =>
    isOutdated(state.workspace!, state.workspace!.activeResumeId, suggestion),
  );
  const wording = operation?.op === "replaceText" ? operation.options : [];
  const lost =
    basedOn && wording.length === 1 && suggestion.source === "ai" ? lostFigures(basedOn, toPlain(wording[0])) : [];
  const flagged = claims.some((list) => list.length > 0);
  return (
    <li className="rl-suggestion">
      <Text size="sm" fw={600}>
        {title}
      </Text>
      <Text size="xs" c="dimmed">
        {question ? `${reason} ${question}` : reason}
      </Text>
      {basedOn && (!wording.length || suggestion.source === "ai") ? (
        <Text size="xs" className="rl-quote" lineClamp={wording.length ? undefined : 2}>
          {basedOn}
        </Text>
      ) : null}
      {outdated ? <Text size="xs">This text has changed since.</Text> : null}
      {flagged && !outdated
        ? wording.map((text, i) => (
            <Wording
              key={i}
              text={text}
              claims={claims[i]}
              original={basedOn}
              useLabel={`Use it: ${title}`}
              onUse={() => accept(suggestion, fallback, i)}
            />
          ))
        : null}
      {flagged || outdated
        ? null
        : wording.map((text, i) => (
            <Text key={i} component="div" size="xs" className="rl-quote rl-quote-new">
              <RichTextView text={text} inert />
            </Text>
          ))}
      {lost.length && !flagged && !outdated ? (
        <Text size="xs" className="rl-claim-note">
          Leaves out {lost.map((figure) => `“${figure}”`).join(", ")}.
        </Text>
      ) : null}
      <Group gap={4} mt={6}>
        {operation && wording.length < 2 && !flagged && !outdated ? (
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
        {wording.length > 1 && !flagged && !outdated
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
