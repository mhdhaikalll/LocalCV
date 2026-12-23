"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Group, Text, Textarea } from "@mantine/core";
import { IconSparkles } from "@tabler/icons-react";
import {
  prepareLetter,
  preparePoint,
  prepareQuestions,
  prepareReview,
  prepareSummary,
  prepareTailoring,
  type LetterChange,
} from "@/lib/ai/prepare";
import { isOutdated, type Suggestion } from "@/lib/suggestions";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { changeLetter, letterJob } from "../letter/letter-actions";
import { announce, focusOn, registerFocus } from "../studio-ui";
import { accept, dismiss } from "../suggest/actions";
import { SuggestionList } from "../suggest/SuggestionList";
import { currentResume, useResume } from "../workspace";
import { AiAnswer } from "./AiAnswer";
import { aiFocusKey, askAi, forgetLetterChange, forgetSuggestion, useAiJob, useAiOn } from "./ai-store";
import { Wording } from "./Wording";

const pointPlace = (id: string) => `point:${id}`;

export const improvePoint = (id: string, answers?: Parameters<typeof preparePoint>[2]) =>
  askAi(pointPlace(id), (input) => preparePoint(input, id, answers));

function AskButton({ label, onClick, size = "compact-sm" }: { label: string; onClick: () => void; size?: string }) {
  return (
    <Button
      size={size}
      variant="light"
      className="rl-touch-row"
      leftSection={<IconSparkles size={15} />}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

const useOutdated = (suggestion: Suggestion) =>
  useWorkspaceStore((state) => isOutdated(state.workspace!, state.workspace!.activeResumeId, suggestion));

/** The wordings to choose from, under the text they would replace. */
function Options({ suggestion, fallback }: { suggestion: Suggestion; fallback: string }) {
  const outdated = useOutdated(suggestion);
  const { operation, claims } = suggestion;
  if (!operation || !("options" in operation)) return null;
  if (outdated) {
    return <Text size="xs">The text has changed since, so these no longer fit. Try again to get new ones.</Text>;
  }
  return operation.options.map((text, i) => (
    <Wording
      key={i}
      text={text}
      claims={claims?.[i]}
      original={suggestion.basedOn}
      useLabel={`Use wording ${i + 1}`}
      onUse={() => accept(suggestion, fallback, i)}
    />
  ));
}

const NOTHING_BETTER = "The AI had no better wording that keeps to your facts.";

/** Below a point that was sent to be reworded. */
export function PointAnswer({ id, fallback }: { id: string; fallback: string }) {
  return (
    <AiAnswer place={pointPlace(id)} label="AI wordings" empty={NOTHING_BETTER}>
      {({ suggestions }) =>
        suggestions.map((suggestion) => <Options key={suggestion.id} suggestion={suggestion} fallback={fallback} />)
      }
    </AiAnswer>
  );
}

/** A question only the user can answer. The answer goes into the point it is about. */
function Question({ suggestion, place }: { suggestion: Suggestion; place: string }) {
  const [answer, setAnswer] = useState("");
  const outdated = useOutdated(suggestion);
  const point = suggestion.target!.childId!;
  const send = () => {
    improvePoint(point, [{ question: suggestion.question!, answer }]);
    forgetSuggestion(suggestion.id);
    // The wordings appear under the point itself.
    requestAnimationFrame(() => focusOn(aiFocusKey(pointPlace(point))));
  };
  return (
    <li>
      <Text size="xs" c="dimmed" lineClamp={2}>
        {suggestion.basedOn}
      </Text>
      {outdated ? (
        <Text size="xs">This point has changed since.</Text>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (answer.trim()) send();
          }}
        >
          <Textarea
            label={suggestion.question}
            autosize
            minRows={1}
            maxLength={500}
            value={answer}
            onChange={(event) => setAnswer(event.currentTarget.value)}
          />
          <Group gap={4} mt={4}>
            <Button type="submit" size="compact-sm" variant="light" className="rl-touch-row" disabled={!answer.trim()}>
              Add it to the point
            </Button>
            <Button
              size="compact-sm"
              variant="subtle"
              color="gray"
              className="rl-touch-row"
              aria-label={`Skip: ${suggestion.question}`}
              onClick={() => dismiss(suggestion, aiFocusKey(place))}
            >
              Skip
            </Button>
          </Group>
        </form>
      )}
    </li>
  );
}

export function EntryQuestions({ entryId }: { entryId: string }) {
  const on = useAiOn();
  const place = `entry:${entryId}`;
  const asked = useAiJob(place) !== undefined;
  if (!on) return null;
  return (
    <>
      {asked ? null : (
        <div>
          <AskButton
            label="Ask me what is missing"
            onClick={() => askAi(place, (input) => prepareQuestions(input, entryId))}
          />
        </div>
      )}
      <AiAnswer place={place} label="AI questions" note="Answer what you can. Nothing is added until you choose a wording." empty="The AI had no questions about this entry.">
        {({ suggestions }) => (
          <ul className="rl-ai-questions">
            {suggestions.map((suggestion) => (
              <Question key={suggestion.id} suggestion={suggestion} place={place} />
            ))}
          </ul>
        )}
      </AiAnswer>
    </>
  );
}

export function SummaryHelp({ sectionId, written }: { sectionId: string; written: boolean }) {
  const on = useAiOn();
  const place = `summary:${sectionId}`;
  const asked = useAiJob(place) !== undefined;
  const key = `ai-summary:${sectionId}`;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => registerFocus(key, () => ref.current?.querySelector("button")?.focus()), [key]);
  if (!on) return null;
  return (
    <div className="rl-ai-block" ref={ref}>
      {asked ? null : (
        <AskButton
          label={written ? "Improve the summary with AI" : "Draft a summary with AI"}
          onClick={() => askAi(place, (input) => prepareSummary(input, sectionId))}
        />
      )}
      <AiAnswer place={place} label="AI summaries" empty={NOTHING_BETTER}>
        {({ suggestions }) =>
          suggestions.map((suggestion) => <Options key={suggestion.id} suggestion={suggestion} fallback={key} />)
        }
      </AiAnswer>
    </div>
  );
}

export function TailorHelp() {
  const on = useAiOn();
  const hasPost = useResume((resume) => Boolean(resume.target?.description.trim()));
  const asked = useAiJob("tailor") !== undefined;
  if (!on || !hasPost) return null;
  return (
    <section>
      <h3 className="rl-panel-label">Suggest a tailored version</h3>
      {asked ? null : (
        <>
          <Text size="sm" mt={4} mb={8}>
            AI reads the post against this resume and suggests what to reword, move up or leave out. You
            decide on each one.
          </Text>
          <AskButton label="Suggest changes with AI" size="compact-md" onClick={() => askAi("tailor", prepareTailoring)} />
        </>
      )}
      <AiAnswer place="tailor" label="AI changes for this job" empty="The AI had no more changes to suggest for this job.">
        {({ suggestions }) => <SuggestionList title="AI suggestions" suggestions={suggestions} />}
      </AiAnswer>
    </section>
  );
}

export function ReviewHelp() {
  const on = useAiOn();
  const asked = useAiJob("review") !== undefined;
  if (!on) return null;
  return (
    <section>
      <h3 className="rl-panel-label">A hiring manager&apos;s view</h3>
      {asked ? null : (
        <>
          <Text size="sm" mt={4} mb={8}>
            AI reads this resume the way a hiring manager in your field would. It does not change the score.
          </Text>
          <AskButton label="Review with AI" size="compact-md" onClick={() => askAi("review", prepareReview)} />
        </>
      )}
      <AiAnswer place="review" label="AI review" note="One opinion, written by AI. Use what fits." empty="The AI had nothing to add.">
        {({ impression, suggestions }) => (
          <>
            {impression ? <Text size="sm">{impression}</Text> : null}
            {suggestions.length ? <SuggestionList title="What they would tell you" suggestions={suggestions} /> : null}
          </>
        )}
      </AiAnswer>
    </section>
  );
}

function LetterOption({ change }: { change: LetterChange }) {
  const { index, basedOn, text, claims } = change;
  const outdated = useResume((resume) => resume.coverLetter?.paragraphs[index] !== basedOn);
  const drop = () => {
    forgetLetterChange(index);
    requestAnimationFrame(() => focusOn(aiFocusKey("letter")));
  };
  const apply = () => {
    const paragraphs = currentResume().coverLetter?.paragraphs ?? [];
    const fits = paragraphs[index] === basedOn;
    if (fits) changeLetter({ paragraphs: paragraphs.map((old, i) => (i === index ? text : old)) });
    announce(fits ? `Paragraph ${index + 1} changed` : "That text has changed, so nothing was done");
    drop();
  };
  return (
    <li>
      <Text size="xs" fw={600}>
        Paragraph {index + 1}
      </Text>
      {outdated ? (
        <Text size="xs">This paragraph has changed since.</Text>
      ) : (
        <Wording text={text} claims={claims} original={basedOn} useLabel={`Use for paragraph ${index + 1}`} onUse={apply}>
          <Button
            size="compact-sm"
            variant="subtle"
            color="gray"
            className="rl-touch-row"
            aria-label={`Keep mine for paragraph ${index + 1}`}
            onClick={drop}
          >
            Keep mine
          </Button>
        </Wording>
      )}
    </li>
  );
}

export function LetterHelp() {
  const on = useAiOn();
  const asked = useAiJob("letter") !== undefined;
  if (!on) return null;
  return (
    <div className="rl-ai-block">
      {asked ? null : (
        <AskButton
          label="Polish the letter with AI"
          onClick={() => askAi("letter", (input) => prepareLetter(input, letterJob(input.resume)))}
        />
      )}
      <AiAnswer place="letter" label="AI wordings for the letter" empty={NOTHING_BETTER}>
        {({ letter = [] }) => (
          <ul className="rl-ai-questions">
            {letter.map((change) => (
              <LetterOption key={change.index} change={change} />
            ))}
          </ul>
        )}
      </AiAnswer>
    </div>
  );
}
