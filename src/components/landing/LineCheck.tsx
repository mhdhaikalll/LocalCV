"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { IconArrowRight, IconCheck } from "@tabler/icons-react";
import type { DisciplineId } from "@/lib/model";
import { adviseLine } from "./example-stack";

const SAMPLES = [
  "Responsible for preparing monthly reports",
  "Worked on the company website",
  "Prepared monthly sales reports for 12 branches, two days faster than before",
];

export function LineCheck({ field }: { field: DisciplineId }) {
  const [line, setLine] = useState(SAMPLES[0]);
  const answer = useRef<HTMLDivElement>(null);
  const shown = useDeferredValue(line);
  const advice = useMemo(() => adviseLine(field, shown), [field, shown]);

  return (
    <section id="points" className="lp-band lp-line" data-layer="corn">
      <div className="lp-wrap">
        <h2>
          <span>Write one line.</span> <span>Get a straight answer.</span>
        </h2>
        <label className="lp-line-field">
          <span>Something you did at work</span>
          <textarea
            rows={2}
            maxLength={300}
            value={line}
            onChange={(event) => setLine(event.target.value.replace(/\n/g, " "))}
          />
        </label>
        <div className="lp-samples">
          <span>Or try</span>
          {SAMPLES.map((sample) => (
            <button
              key={sample}
              type="button"
              className="lp-link-button"
              aria-pressed={line === sample}
              onClick={() => setLine(sample)}
            >
              {sample}
            </button>
          ))}
        </div>
        <div ref={answer} className="lp-advice" aria-live="polite" tabIndex={-1}>
          {!shown.trim() ? (
            <p className="lp-advice-none">Type a line, and the advice shows up here.</p>
          ) : advice.length ? (
            <ul>
              {advice.map(({ id, title, reason, question, options }) => (
                <li key={id}>
                  <h3>{title}</h3>
                  <p>{reason}</p>
                  {question ? <p>{question}</p> : null}
                  {options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="lp-fix lapis-press"
                      onClick={() => {
                        setLine(option);
                        // This button goes away with the advice it belongs to.
                        answer.current?.focus({ preventScroll: true });
                      }}
                    >
                      Use “{option}”
                      <IconArrowRight size={18} aria-hidden />
                    </button>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            <p className="lp-advice-none">
              <IconCheck size={22} aria-hidden />
              Nothing to fix. It starts with what was done and says how much.
            </p>
          )}
        </div>
        <p className="lp-small">
          These are written rules, not AI. They run in your browser and never make up facts for you.
        </p>
      </div>
    </section>
  );
}
