import type { JobMatch } from "@/lib/matching";
import { toPlain, type Entry, type ResolvedResume, type SectionRole } from "@/lib/model";
import { MAX_PARAGRAPH_LENGTH, type CoverLetter, type CoverLetterTone } from "@/lib/schema/cover-letter";
import { openingVerb } from "@/lib/suggestions/verbs";
import { resumeText } from "./resume-text";
import { FALLBACK_COMPANY, FALLBACK_ROLE, sentence, signOffFor } from "./sentences";
import { wordCount } from "./words";

export type LetterEmphasis = "experience" | "projects";

export interface GenerateInput {
  resume: ResolvedResume;
  jobTitle: string;
  company: string;
  /** Who it is addressed to, when known. */
  recipient?: string;
  tone: CoverLetterTone;
  emphasis: LetterEmphasis;
  /** How the resume answers the job post, when there is one. */
  match?: JobMatch;
}

export type LetterDraft = Pick<CoverLetter, "greeting" | "paragraphs" | "signOff"> & {
  subject: string;
};

interface Fact {
  id: string;
  text: string;
  entry: Entry;
  score: number;
  order: number;
}

const WORK = new Set<SectionRole>(["experience", "engagements"]);
const ENOUGH_WORDS = 200;
const MAX_FACTS = 8;
const MAX_JOBS = 3;

const entriesWith = ({ sections }: ResolvedResume, roles: ReadonlySet<SectionRole>): Entry[] =>
  sections.flatMap((section) =>
    section.kind === "entries" && roles.has(section.role) ? section.items : [],
  );

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const asSentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** Words that end like a past tense and describe a person instead. */
const NOT_ACTIONS =
  /^(?:accomplished|advanced|certified|dedicated|detailed|driven|experienced|licensed|motivated|qualified|related|skilled|varied)$/i;

function opensWithAction(text: string): boolean {
  const [first = ""] = text.match(/^[A-Za-z]+/) ?? [];
  // "Rebuilt" and "Redesigned" are not in the list of verbs, but "built" is.
  if (openingVerb(text) || openingVerb(text.replace(/^re/i, ""))) return true;
  return /^[a-z]{2,}ed$/i.test(first) && !NOT_ACTIONS.test(first);
}

/** "Prepared monthly accounts" becomes "I prepared monthly accounts." */
function inFirstPerson(point: string): string {
  const text = asSentence(tidy(point));
  return opensWithAction(text) ? `I ${lowerFirst(text)}` : text;
}

/** The same, saying where. Text that is not a sentence is left as it is written. */
function withPlace({ text, entry }: Fact, start: "At" | "at"): string {
  const said = inFirstPerson(text);
  const place = entry.organisation.trim();
  if (!place) return said;
  return said.startsWith("I ") ? `${start} ${place}, ${said}` : `${said.slice(0, -1)} (${place}).`;
}

function listOf(items: readonly string[]): string {
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Best answer to the post first, then figures, then the order of the resume. */
function rankFacts(entries: readonly Entry[], match: JobMatch | undefined): Fact[] {
  const weight = new Map<string, number>();
  for (const { importance, evidence } of match?.terms ?? []) {
    for (const { childId } of evidence) {
      if (childId) weight.set(childId, (weight.get(childId) ?? 0) + (importance === "required" ? 3 : 2));
    }
  }
  let order = 0;
  return entries
    .flatMap((entry) =>
      entry.points.map((point) => {
        const text = tidy(toPlain(point.text));
        const score = (weight.get(point.id) ?? 0) + (/\d/.test(text) ? 1 : 0);
        return { id: point.id, text, entry, score, order: order++ };
      }),
    )
    .filter((fact) => fact.text !== "")
    .sort((a, b) => b.score - a.score || a.order - b.order);
}

/** What the post asks for that the user lists as a skill, most wanted first. */
function matchingSkills(resume: ResolvedResume, match: JobMatch | undefined): string[] {
  const listed = new Set(
    resume.sections.flatMap((section) =>
      section.kind === "skills" ? section.items.flatMap((group) => group.skills.map(({ id }) => id)) : [],
    ),
  );
  const wanted = (match?.terms ?? []).filter(({ evidence }) =>
    evidence.some(({ childId }) => childId && listed.has(childId)),
  );
  const required = wanted.filter(({ importance }) => importance === "required");
  return [...required, ...wanted.filter((term) => !required.includes(term))].map(({ label }) => label);
}

/**
 * Skills as they read inside a sentence. "Payroll" is an ordinary word there and
 * "Docker" is a name. How the post and the resume write it tells them apart, and
 * so does "Bank reconciliation", which would have two capitals as a name.
 */
function inSentence(skills: readonly string[], resume: ResolvedResume): string {
  const written = `${resume.target?.description ?? ""}\n${resumeText(resume)}`;
  return listOf(
    skills.slice(0, 6).map((skill) => {
      const phrase = /^\p{Lu}[\p{Ll}-]+( \p{Ll}+)+$/u.test(skill);
      return phrase || written.includes(lowerFirst(skill)) ? lowerFirst(skill) : skill;
    }),
  );
}

const NOUN_PHRASE = /^(?!(?:I|We|My)\b)((?:[\p{L}\p{N}/&-]+ ){1,5})(?:with|who)\b/u;
const PREPOSITION = /\b(?:about|in|of|to|for|by|at|on)\b/i;

/** "Accountant with seven years in audit" is not a sentence in a letter. */
function introduce(summary: string): string {
  const text = asSentence(tidy(summary));
  const phrase = text.match(NOUN_PHRASE)?.[1];
  if (!phrase || PREPOSITION.test(phrase)) return text;
  const [first] = phrase.split(" ");
  const acronym = first.length > 1 && first === first.toUpperCase();
  const vowel = acronym ? /^[AEFHILMNORSX]/.test(first) : /^[aeiou]/i.test(first);
  return `I am ${vowel ? "an" : "a"} ${acronym ? text : lowerFirst(text)}`;
}

/** What the user is doing now, only when the resume says it is still going on. */
function currently(resume: ResolvedResume): string {
  const job = entriesWith(resume, new Set(["experience"])).find((entry) => entry.current);
  const course = entriesWith(resume, new Set(["education"])).find((entry) => entry.current);
  const describe = (entry: Entry, joint: string) =>
    [tidy(toPlain(entry.title)), entry.organisation.trim()].filter(Boolean).join(joint);
  if (job && toPlain(job.title).trim()) return `I am currently ${describe(job, " at ")}.`;
  if (course && toPlain(course.title).trim()) return `I am studying for my ${describe(course, " at ")}.`;
  return "";
}

const join = (...parts: string[]) => parts.filter(Boolean).join(" ").slice(0, MAX_PARAGRAPH_LENGTH);

/**
 * Draft a letter from the resume alone, with no AI. Achievements are the user's
 * own words, so nothing in it needs a source other than the resume. The same
 * input always gives the same letter. Undefined when there is nothing to tell.
 */
export function draftLetter(input: GenerateInput): LetterDraft | undefined {
  const { resume, tone, emphasis, match } = input;
  const company = tidy(input.company);
  const role = tidy(input.jobTitle);
  const seed = `${company}|${role}|${tone}`;
  const names = { company: company || FALLBACK_COMPANY, role: role || FALLBACK_ROLE };

  const facts = rankFacts(entriesWith(resume, WORK), match);
  const projectFacts = rankFacts(entriesWith(resume, new Set(["projects"])), match);
  const [best] = facts.length ? facts : projectFacts;
  if (!best) return undefined;

  const opening = join(
    sentence("opening", tone, seed, names),
    sentence("highlight", tone, seed, { fact: withPlace(best, "at") }),
  );

  const about: string[] = [];
  const summary = resume.sections.find((section) => section.role === "summary" && section.kind === "text");
  if (summary?.kind === "text") {
    about.push(introduce(summary.items.map((item) => toPlain(item.text)).join(" ")));
  }
  const matching = matchingSkills(resume, match);
  const group = resume.sections.find((section) => section.kind === "skills")?.items[0];
  if (matching.length) {
    about.push(sentence("matchingSkills", tone, seed, { skills: inSentence(matching, resume) }));
  } else if (group && "skills" in group) {
    const skills = inSentence(group.skills.map(({ text }) => text), resume);
    about.push(sentence("skills", tone, seed, { skills }));
  }

  const project = projectFacts.find((fact) => fact !== best);
  const projectText =
    project && (emphasis === "projects" || !facts.length)
      ? sentence("project", tone, seed, {
          project: tidy(toPlain(project.entry.title)) || "a project of my own",
          fact: inFirstPerson(project.text),
        })
      : "";
  const closing = join(currently(resume), sentence("closing", tone, seed));

  // Enough to fill a letter and no more: the resume itself has the rest.
  const chosen: Fact[] = [];
  const jobs = new Set<Entry>();
  let words = wordCount([opening, ...about, projectText, closing].join(" "));
  for (const fact of facts.filter((candidate) => candidate !== best)) {
    if (chosen.length >= MAX_FACTS || (chosen.length >= 2 && words >= ENOUGH_WORDS)) break;
    if (!jobs.has(fact.entry) && jobs.size >= MAX_JOBS) continue;
    jobs.add(fact.entry);
    chosen.push(fact);
    words += wordCount(fact.text);
  }
  chosen.sort((a, b) => a.order - b.order);
  const evidence = [...new Set(chosen.map((fact) => fact.entry))].map((entry, i) => {
    const [first, ...others] = chosen.filter((fact) => fact.entry === entry);
    // The opening already said where.
    const start = i === 0 && entry === best.entry ? inFirstPerson(first.text) : withPlace(first, "At");
    return join(start, ...others.map((fact) => inFirstPerson(fact.text)));
  });
  if (evidence.length) evidence[0] = join(sentence("evidence", tone, seed), evidence[0]);

  const addressee = tidy(input.recipient ?? "") || (company ? `${company} hiring team` : "Hiring Manager");
  return {
    greeting: `Dear ${addressee},`,
    subject: role ? `Application for ${role}` : "Job application",
    paragraphs: [opening, ...evidence, projectText, join(...about), closing].filter(Boolean),
    signOff: signOffFor(tone),
  };
}
