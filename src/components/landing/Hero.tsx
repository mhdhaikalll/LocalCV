"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { VisuallyHidden } from "@mantine/core";
import { IconArrowRight, IconPlus } from "@tabler/icons-react";
import { ROLE_LAYERS } from "@/components/brand/layers";
import { STAGES } from "@/components/studio/stages";
import { DISCIPLINE_PACKS, FIELD_ORDER } from "@/lib/disciplines";
import { EXAMPLES } from "@/lib/examples";
import type { DisciplineId, Stage } from "@/lib/model";
import { leaveStartChoice, type StartChoice } from "@/lib/start-choice";
import { useRestack } from "@/lib/use-restack";
import { exampleStack } from "./example-stack";

/** The full names are in the editor; these fit side by side on a phone. */
const SHORT_FIELDS: Partial<Record<DisciplineId, string>> = { hr: "HR", accounting: "Accounting" };
const SHORT_STAGES: Record<Stage, string> = {
  entry: "Starting out",
  mid: "A few years",
  senior: "Senior",
};

function Choices<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="lp-choices">
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value} className="lapis-press">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Stack({ field, stage, name }: { field: DisciplineId; stage: Stage; name: string }) {
  const root = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const layers = useMemo(() => exampleStack(field, stage), [field, stage]);
  const { name: exampleName, headline } = EXAMPLES[field];
  useRestack(root, `${field}:${stage}`, { duration: 620, pull: 44, stagger: 22 });

  return (
    <ol ref={root} className="lp-stack" aria-label="Example resume, in this order">
      <li data-layer="santan" className="lp-layer lp-layer-name">
        <span className="lp-layer-title">{name.trim() || exampleName}</span>
        <span className="lp-layer-peek">{headline}</span>
      </li>
      {layers.map(({ id, role, title, lines, thickness }) => {
        const opened = open === id;
        return (
          <li
            key={id}
            data-restack={id}
            data-layer={ROLE_LAYERS[role]}
            data-open={opened || undefined}
            className="lp-layer"
            style={{ flexGrow: thickness }}
          >
            <button type="button" aria-expanded={opened} onClick={() => setOpen(opened ? null : id)}>
              <span className="lp-layer-title">{title}</span>
              <span className="lp-layer-peek">{lines[0]}</span>
              <IconPlus size={20} className="lp-layer-mark" aria-hidden />
            </button>
            <div className="lp-layer-inside" inert={!opened}>
              <ul>
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Hero({
  field,
  stage,
  name,
  onField,
  onStage,
  onName,
}: {
  field: DisciplineId;
  stage: Stage;
  name: string;
  onField: (field: DisciplineId) => void;
  onStage: (stage: Stage) => void;
  onName: (name: string) => void;
}) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const order = useMemo(
    () => exampleStack(field, stage).map(({ title }) => title).join(", "),
    [field, stage],
  );

  const go = (how: StartChoice["how"]) => {
    setGoing(true);
    leaveStartChoice({ name: name.trim(), discipline: field, stage, how });
    router.push("/resume");
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    go("blank");
  };

  return (
    <section className="lp-hero" data-layer="rose">
      <div className="lp-hero-copy">
        <h1>One resume, restacked for every job.</h1>
        <p className="lp-lede">
          Pick your field and your sections fall into the order it expects.{" "}
          <span className="lp-lede-more">Then shape a copy for each job post.</span> Free, no
          account<span className="lp-lede-more">, and saved only in your browser</span>.
        </p>
        <form onSubmit={submit} className="lp-start" id="start">
          <Choices
            legend="Your field"
            name="field"
            options={FIELD_ORDER.map((id) => ({ value: id, label: SHORT_FIELDS[id] ?? DISCIPLINE_PACKS[id].label }))}
            value={field}
            onChange={onField}
          />
          <Choices
            legend="Where you are"
            name="stage"
            options={STAGES.map(({ value }) => ({ value, label: SHORT_STAGES[value] }))}
            value={stage}
            onChange={onStage}
          />
          <label className="lp-name">
            <span>Your name</span>
            <input
              type="text"
              name="name"
              autoComplete="name"
              maxLength={80}
              placeholder="Put your name on it"
              value={name}
              onChange={(event) => onName(event.target.value)}
            />
          </label>
          <div className="lp-start-actions">
            <button type="submit" className="lp-button lapis-press" aria-busy={going || undefined}>
              {going ? "Opening the editor…" : "Start my resume"}
              {going ? null : <IconArrowRight size={20} aria-hidden />}
            </button>
            <button type="button" className="lp-link-button" onClick={() => go("import")}>
              Bring in a PDF or Word file
            </button>
          </div>
        </form>
      </div>
      <Stack field={field} stage={stage} name={name} />
      <VisuallyHidden role="status" className="lp-order">
        {`${DISCIPLINE_PACKS[field].label} order: ${order}`}
      </VisuallyHidden>
    </section>
  );
}
