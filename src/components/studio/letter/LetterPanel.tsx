"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Collapse,
  Group,
  Modal,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  type TextareaProps,
} from "@mantine/core";
import { IconCheck, IconChevronRight, IconCopy, IconPlus, IconTrash } from "@tabler/icons-react";
import { checkLetter, coverLetterToText, findSources, type LetterEmphasis } from "@/lib/cover-letter";
import * as model from "@/lib/model";
import {
  COVER_LETTER_TONES,
  isValidIsoDate,
  MAX_PARAGRAPH_LENGTH,
  MAX_PARAGRAPHS,
  type CoverLetter,
  type CoverLetterTone,
} from "@/lib/schema/cover-letter";
import { LetterHelp } from "../ai/AiHelp";
import { CheckRow } from "../check/CheckRow";
import { Field } from "../editors/fields";
import { announce, changeAndFocus, registerFocus, setUi, useStudioUi } from "../studio-ui";
import { goTo } from "../suggest/actions";
import { currentWorkspace, isTailored, useProfile, useResume } from "../workspace";
import { changeLetter, deleteLetter, hasLetter, letterJob, writeDraft } from "./letter-actions";

const TONES: Record<CoverLetterTone, string> = { direct: "Direct", warm: "Warm", formal: "Formal" };

function LongField({
  focusKey,
  onText,
  ...props
}: Omit<TextareaProps, "onChange"> & { focusKey: string; onText: (text: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => registerFocus(focusKey, () => ref.current?.focus()), [focusKey]);
  return (
    <Textarea ref={ref} autosize {...props} onChange={(event) => onText(event.currentTarget.value)} />
  );
}

/** Which job it is for. A tailored resume already knows. */
function Job() {
  const tailored = useResume(isTailored);
  const resume = useResume((current) => current);
  const { company, jobTitle } = letterJob(resume);
  if (tailored) {
    return (
      <Group justify="space-between" gap="xs">
        <Text size="sm">
          For{" "}
          <b>{[jobTitle, company].filter((part) => part.trim()).join(" at ") || "a job with no name yet"}</b>
        </Text>
        <Button
          size="compact-sm"
          variant="default"
          className="rl-touch-row"
          onClick={() => setUi({ jobDialog: "edit" })}
        >
          Edit job
        </Button>
      </Group>
    );
  }
  return (
    <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
      <TextInput
        label="Job title"
        value={jobTitle}
        onChange={(event) => changeLetter({ jobTitle: event.currentTarget.value }, "job-title")}
      />
      <TextInput
        label="Company"
        value={company}
        onChange={(event) => changeLetter({ company: event.currentTarget.value }, "company")}
      />
    </SimpleGrid>
  );
}

function DraftForm({ again, onDone }: { again?: boolean; onDone?: () => void }) {
  const resume = useResume((current) => current);
  const profile = useProfile((current) => current);
  const [tone, setTone] = useState<CoverLetterTone>(resume.coverLetter?.tone ?? "direct");
  const [emphasis, setEmphasis] = useState<LetterEmphasis>("experience");
  const [empty, setEmpty] = useState(false);
  const hasProject = profile.sections.some(
    (section) =>
      section.role === "projects" &&
      section.kind === "entries" &&
      section.items.some((entry) => entry.points.length > 0),
  );

  const draft = () => {
    let done = false;
    changeAndFocus(() => {
      done = writeDraft({ tone, emphasis });
      if (done) onDone?.();
    });
    setEmpty(!done);
    if (done) announce("Letter drafted from your resume");
  };

  return (
    <Stack gap="md">
      <div>
        <Text size="sm" fw={600} mb={4} id="letter-tone">
          Tone
        </Text>
        <SegmentedControl
          aria-labelledby="letter-tone"
          value={tone}
          onChange={(value) => setTone(value as CoverLetterTone)}
          data={COVER_LETTER_TONES.map((value) => ({ value, label: TONES[value] }))}
        />
      </div>
      {hasProject ? (
        <Checkbox
          label="Mention a project"
          checked={emphasis === "projects"}
          onChange={(event) => setEmphasis(event.currentTarget.checked ? "projects" : "experience")}
        />
      ) : null}
      {empty ? (
        <Text size="sm" role="alert">
          Add a job or a project with at least one point first. The letter is written from those.
        </Text>
      ) : null}
      <Group gap="xs">
        <Button onClick={draft}>{again ? "Replace the letter" : "Draft the letter"}</Button>
        {again ? (
          <Button variant="default" onClick={onDone}>
            Cancel
          </Button>
        ) : (
          <Button
            variant="default"
            onClick={() =>
              changeAndFocus(
                () => changeLetter({ greeting: "Dear Hiring Manager,", paragraphs: [""], tone }),
                "letter:paragraph:0",
              )
            }
          >
            Write it myself
          </Button>
        )}
      </Group>
    </Stack>
  );
}

function Recipient({ letter }: { letter: CoverLetter }) {
  const { recipient } = letter;
  const [open, setOpen] = useState(Boolean(recipient.name || recipient.title || recipient.address));
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(
    () =>
      registerFocus("letter:recipient", () => {
        setOpen(true);
        nameRef.current?.focus();
      }),
    [],
  );
  const change = (patch: Partial<CoverLetter["recipient"]>, merge: string) =>
    changeLetter({ recipient: { ...recipient, ...patch } }, merge);
  return (
    <div>
      <Button
        variant="subtle"
        color="gray"
        size="compact-sm"
        className="rl-touch-row"
        aria-expanded={open}
        leftSection={
          <IconChevronRight size={15} style={{ transform: open ? "rotate(90deg)" : undefined }} />
        }
        onClick={() => setOpen(!open)}
      >
        Who it is for
      </Button>
      <Collapse expanded={open}>
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm" mt="xs">
          <TextInput
            ref={nameRef}
            label="Their name"
            placeholder="Ms Lim Siew Mei"
            value={recipient.name ?? ""}
            onChange={(event) => change({ name: event.currentTarget.value }, "recipient-name")}
          />
          <TextInput
            label="Their position"
            placeholder="Finance Director"
            value={recipient.title ?? ""}
            onChange={(event) => change({ title: event.currentTarget.value }, "recipient-title")}
          />
        </SimpleGrid>
        <Textarea
          mt="sm"
          label="Address"
          autosize
          minRows={2}
          maxRows={4}
          value={recipient.address ?? ""}
          onChange={(event) => change({ address: event.currentTarget.value }, "recipient-address")}
        />
      </Collapse>
    </div>
  );
}

function Paragraphs({ letter, resolved }: { letter: CoverLetter; resolved: model.ResolvedResume }) {
  const { paragraphs } = letter;
  const set = (index: number, text: string) =>
    changeLetter(
      { paragraphs: paragraphs.map((old, i) => (i === index ? text : old)) },
      `paragraph-${index}`,
    );
  const remove = (index: number) => {
    changeAndFocus(
      () => changeLetter({ paragraphs: paragraphs.filter((_, i) => i !== index) }),
      `letter:paragraph:${Math.max(0, index - 1)}`,
    );
    announce(`Paragraph ${index + 1} removed`, "undo");
  };
  return (
    <Stack gap="sm">
      {paragraphs.map((text, i) => {
        const sources = findSources(text, resolved);
        return (
          <div key={i}>
            <LongField
              focusKey={`letter:paragraph:${i}`}
              label={`Paragraph ${i + 1}`}
              minRows={2}
              maxLength={MAX_PARAGRAPH_LENGTH}
              value={text}
              onText={(value) => set(i, value)}
            />
            <Group gap={4} mt={4} justify="space-between" align="flex-start" wrap="nowrap">
              <Text size="xs" c="dimmed" component="div">
                {sources.length ? "From " : null}
                {sources.map((source, n) => (
                  <span key={source.childId}>
                    {n > 0 ? "; " : null}
                    <button type="button" className="rl-text-button" onClick={() => goTo(source)}>
                      {source.label}
                    </button>
                  </span>
                ))}
              </Text>
              {paragraphs.length > 1 ? (
                <Button
                  size="compact-xs"
                  variant="subtle"
                  color="gray"
                  className="rl-touch-row"
                  aria-label={`Remove paragraph ${i + 1}`}
                  style={{ flexShrink: 0 }}
                  onClick={() => remove(i)}
                >
                  Remove
                </Button>
              ) : null}
            </Group>
          </div>
        );
      })}
      {paragraphs.length < MAX_PARAGRAPHS ? (
        <div>
          <Button
            size="compact-sm"
            variant="subtle"
            className="rl-touch-row"
            leftSection={<IconPlus size={15} />}
            onClick={() =>
              changeAndFocus(
                () => changeLetter({ paragraphs: [...paragraphs, ""] }),
                `letter:paragraph:${paragraphs.length}`,
              )
            }
          >
            Add paragraph
          </Button>
        </div>
      ) : null}
    </Stack>
  );
}

function Checks({ letter, resolved }: { letter: CoverLetter; resolved: model.ResolvedResume }) {
  const resume = useResume((current) => current);
  const pages = useStudioUi((state) => state.letterPages);
  const checks = checkLetter(letter, resolved, letterJob(resume), pages ?? undefined);
  const failed = checks.filter((check) => !check.passed);
  return (
    <section>
      <h3 className="rl-panel-label">Before you send it</h3>
      <ul className="rl-checks">
        {[...failed, ...checks.filter((check) => check.passed)].map(({ passed, ...check }) => (
          <CheckRow key={check.id} {...check} score={passed ? 1 : 0} />
        ))}
      </ul>
    </section>
  );
}

/** The job was changed after the letter was written. */
function OutOfDate({ letter, onDraft }: { letter: CoverLetter; onDraft: () => void }) {
  const resume = useResume((current) => current);
  const job = letterJob(resume);
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (same(letter.company, job.company) && same(letter.jobTitle, job.jobTitle)) return null;
  const written = [letter.jobTitle, letter.company].filter((part) => part.trim()).join(" at ");
  return (
    <Alert color="yellow" variant="light">
      <Stack gap="xs">
        <Text size="sm">
          {written ? `This letter was written for ${written}.` : "This letter was written before the job was named."}{" "}
          The job has changed since.
        </Text>
        <Group gap="xs">
          <Button size="compact-sm" onClick={onDraft}>
            Draft it again
          </Button>
          <Button size="compact-sm" variant="default" onClick={() => changeLetter(job)}>
            Keep this letter
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}

function CopyText({ letter }: { letter: CoverLetter }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        coverLetterToText(letter, currentWorkspace().profile.contact.name),
      );
      setState("done");
      announce("Letter copied", "show");
    } catch {
      setState("failed");
      announce("The browser did not allow copying. Select the text in the preview instead.", "show");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <Button
      size="compact-sm"
      variant="default"
      className="rl-touch-row"
      leftSection={state === "done" ? <IconCheck size={15} /> : <IconCopy size={15} />}
      onClick={() => void copy()}
    >
      {{ idle: "Copy text", done: "Copied", failed: "Could not copy" }[state]}
    </Button>
  );
}

function Editor({ letter }: { letter: CoverLetter }) {
  const [drafting, setDrafting] = useState(false);
  const profile = useDeferredValue(useProfile((current) => current));
  const resume = useDeferredValue(useResume((current) => current));
  const resolved = useMemo(() => model.resolveResume(profile, resume), [profile, resume]);
  return (
    <>
      <OutOfDate letter={letter} onDraft={() => setDrafting(true)} />
      <Recipient letter={letter} />
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        <Field
          focusKey="letter:subject"
          label="Subject"
          value={letter.subject ?? ""}
          onText={(subject) => changeLetter({ subject }, "subject")}
        />
        <Field
          focusKey="letter:date"
          label="Date"
          type="date"
          value={letter.date}
          onText={(date) => isValidIsoDate(date) && changeLetter({ date }, "date")}
        />
      </SimpleGrid>
      <Field
        focusKey="letter:greeting"
        label="Greeting"
        value={letter.greeting}
        onText={(greeting) => changeLetter({ greeting }, "greeting")}
      />
      <Paragraphs letter={letter} resolved={resolved} />
      <LetterHelp />
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        <Field
          focusKey="letter:sign-off"
          label="Sign-off"
          value={letter.signOff}
          onText={(signOff) => changeLetter({ signOff }, "sign-off")}
        />
        <Field
          label="Signed"
          placeholder={profile.contact.name}
          value={letter.signature}
          onText={(signature) => changeLetter({ signature }, "signature")}
        />
      </SimpleGrid>
      <Checks letter={letter} resolved={resolved} />
      <Group gap="xs">
        <Button size="compact-sm" variant="default" className="rl-touch-row" onClick={() => setDrafting(true)}>
          Draft it again
        </Button>
        <Button
          size="compact-sm"
          variant="subtle"
          color="red"
          className="rl-touch-row"
          leftSection={<IconTrash size={15} />}
          onClick={() => {
            changeAndFocus(deleteLetter, "pane");
            announce("Letter deleted. Undo brings it back.", "undo");
          }}
        >
          Delete letter
        </Button>
      </Group>
      <Modal opened={drafting} onClose={() => setDrafting(false)} title="Draft it again" centered>
        {drafting ? (
          <Stack gap="md">
            <Text size="sm">
              This replaces the greeting, the paragraphs and the sign-off. Undo brings yours back.
            </Text>
            <DraftForm again onDone={() => setDrafting(false)} />
          </Stack>
        ) : null}
      </Modal>
    </>
  );
}

export function LetterPanel() {
  const letter = useResume((resume) => (hasLetter(resume) ? resume.coverLetter : undefined));
  const tailored = useResume(isTailored);
  return (
    <>
      <div className="rl-section-bar">
        <Title order={2} className="rl-pane-heading" flex={1}>
          Cover letter
        </Title>
        {letter ? <CopyText letter={letter} /> : null}
      </div>
      <div className="rl-section-body">
        <Stack gap="lg">
          {letter ? null : (
            <Text size="sm">
              Drafts a letter from the points on this resume, in your own words. It is written in
              this browser, without AI, and you can change every line.
            </Text>
          )}
          <Job />
          {letter ? <Editor letter={letter} /> : <DraftForm />}
          {!letter && !tailored ? (
            <Text size="xs" c="dimmed">
              Tailor a resume to a job post first and the letter will lead with what that job asks
              for.
            </Text>
          ) : null}
        </Stack>
      </div>
    </>
  );
}
