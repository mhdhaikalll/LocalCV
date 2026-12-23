"use client";

import { useId, useState } from "react";
import { Button, Collapse, Group, Stack, Text, TextInput, Title, UnstyledButton } from "@mantine/core";
import {
  IconChevronRight,
  IconCircleCheck,
  IconCircleDashed,
  IconEyeOff,
  IconMail,
  IconPlus,
  IconTargetArrow,
  type Icon,
} from "@tabler/icons-react";
import { suggestStage, vocabularyFor } from "@/lib/disciplines";
import { termId, type Evidence, type Importance, type TermResult, type TermStatus } from "@/lib/matching";
import * as model from "@/lib/model";
import type { Target } from "@/lib/model";
import { isEvidenceHidden, isSettled, type JobContext, type Suggestion } from "@/lib/suggestions";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { TailorHelp } from "../ai/AiHelp";
import { hasLetter } from "../letter/letter-actions";
import { announce, setUi, showPane } from "../studio-ui";
import { accept, dismiss, goTo } from "../suggest/actions";
import { analyse, useAnalysis } from "../suggest/analysis";
import { SuggestionList } from "../suggest/SuggestionList";
import { act, currentResume, currentWorkspace, isTailored, useProfile, useResume } from "../workspace";

const STATUS: Record<TermStatus, { label: string; icon: Icon }> = {
  shown: { label: "Shown", icon: IconCircleCheck },
  alternative: { label: "Alternative shown", icon: IconCircleCheck },
  hidden: { label: "In your profile, not shown", icon: IconEyeOff },
  missing: { label: "No evidence", icon: IconCircleDashed },
};

const GROUPS: [Importance, string][] = [
  ["required", "Must have"],
  ["preferred", "Nice to have"],
  ["mentioned", "Also mentioned"],
];

function setTarget(change: (target: Target) => Partial<Target>, message: string): void {
  act((ws, resumeId) => {
    const target = model.getResume(ws, resumeId)?.target;
    if (target) model.updateResume(ws, resumeId, { target: { ...target, ...change(target) } });
  });
  analyse();
  announce(message);
}

/** A few words that let the user recognise a piece of evidence. */
function describe({ sectionId, itemId, childId }: Evidence): { text: string; place: string } {
  const ws = currentWorkspace();
  const { overrides } = currentResume();
  const section = ws.profile.sections.find(({ id }) => id === sectionId);
  const item = model.findItem(ws, itemId);
  const place = section?.title ?? "";
  if (!item) return { text: "", place };
  const wording = (key: string, original: model.RichText) =>
    model.toPlain(overrides[key] ?? original);
  if ("points" in item) {
    const point = item.points.find(({ id }) => id === childId);
    const title = wording(model.textKey(itemId, "title"), item.title);
    return point
      ? { text: wording(childId!, point.text), place: item.organisation || title || place }
      : { text: title || item.organisation, place };
  }
  if ("skills" in item) {
    return { text: item.skills.find(({ id }) => id === childId)?.text ?? item.title, place };
  }
  if ("issuer" in item) return { text: item.name, place };
  if ("text" in item) {
    return { text: typeof item.text === "string" ? item.text : wording(itemId, item.text), place };
  }
  return { text: "", place };
}

const EVIDENCE_SHOWN = 4;

function TermDetails({ term, fallback }: { term: TermResult; fallback: string }) {
  const missing = useAnalysis((state) =>
    state.suggestions.find(({ id }) => id === `job-missing:${term.termId}`),
  );
  const resume = useResume((current) => current);
  return (
    <Stack gap={8} className="rl-term-details">
      {term.status === "alternative" ? (
        <Text size="xs" c="dimmed">
          The post accepts one of several, and another one is on your resume.
        </Text>
      ) : null}
      {term.evidence.slice(0, EVIDENCE_SHOWN).map((evidence) => {
        const { text, place } = describe(evidence);
        const hidden = isEvidenceHidden(resume, evidence);
        const { sectionId, itemId, childId } = evidence;
        return (
          <div key={`${itemId}-${childId ?? ""}`} className="rl-evidence">
            <Text size="xs" lineClamp={3}>
              {text}
            </Text>
            <Text size="xs" c="dimmed">
              {place}
              {evidence.strength === "listed" ? " · listed only" : ""}
            </Text>
            <Group gap={4}>
              {hidden ? (
                <Button
                  size="compact-xs"
                  variant="light"
                  className="rl-touch-row"
                  onClick={() => {
                    act((ws, resumeId) => {
                      model.updatePlacement(ws, resumeId, sectionId, { visible: true });
                      model.setHidden(ws, resumeId, itemId, false);
                      if (childId) model.setHidden(ws, resumeId, childId, false);
                    });
                    analyse();
                    announce(`${term.label} is now shown`);
                  }}
                >
                  Show in this resume
                </Button>
              ) : null}
              <Button
                size="compact-xs"
                variant="subtle"
                color="gray"
                className="rl-touch-row"
                onClick={() => goTo(evidence)}
              >
                Go to it
              </Button>
            </Group>
          </div>
        );
      })}
      {term.status === "missing" ? (
        <div>
          <Text size="xs">{missing?.question ?? "Nothing in your profile mentions this."}</Text>
          {missing ? (
            <Group gap={4} mt={4}>
              {missing.operation ? (
                <Button
                  size="compact-xs"
                  variant="light"
                  className="rl-touch-row"
                  onClick={() => accept(missing, fallback)}
                >
                  Yes, add it to skills
                </Button>
              ) : null}
              <Button
                size="compact-xs"
                variant="subtle"
                color="gray"
                className="rl-touch-row"
                onClick={() => dismiss(missing, fallback)}
              >
                No
              </Button>
            </Group>
          ) : null}
        </div>
      ) : null}
      <div>
        <button
          type="button"
          className="rl-text-button"
          onClick={() =>
            setTarget(
              (target) => ({
                ignored: [...(target.ignored ?? []), term.termId],
                added: (target.added ?? []).filter((label) => termId(label) !== term.termId),
              }),
              `${term.label} left out`,
            )
          }
        >
          This job does not need {term.label}
        </button>
      </div>
    </Stack>
  );
}

function Term({ term, fallback }: { term: TermResult; fallback: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { label, icon: StatusIcon } = STATUS[term.status];
  return (
    <li className="rl-term" data-status={term.status}>
      <UnstyledButton
        className="rl-term-head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <StatusIcon size={18} aria-hidden className="rl-term-icon" />
        <Text component="span" size="sm" fw={600} className="rl-term-label">
          {term.label}
        </Text>
        <Text component="span" size="xs" c="dimmed">
          {label}
        </Text>
        <IconChevronRight size={16} aria-hidden className="rl-chevron" />
      </UnstyledButton>
      <Collapse expanded={open} id={id}>
        {open ? <TermDetails term={term} fallback={fallback} /> : null}
      </Collapse>
    </li>
  );
}

function AddTerm() {
  const [text, setText] = useState("");
  const add = () => {
    const label = text.trim();
    if (!label) return;
    setTarget((target) => {
      // A name we already know keeps its usual spelling, so evidence is found.
      const vocabulary = vocabularyFor(currentResume().discipline);
      const known = vocabulary.lookup(label)[0];
      const name = (known && vocabulary.terms.get(known)?.label) ?? label;
      const others = (target.added ?? []).filter((other) => termId(other) !== termId(name));
      return {
        added: [...others, name],
        ignored: (target.ignored ?? []).filter((id) => id !== termId(name)),
      };
    }, `${label} added`);
    setText("");
  };
  return (
    <form
      className="rl-add-row"
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <TextInput
        aria-label="Something else the post asks for"
        placeholder="Something else the post asks for"
        maxLength={60}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <Button type="submit" variant="default" leftSection={<IconPlus size={15} />}>
        Add
      </Button>
    </form>
  );
}

function Years({ asked }: { asked: NonNullable<JobContext["post"]["years"]> }) {
  const profile = useProfile((current) => current);
  const { months, complete } = suggestStage(profile);
  const years = Math.floor(months / 12);
  return (
    <Text size="sm">
      Asks for {asked.max ? `${asked.min} to ${asked.max}` : `${asked.min}+`} years. Your jobs add up
      to about {years || "less than one"} {years > 1 ? "years" : "year"}
      {complete ? "." : ", not counting jobs with unclear dates."}
    </Text>
  );
}

function Requirements({ job, changes }: { job: JobContext; changes: readonly Suggestion[] }) {
  const target = useResume((resume) => resume.target);
  const { terms, requirements } = job.match;
  const needed = terms.filter((term) => term.importance === "required");
  const shown = needed.filter(({ status }) => status === "shown" || status === "alternative");
  const unread = requirements.filter(
    ({ status, importance, text }) =>
      status === "unchecked" &&
      importance !== "mentioned" &&
      // Already answered above.
      !(job.post.years && /\b\w+\+?[^,;]{0,20}\byears?\b/i.test(text) && text.length < 60),
  );
  const heading = "suggestions:What to change";
  const vocabulary = vocabularyFor(useResume((resume) => resume.discipline), target?.added);
  return (
    <>
      <Stack gap={4}>
        {needed.length ? (
          <Text size="sm" fw={600} role="status">
            Shows {shown.length} of the {needed.length} things this post needs
          </Text>
        ) : null}
        {job.post.years ? <Years asked={job.post.years} /> : null}
        {changes.length ? null : (
          <Text size="sm" c="dimmed">
            Nothing more to bring forward from your profile.
          </Text>
        )}
      </Stack>
      {changes.length ? <SuggestionList title="What to change" suggestions={changes} /> : null}
      <TailorHelp />
      {GROUPS.map(([importance, label]) => {
        const list = terms.filter((term) => term.importance === importance);
        if (!list.length) return null;
        return (
          <section key={importance}>
            <h3 className="rl-panel-label">{label}</h3>
            <ul className="rl-terms">
              {list.map((term) => (
                <Term key={term.termId} term={term} fallback={heading} />
              ))}
            </ul>
          </section>
        );
      })}
      {terms.length ? null : (
        <Text size="sm">
          No skills were recognised in this post. Add the ones that matter below.
        </Text>
      )}
      <AddTerm />
      {target?.ignored?.length ? (
        <Text size="xs" c="dimmed" component="div">
          Left out:{" "}
          {target.ignored.map((id) => {
            const label = vocabulary.terms.get(id)?.label ?? id;
            return (
              <button
                key={id}
                type="button"
                className="rl-text-button rl-restore"
                aria-label={`Bring back ${label}`}
                onClick={() =>
                  setTarget(
                    (now) => ({ ignored: (now.ignored ?? []).filter((other) => other !== id) }),
                    `${label} is back`,
                  )
                }
              >
                {label}
              </button>
            );
          })}
        </Text>
      ) : null}
      {unread.length ? (
        <section>
          <h3 className="rl-panel-label">Only you can check these</h3>
          <ul className="rl-unread">
            {unread.map((requirement) => (
              <li key={requirement.id}>
                <Text size="sm">{requirement.text}</Text>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Start() {
  const tailored = useWorkspaceStore((state) =>
    state.workspace!.resumes.some((resume) => resume.kind === "tailored" && !resume.archived),
  );
  return (
    <Stack gap="sm" align="flex-start">
      <Text size="sm">
        Paste a job post to see what it asks for, what your resume already shows, and what you have
        left out. You get a copy to change, and this resume stays as it is.
      </Text>
      <Button
        leftSection={<IconTargetArrow size={17} />}
        onClick={() => setUi({ jobDialog: "new" })}
      >
        Tailor for a job
      </Button>
      {tailored ? (
        <Text size="xs" c="dimmed">
          To go back to one you tailored before, use the resume menu at the top.
        </Text>
      ) : null}
    </Stack>
  );
}

function LetterLink() {
  const written = useResume(hasLetter);
  return (
    <section>
      <h3 className="rl-panel-label">Cover letter</h3>
      <Button
        variant="default"
        size="compact-md"
        className="rl-touch-row"
        leftSection={<IconMail size={16} />}
        onClick={() => showPane("letter")}
      >
        {written ? "Open the cover letter" : "Write a cover letter for this job"}
      </Button>
    </section>
  );
}

export function TailorPanel() {
  const tailored = useResume(isTailored);
  const target = useResume((resume) => resume.target);
  const job = useAnalysis((state) => state.job);
  const suggestions = useAnalysis((state) => state.suggestions);
  const changes = suggestions.filter(
    (suggestion) => suggestion.category === "keywords" && isSettled(suggestion),
  );
  const heading = [target?.jobTitle, target?.company].filter((part) => part?.trim()).join(" · ");

  return (
    <>
      <div className="rl-section-bar">
        <Title order={2} className="rl-pane-heading rl-tailor-heading">
          {tailored && heading ? heading : "Tailor"}
        </Title>
        {tailored ? (
          <Button
            size="compact-sm"
            variant="default"
            className="rl-touch-row"
            onClick={() => setUi({ jobDialog: "edit" })}
          >
            {target?.description.trim() ? "Edit job post" : "Add job post"}
          </Button>
        ) : null}
      </div>
      <div className="rl-section-body">
        <Stack gap="lg">
          {!tailored ? <Start /> : null}
          {tailored && !job ? (
            <Text size="sm">Add the job post to see how this resume answers it.</Text>
          ) : null}
          {tailored && job ? (
            <Requirements job={job} changes={changes} />
          ) : null}
          {tailored ? <LetterLink /> : null}
        </Stack>
      </div>
    </>
  );
}
