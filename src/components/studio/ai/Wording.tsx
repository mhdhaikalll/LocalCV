"use client";

import { useState, type ReactNode } from "react";
import { Button, Group, Text } from "@mantine/core";
import { RichTextView } from "@/components/resume/RichTextView";
import { fromPlain, toPlain, type RichText } from "@/lib/model";
import { lostFigures, type Claim } from "@/lib/suggestions";

function marked(text: string, claims: readonly Claim[]): ReactNode[] {
  let at = 0;
  const parts: ReactNode[] = [];
  for (const { start, end } of claims) {
    parts.push(text.slice(at, start), <mark key={start}>{text.slice(start, end)}</mark>);
    at = end;
  }
  return [...parts, text.slice(at)];
}

function explain(claims: readonly Claim[]): string {
  const words = (list: readonly Claim[]) => [...new Set(list.map(({ text }) => `“${text}”`))].join(", ");
  const elsewhere = claims.filter((claim) => claim.elsewhere);
  const nowhere = claims.filter((claim) => !claim.elsewhere);
  return [
    nowhere.length ? `Contains a claim we could not find in your profile: ${words(nowhere)}.` : "",
    elsewhere.length ? `You wrote ${words(elsewhere)} somewhere else, but not here.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * One wording to choose. When the guard found something the user never said,
 * using it takes a second click that asks whether it is true.
 */
export function Wording({
  text,
  claims = [],
  original,
  useLabel,
  onUse,
  children,
}: {
  text: RichText | string;
  claims?: readonly Claim[];
  /** What it replaces, to point out a figure that got lost. */
  original?: string;
  /** Read out, to tell the options apart. */
  useLabel: string;
  onUse?: () => void;
  children?: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const rich = typeof text === "string" ? fromPlain(text) : text;
  const lost = original ? lostFigures(original, toPlain(rich)) : [];
  return (
    <div className="rl-wording">
      <Text component="div" size="sm" className="rl-quote">
        {claims.length ? marked(toPlain(rich), claims) : <RichTextView text={rich} inert />}
      </Text>
      {claims.length ? (
        <Text size="xs" className="rl-claim-note">
          {explain(claims)}
        </Text>
      ) : null}
      {lost.length ? (
        <Text size="xs" className="rl-claim-note">
          Leaves out {lost.map((figure) => `“${figure}”`).join(", ")}.
        </Text>
      ) : null}
      {onUse || children ? (
        <Group gap={4} mt={4}>
          {onUse && !asking ? (
            <Button
              size="compact-sm"
              variant={claims.length ? "default" : "light"}
              className="rl-touch-row"
              aria-label={useLabel}
              onClick={() => (claims.length ? setAsking(true) : onUse())}
            >
              {claims.length ? "Use it anyway" : "Use this"}
            </Button>
          ) : null}
          {onUse && asking ? (
            <>
              <Text size="xs" fw={600}>
                Is that true, and could you explain it in an interview?
              </Text>
              <Button size="compact-sm" className="rl-touch-row" autoFocus onClick={onUse}>
                Yes, use it
              </Button>
              <Button
                size="compact-sm"
                variant="default"
                className="rl-touch-row"
                onClick={() => setAsking(false)}
              >
                No
              </Button>
            </>
          ) : null}
          {children}
        </Group>
      ) : null}
    </div>
  );
}
