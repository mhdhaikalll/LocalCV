"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";
import { DISCIPLINE_PACKS, FIELD_ORDER } from "@/lib/disciplines";
import { EXAMPLES } from "@/lib/examples";
import type { TermStatus } from "@/lib/matching";
import type { DisciplineId } from "@/lib/model";
import { ROLE_LAYERS } from "@/components/brand/layers";
import { useRestack } from "@/lib/use-restack";
import { exampleTailoring } from "./example-stack";

const STATUS: Record<TermStatus, string> = {
  shown: "Shown",
  alternative: "Something similar",
  hidden: "Hidden on this resume",
  missing: "Not found",
};

const CHANGES = { back: "Brought back", up: "Moved up" };

const MOST = 12;

export function JobMatch({
  field,
  onField,
}: {
  field: DisciplineId;
  onField: (field: DisciplineId) => void;
}) {
  /** Null while it is still the example's own post. */
  const [edited, setEdited] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<"earlier" | "job">("earlier");
  const list = useRef<HTMLUListElement>(null);
  const resume = useRef<HTMLOListElement>(null);
  const post = edited ?? EXAMPLES[field].jobPost.description;
  const shownPost = useDeferredValue(post);
  const views = useMemo(() => exampleTailoring(field, shownPost), [field, shownPost]);
  const { terms, lines } = views[view];
  const changes = new Set(views.job.lines.flatMap(({ change }) => change ?? []));
  const what = [changes.has("back") && "comes back", changes.has("up") && "moves up"].filter(Boolean);
  const hint = !what.length
    ? "This post asks for no changes here, so the copy for this job is the same."
    : view === "earlier"
      ? `Switch to the copy for this job to see what ${what.join(" and what ")}.`
      : "These are the editor’s own suggestions, accepted. The earlier copy did not change.";
  const covered = terms.filter(({ status }) => status === "shown" || status === "alternative").length;
  // A question with a lot of answers is not easier to read than the job post.
  const listed = terms.slice(0, MOST);
  useRestack(list, listed.map(({ id, status }) => `${id}:${status}`).join(), { duration: 420, pull: 24 });
  useRestack(resume, `${view}:${lines.map(({ id }) => id).join()}`, { duration: 520, pull: 32 });
  const { name, headline } = EXAMPLES[field];

  return (
    <section id="job-match" className="lp-band lp-match" data-layer="pandan">
      <div className="lp-wrap">
        <div className="lp-match-copy">
          <h2>
            <span>Paste the job post.</span> <span>See the layers you’re missing.</span>
          </h2>
          <p>
            ResumeLah reads what the post asks for and looks for each thing on your resume. This is
            the real comparison, on an invented person. Edit the post and watch.
          </p>
          <div className="lp-post">
            <div className="lp-post-head">
              <label htmlFor="demo-post">Job post</label>
              <label className="lp-select">
                <span>Example</span>
                <select
                  aria-label="Example field"
                  value={field}
                  onChange={(event) => {
                    onField(event.target.value as DisciplineId);
                    setEdited(null);
                    setOpen(null);
                  }}
                >
                  {FIELD_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {DISCIPLINE_PACKS[id].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <textarea
              id="demo-post"
              value={post}
              onChange={(event) => setEdited(event.target.value)}
              rows={13}
              maxLength={6000}
              spellCheck={false}
            />
            <div className="lp-post-foot">
              <span>Nothing you type here is sent anywhere.</span>
              {edited === null ? null : (
                <button type="button" className="lp-link-button" onClick={() => setEdited(null)}>
                  Put the example back
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="lp-match-result">
          <fieldset className="lp-view">
            <legend>
              {name}, {headline}
            </legend>
            {(["earlier", "job"] as const).map((value) => (
              <label key={value} className="lapis-press">
                <input
                  type="radio"
                  name="view"
                  value={value}
                  checked={view === value}
                  onChange={() => setView(value)}
                />
                <span>{value === "earlier" ? "An earlier copy" : "For this job"}</span>
              </label>
            ))}
          </fieldset>
          <p className="lp-match-count" role="status">
            {terms.length
              ? `Shows ${covered} of ${terms.length} things this job asks for`
              : "Nothing to compare yet. Add a line such as “Experience with SAP”."}
          </p>
          <ol ref={resume} className="lp-lines" aria-label="On this resume">
            {lines.map(({ id, role, text, shown, change }) => (
              <li key={id} data-restack={id} data-shown={shown || undefined}>
                <span className="rl-swatch" data-layer={ROLE_LAYERS[role]} />
                <span className="lp-line-words">{text}</span>
                {shown && !change ? null : (
                  <span className="lp-line-note">{shown ? CHANGES[change!] : "Left out"}</span>
                )}
              </li>
            ))}
          </ol>
          {terms.length ? <p className="lp-match-who">{hint}</p> : null}
          <ul ref={list} className="lp-terms" aria-label="What the job post asks for">
            {listed.map(({ id, label, status, where }) => {
              const ok = status === "shown" || status === "alternative";
              const opened = open === id;
              return (
                <li key={id} data-restack={id} data-ok={ok || undefined}>
                  <button type="button" aria-expanded={opened} onClick={() => setOpen(opened ? null : id)}>
                    {ok ? <IconCheck size={18} aria-hidden /> : <IconX size={18} aria-hidden />}
                    <span className="lp-term-label">{label}</span>
                    <span className="lp-term-status">{STATUS[status]}</span>
                  </button>
                  {opened ? (
                    <p>
                      {where
                        ? `“${where}”`
                        : "If you have done this, say so in the job where you did it. If not, leave it out."}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {terms.length > MOST ? <p className="lp-match-who">And {terms.length - MOST} more.</p> : null}
        </div>
      </div>
    </section>
  );
}
