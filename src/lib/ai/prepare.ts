import { suggestStage, trackOf } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { Profile, ResolvedResume, Resume } from "@/lib/model";
import {
  carryFormat,
  cleanText,
  entryText,
  findClaims,
  guardSources,
  linesOf,
  profileText,
  readJob,
  usableText,
  type Claim,
  type Line,
  type Suggestion,
  type SuggestionTarget,
} from "@/lib/suggestions";
import { createRedactor, type Redactor } from "./redact";
import { entryBody, isPrivateSection, Places, resumeBody } from "./resume-body";
import type { AiAnswer, AiRequest, AiTask } from "./tasks";

/** A paragraph of the cover letter, reworded. */
export interface LetterChange {
  index: number;
  /** The paragraph it replaces. Not used once that has changed. */
  basedOn: string;
  text: string;
  claims: Claim[];
}

/** What an answer turned into, after every check. */
export interface AiOutcome {
  suggestions: Suggestion[];
  letter?: LetterChange[];
  /** The hiring manager's first impression. */
  impression?: string;
}

/**
 * A request ready to send. `body` is exactly what leaves the browser, and is
 * what the user is shown. `read` turns the answer into suggestions.
 */
export interface PreparedRequest<T extends AiTask> {
  task: T;
  body: Extract<AiRequest, { task: T }>;
  read: (answer: AiAnswer<T>) => AiOutcome;
}

export type AnyRequest = { [T in AiTask]: PreparedRequest<T> }[AiTask];

/** The open resume, as `advise` takes it. */
export interface PrepareInput {
  profile: Profile;
  resume: Resume;
  resolved: ResolvedResume;
}

const MAX_OPTIONS = 3;
const MAX_POINT = 400;
const MAX_SUMMARY = 900;
const MAX_REASON = 240;

const cut = (text: string, length: number) => text.trim().slice(0, length);

/** Short, stable and different for different text, so a rejection lasts. */
function hash(text: string): string {
  let value = 5381;
  for (let i = 0; i < text.length; i++) value = ((value * 33) ^ text.charCodeAt(i)) >>> 0;
  return value.toString(36);
}

/** Reasons are read, never saved, so they are only tidied. */
function sentence(raw: string, { restore }: Redactor, length = MAX_REASON): string {
  const text = cleanText(restore(raw));
  if (text.length <= length) return text;
  return `${text.slice(0, length).replace(/\s+\S*$/, "")}…`;
}

interface Option {
  text: string;
  claims: Claim[];
}

/** Wordings that can be shown, the ones without a problem first. */
function readOptions(
  raw: readonly string[],
  redactor: Redactor,
  { original, source, profile, maxLength }: { original: string; source: string; profile: Profile; maxLength: number },
): Option[] {
  const seen = new Set<string>();
  const options = raw.flatMap((candidate): Option[] => {
    const text = usableText(redactor.restore(candidate), original, maxLength, source);
    if (!text || seen.has(text.toLowerCase())) return [];
    seen.add(text.toLowerCase());
    return [{ text, claims: findClaims(text, guardSources(profile, source, original || undefined)) }];
  });
  return options.sort((a, b) => Number(a.claims.length > 0) - Number(b.claims.length > 0)).slice(0, MAX_OPTIONS);
}

const common = ({ resume }: PrepareInput) => ({
  discipline: resume.discipline,
  // By id from our own list, never whatever an imported file put there.
  ...(trackOf(resume) ? { track: resume.track } : {}),
  stage: resume.stage,
});

/** Lines of the job post that ask for something, or only those a line of the resume answers. */
function requirementsFor({ profile, resolved }: PrepareInput, { hide }: Redactor, lineId?: string): string[] {
  const job = readJob(profile, resolved);
  if (!job) return [];
  const answered = new Set(
    job.match.terms
      .filter(({ evidence }) => evidence.some(({ itemId, childId }) => (childId ?? itemId) === lineId))
      .map(({ termId }) => termId),
  );
  return job.post.requirements
    .filter(({ importance, termIds }) =>
      lineId === undefined ? importance !== "mentioned" : termIds.some((id) => answered.has(id)),
    )
    .slice(0, lineId === undefined ? 8 : 5)
    .map(({ text }) => cut(hide(text), 400));
}

function wordingOf(line: Line, options: Option[], reason: string, id: string): Suggestion {
  return {
    id,
    source: "ai",
    rule: "ai-wording",
    category: "wording",
    target: line.target,
    title: options.length > 1 ? "Choose a wording" : "Try this wording",
    reason,
    operation: { op: "replaceText", id: line.id, options: options.map(({ text }) => carryFormat(line.text, text)) },
    claims: options.map(({ claims }) => claims),
    basedOn: line.plain,
  };
}

/** What the user answered, as the guard and the provider see it. */
export interface Answered {
  question: string;
  answer: string;
}

/** Undefined when the line is blank or not on this resume. */
export function preparePoint(
  input: PrepareInput,
  lineId: string,
  answers: Answered[] = [],
): PreparedRequest<"point"> | undefined {
  const { profile, resolved } = input;
  const line = linesOf(resolved).find(({ id }) => id === lineId);
  const section = resolved.sections.find(({ id }) => id === line?.target.sectionId);
  if (!line?.plain.trim() || !section || isPrivateSection(section)) return undefined;
  const redactor = createRedactor(profile);
  const { hide } = redactor;
  const said = answers.filter(({ answer }) => answer.trim()).slice(0, 3);
  const source = [line.entry ? entryText(line.entry) : line.plain, ...said.map(({ answer }) => answer)].join("\n");
  return {
    task: "point",
    body: {
      task: "point",
      ...common(input),
      text: cut(hide(line.plain), 1_500),
      jobTitle: cut(hide(line.entry ? model.toPlain(line.entry.title) : ""), 300),
      requirements: requirementsFor(input, redactor, line.id),
      answers: said.map(({ question, answer }) => ({
        question: cut(hide(question), 300),
        answer: cut(hide(answer), 500),
      })),
    },
    read: ({ options: raw }) => {
      const options = readOptions(raw, redactor, { original: line.plain, source, profile, maxLength: MAX_POINT });
      return {
        suggestions: options.length
          ? [wordingOf(line, options, "Same facts, worded more strongly.", `ai-wording:${line.id}`)]
          : [],
      };
    },
  };
}

export function prepareQuestions(input: PrepareInput, entryId: string): PreparedRequest<"questions"> | undefined {
  const { profile, resolved } = input;
  for (const section of resolved.sections) {
    const entry = section.kind === "entries" ? section.items.find(({ id }) => id === entryId) : undefined;
    if (!entry) continue;
    if (!entry.points.length) return undefined;
    const redactor = createRedactor(profile);
    const places = new Places();
    return {
      task: "questions",
      body: { task: "questions", ...common(input), entry: entryBody(entry, section.id, places, redactor) },
      read: ({ questions }) => ({
        suggestions: questions.flatMap(({ point, question: raw }): Suggestion[] => {
          const place = places.find(point);
          const question = sentence(raw, redactor, 200);
          if (!place?.target.childId || !question) return [];
          return [
            {
              id: `ai-question:${place.target.childId}:${hash(question)}`,
              source: "ai",
              rule: "ai-question",
              category: "impact",
              target: place.target,
              title: "Add a fact only you know",
              reason: place.text,
              question,
              basedOn: place.text,
            },
          ];
        }).slice(0, 4),
      }),
    };
  }
  return undefined;
}

/** Everything on the resume, as evidence for a text about all of it. */
function resumeSource({ sections }: ResolvedResume): string {
  return profileText({ contact: model.ContactSchema.parse({}), sections });
}

/** For the first paragraph of a summary, or a section still without one. */
export function prepareSummary(input: PrepareInput, sectionId: string): PreparedRequest<"summary"> | undefined {
  const { profile, resolved } = input;
  const redactor = createRedactor(profile);
  const summary = resolved.sections.find(({ id }) => id === sectionId);
  const line = linesOf(resolved).find(({ target }) => target.sectionId === sectionId);
  const others = { ...resolved, sections: resolved.sections.filter(({ id }) => id !== sectionId) };
  const resume = resumeBody(others, new Places(), redactor);
  if (!resume.sections.some(({ entries, items }) => entries?.length || items?.length)) return undefined;

  const { months, complete } = suggestStage(profile);
  const years = complete && months >= 12 ? Math.floor(months / 12) : undefined;
  const source = [
    resumeSource(resolved),
    summary ? "" : profile.contact.headline,
    ...(years ? [`${years}+ years`] : []),
  ].join("\n");
  const original = line?.plain ?? "";
  return {
    task: "summary",
    body: {
      task: "summary",
      ...common(input),
      current: cut(redactor.hide(original), 1_500),
      ...(years === undefined ? {} : { years }),
      resume,
      requirements: requirementsFor(input, redactor),
    },
    read: ({ options: raw }) => {
      const options = readOptions(raw, redactor, { original, source, profile, maxLength: MAX_SUMMARY });
      if (!options.length) return { suggestions: [] };
      const reason = "Written from what is on this resume.";
      if (line) {
        return { suggestions: [{ ...wordingOf(line, options, reason, `ai-summary:${line.id}`), rule: "ai-summary" }] };
      }
      return {
        suggestions: [
          {
            id: `ai-summary:${sectionId}`,
            source: "ai",
            rule: "ai-summary",
            category: "wording",
            target: { sectionId },
            title: options.length > 1 ? "Choose a summary" : "Try this summary",
            reason,
            operation: { op: "addText", sectionId, options: options.map(({ text }) => model.fromPlain(text)) },
            claims: options.map(({ claims }) => claims),
          },
        ],
      };
    },
  };
}

function jobBody({ resolved: { target } }: PrepareInput, { hide }: Redactor) {
  if (!target?.description.trim()) return undefined;
  return { title: cut(hide(target.jobTitle), 300), post: cut(hide(target.description), 12_000) };
}

/** The order a resume shows an entry's points in, with the hidden ones after what they followed. */
function reordered(entry: model.Entry, wanted: string[]): string[] | undefined {
  const shown = entry.points.map(({ id }) => id);
  const order = [...new Set(wanted.filter((id) => shown.includes(id)))];
  const full = [...order, ...shown.filter((id) => !order.includes(id))];
  return full.some((id, i) => id !== shown[i]) ? full : undefined;
}

/** Undefined without a job post to tailor to. */
export function prepareTailoring(input: PrepareInput): PreparedRequest<"tailor"> | undefined {
  const { profile, resume, resolved } = input;
  const redactor = createRedactor(profile);
  const job = jobBody(input, redactor);
  if (!job) return undefined;
  const places = new Places();
  const body = { task: "tailor" as const, ...common(input), resume: resumeBody(resolved, places, redactor), job };
  const lines = new Map(linesOf(resolved).map((line) => [line.id, line]));
  const dismissed = new Set(resume.dismissed);
  return {
    task: "tailor",
    body,
    read: ({ rewrites, orders, hide }) => {
      const suggestions: Suggestion[] = [];
      const base = { source: "ai", category: "keywords" } as const;
      const used = new Set<string>();

      for (const { id, text, reason } of rewrites.slice(0, 8)) {
        const target = places.find(id)?.target;
        const line = lines.get(target?.childId ?? target?.itemId ?? "");
        if (!line || used.has(line.id)) continue;
        const source = line.entry ? entryText(line.entry) : resumeSource(resolved);
        const [option] = readOptions([text], redactor, {
          original: line.plain,
          source,
          profile,
          maxLength: line.entry ? MAX_POINT : MAX_SUMMARY,
        });
        if (!option) continue;
        used.add(line.id);
        suggestions.push({
          ...wordingOf(line, [option], sentence(reason, redactor), `ai-wording:${line.id}:${hash(option.text)}`),
          ...base,
          title: "Reword this for the job",
        });
      }

      for (const { entry: alias, points, reason } of orders.slice(0, 6)) {
        const place = places.find(alias);
        const entry = place?.entry;
        if (!place || !entry || place.target.childId || used.has(entry.id)) continue;
        const order = reordered(entry, points.flatMap((point) => places.find(point)?.target.childId ?? []));
        if (!order) continue;
        used.add(entry.id);
        suggestions.push({
          ...base,
          id: `ai-order:${entry.id}:${hash(order.join())}`,
          rule: "ai-order",
          target: place.target,
          title: `Move the most relevant points up in ${entry.organisation.trim() || model.toPlain(entry.title) || "this entry"}`,
          reason: sentence(reason, redactor),
          operation: { op: "reorder", parentId: entry.id, order },
        });
      }

      const left = new Map<string, number>();
      for (const { id, reason } of hide.slice(0, 4)) {
        const place = places.find(id);
        const point = place?.target.childId;
        if (!place?.entry || !point || used.has(point)) continue;
        // An entry is never emptied, whatever the answer says.
        const remaining = left.get(place.entry.id) ?? place.entry.points.length;
        if (remaining <= 2) continue;
        left.set(place.entry.id, remaining - 1);
        used.add(point);
        suggestions.push({
          ...base,
          id: `ai-hide:${point}`,
          rule: "ai-hide",
          target: place.target,
          title: "Leave this out for this job",
          reason: sentence(reason, redactor),
          operation: { op: "hide", id: point },
          basedOn: place.text,
        });
      }
      return { suggestions: suggestions.filter(({ id }) => !dismissed.has(id)) };
    },
  };
}

export function prepareReview(input: PrepareInput): PreparedRequest<"review"> | undefined {
  const { profile, resume, resolved } = input;
  const redactor = createRedactor(profile);
  const places = new Places();
  const body = resumeBody(resolved, places, redactor);
  if (!body.sections.some(({ entries, paragraphs }) => entries?.length || paragraphs?.length)) return undefined;
  const job = jobBody(input, redactor);
  const dismissed = new Set(resume.dismissed);
  return {
    task: "review",
    body: { task: "review", ...common(input), resume: body, ...(job ? { job } : {}) },
    read: ({ impression, findings }) => ({
      impression: sentence(impression, redactor, 400),
      suggestions: findings
        .slice(0, 6)
        .flatMap(({ id, title, advice }): Suggestion[] => {
          const place = places.find(id);
          const heading = sentence(title, redactor, 90).replace(/\.$/, "");
          const reason = sentence(advice, redactor, 400);
          if (!heading || !reason) return [];
          const target: SuggestionTarget | undefined = place?.target;
          return [
            {
              id: `ai-review:${target?.childId ?? target?.itemId ?? "resume"}:${hash(heading.toLowerCase())}`,
              source: "ai",
              rule: "ai-review",
              category: "impact",
              ...(target ? { target } : {}),
              title: heading,
              reason,
              ...(place?.text ? { basedOn: place.text } : {}),
            },
          ];
        })
        .filter(({ id }) => !dismissed.has(id)),
    }),
  };
}

export function prepareLetter(
  input: PrepareInput,
  names: { company: string; jobTitle: string },
): PreparedRequest<"letter"> | undefined {
  const { profile, resume, resolved } = input;
  const letter = resume.coverLetter;
  const written = (letter?.paragraphs ?? [])
    .map((text, index) => ({ text, index }))
    .filter(({ text }) => text.trim());
  if (!letter || !written.length) return undefined;
  const redactor = createRedactor(profile);
  const { hide } = redactor;
  return {
    task: "letter",
    body: {
      task: "letter",
      ...common(input),
      tone: letter.tone,
      paragraphs: written.map(({ text }) => cut(hide(text), 3_000)),
      jobTitle: cut(hide(names.jobTitle), 300),
      company: cut(hide(names.company), 300),
      requirements: requirementsFor(input, redactor),
    },
    read: ({ paragraphs }) => {
      // With one missing or added there is no telling which is which.
      if (paragraphs.length !== written.length) return { suggestions: [], letter: [] };
      const all = written.map(({ text }) => text).join("\n");
      const source = [resumeSource(resolved), all, names.company, names.jobTitle].join("\n");
      return {
        suggestions: [],
        letter: written.flatMap(({ text: original, index }, i): LetterChange[] => {
          const text = usableText(redactor.restore(paragraphs[i]), original, 1_500, source);
          return text
            ? [{ index, basedOn: original, text, claims: findClaims(text, guardSources(profile, source, original)) }]
            : [];
        }),
      };
    },
  };
}

