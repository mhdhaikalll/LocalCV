"use client";

import { useState } from "react";
import { Button, Collapse, Group, List, Modal, Stack, Text } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import type { AnyRequest } from "@/lib/ai/prepare";
import type { AiTask } from "@/lib/ai/tasks";
import { answerConsent, useAi } from "./ai-store";

const WHAT: Record<AiTask, string> = {
  point: "This point, its job title and the lines of the job post it answers",
  questions: "This entry: its title, dates, details and points",
  summary: "Your summary, experience and skills, and what the job post asks for",
  tailor: "This resume, as it is printed, and the job post",
  review: "This resume, as it is printed, and the job post if there is one",
  letter: "The paragraphs of the letter, the job title, the company and what the job post asks for",
};

function Exactly({ request, open: initial }: { request: AnyRequest; open: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div>
      <Button
        variant="subtle"
        color="gray"
        size="compact-sm"
        className="rl-touch-row"
        aria-expanded={open}
        leftSection={<IconChevronRight size={15} style={{ transform: open ? "rotate(90deg)" : undefined }} />}
        onClick={() => setOpen(!open)}
      >
        See exactly what is sent
      </Button>
      <Collapse expanded={open}>
        <pre className="rl-sent" tabIndex={0} aria-label="Exactly what is sent">
          {JSON.stringify(request.body, null, 2)}
        </pre>
      </Collapse>
    </div>
  );
}

function Explanation({ request, sent }: { request: AnyRequest; sent: boolean }) {
  const provider = useAi((state) => state.status.provider) ?? "an AI service";
  return (
    <>
      <Text size="sm">
        {sent ? "This went" : "This goes"} through this site to <b>{provider}</b>, which writes the suggestions.
        ResumeLah does not keep it. What {provider} does with it is up to their terms.
      </Text>
      <List size="sm" spacing={6}>
        <List.Item>
          <b>Sent:</b> {WHAT[request.task]}.
        </List.Item>
        <List.Item>
          <b>Not sent:</b> your name, contact details, photo and references. Where you typed one into a
          sentence, a stand-in such as [NAME_1] is sent instead.
        </List.Item>
        <List.Item>
          <b>Check yourself:</b> anything else you typed is sent as it is, such as the name of a client or
          a colleague.
        </List.Item>
      </List>
      <Exactly request={request} open={sent} />
    </>
  );
}

/** Asked before the first request of a visit, and shown again on request. */
export function AiConsent() {
  const asking = useAi((state) => state.asking);
  const viewing = useAi((state) => state.viewing);
  const closeView = () => useAi.setState({ viewing: null });
  return (
    <>
      <Modal opened={asking !== null} onClose={() => answerConsent(false)} title="Send this to an AI service?" size="lg" centered>
        {asking ? (
          <Stack gap="md">
            <Explanation request={asking.request} sent={false} />
            <Text size="xs" c="dimmed">
              You are asked once for each visit. After that, each AI button sends only what it needs, and
              only when you press it.
            </Text>
            <Group justify="flex-end" gap="xs">
              <Button variant="default" onClick={() => answerConsent(false)}>
                Cancel
              </Button>
              <Button onClick={() => answerConsent(true)} data-autofocus>
                Send it
              </Button>
            </Group>
          </Stack>
        ) : null}
      </Modal>
      <Modal opened={viewing !== null} onClose={closeView} title="What was sent" size="lg" centered>
        {viewing ? (
          <Stack gap="md">
            <Explanation request={viewing} sent />
          </Stack>
        ) : null}
      </Modal>
    </>
  );
}
