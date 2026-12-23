import { Button, Text } from "@mantine/core";
import { IconAlertTriangle, IconCircleCheck, IconCircleDashed } from "@tabler/icons-react";

/** One check: what was looked at and, when it did not pass, what to do. */
export function CheckRow({
  label,
  advice,
  detail,
  score,
  onGo,
}: {
  label: string;
  advice: string;
  detail?: string;
  /** 0 to 1. */
  score: number;
  onGo?: () => void;
}) {
  const passed = score >= 1;
  return (
    <li className="rl-check" data-passed={passed || undefined}>
      {passed ? (
        <IconCircleCheck size={18} aria-label="Passed" role="img" />
      ) : score > 0 ? (
        <IconCircleDashed size={18} aria-label="Partly there" role="img" />
      ) : (
        <IconAlertTriangle size={18} aria-label="Needs work" role="img" />
      )}
      <div className="rl-check-text">
        <Text size="sm" fw={passed ? 400 : 600}>
          {label}
          {detail ? (
            <Text component="span" size="xs" c="dimmed">
              {" "}
              · {detail}
            </Text>
          ) : null}
        </Text>
        {passed ? null : (
          <Text size="xs" c="dimmed">
            {advice}
          </Text>
        )}
      </div>
      {!passed && onGo ? (
        <Button
          size="compact-sm"
          variant="subtle"
          className="rl-touch-row"
          aria-label={`Go to: ${label}`}
          onClick={onGo}
        >
          Go to it
        </Button>
      ) : null}
    </li>
  );
}
