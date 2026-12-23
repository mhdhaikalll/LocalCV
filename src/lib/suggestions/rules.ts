import { packFor, proposePack, vocabularyFor, type DisciplinePack } from "@/lib/disciplines";
import type { Evidence, TermResult, Vocabulary } from "@/lib/matching";
import {
  applyOrder,
  dateNeedsReview,
  isBlank,
  toPlain,
  type DateValue,
  type Entry,
  type Profile,
  type ResolvedResume,
  type Resume,
  type RichText,
  type SectionRole,
} from "@/lib/model";
import { readJob, type JobContext } from "./job";
import {
  contentWords,
  hasFigure,
  isFirstPerson,
  isSameClaim,
  replaceAt,
  replaceStart,
  wordCount,
} from "./text";
import type { Suggestion, SuggestionTarget } from "./types";
import { capitalise, followingVerbs, openingVerb, type VerbForms } from "./verbs";

export interface AnalysisInput {
  profile: Profile;
  resume: Resume;
  /** `resolveResume(profile, resume)`: only what is printed gets advice. */
  resolved: ResolvedResume;
  /** From the real preview, once it has been measured. */
  pages?: { pageCount: number; lastPageFill: number };
  /** Printed lines per point, also from the preview. */
  lines?: Readonly<Record<string, number>>;
}

/** One point or paragraph, with what the rules need to know about it. */
export interface Line {
  id: string;
  text: RichText;
  plain: string;
  target: SuggestionTarget;
  role: SectionRole;
  /** Absent in text sections. */
  entry?: Entry;
}

interface Context extends AnalysisInput {
  pack: DisciplinePack;
  vocabulary: Vocabulary;
  job?: JobContext;
  lineList: Line[];
}

type Rule = (context: Context) => Suggestion[];

/** Sections whose points should say what was achieved. */
const WORK_ROLES = new Set<SectionRole>([
  "experience", "engagements", "projects", "activities", "achievements", "awards",
]);
export const isWork = (line: Line) => WORK_ROLES.has(line.role);

const LONG_LINES = 2;
const LONG_WORDS = 38;

export function linesOf(resolved: ResolvedResume): Line[] {
  return resolved.sections.flatMap((section): Line[] => {
    if (section.kind === "text") {
      return section.items.map(({ id, text }) => ({
        id,
        text,
        plain: toPlain(text),
        role: section.role,
        target: { sectionId: section.id, itemId: id },
      }));
    }
    if (section.kind !== "entries") return [];
    return section.items.flatMap((entry) =>
      entry.points.map(({ id, text }) => ({
        id,
        text,
        plain: toPlain(text),
        role: section.role,
        entry,
        target: { sectionId: section.id, itemId: entry.id, childId: id },
      })),
    );
  });
}

const own = (rule: Suggestion["rule"], ...about: string[]) => [rule, ...about].join(":");
const quote = (words: string) => `“${words}”`;

function list(words: string[], joiner = "and"): string {
  return words.length < 2
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} ${joiner} ${words[words.length - 1]}`;
}

// ---- Wording ----

const weakPattern = (pack: DisciplinePack) =>
  new RegExp(`^(${pack.verbs.weak.join("|")})\\b[\\s:]*`, "i");

/** "Responsible for preparing" claims the work, so it can say "Prepared". */
const OWNS_THE_WORK = /^(?:responsible for|tasked with|in charge of|duties included)$/i;

/**
 * The line opening with its verb in another form, along with every verb that
 * goes with it. Undefined when that cannot be done with certainty.
 */
function changeOpening(
  line: Line,
  skip: number,
  verb: VerbForms & { word: string },
  to: "base" | "past",
): RichText | undefined {
  const start = skip + verb.word.length;
  const others = followingVerbs(line.plain.slice(start), verb.form);
  if (!others) return undefined;
  const text = others.reduceRight(
    (now, other) => replaceAt(now, start + other.at, other.word.length, other[to]),
    line.text,
  );
  return replaceStart(text, start, capitalise(verb[to]));
}

const weakOpening: Rule = ({ lineList, pack }) => {
  const pattern = weakPattern(pack);
  return lineList.filter(isWork).flatMap((line): Suggestion[] => {
    const match = line.plain.match(pattern);
    if (!match) return [];
    const verb = openingVerb(line.plain.slice(match[0].length));
    const to = line.entry?.current ? "base" : "past";
    const owned = OWNS_THE_WORK.test(match[1]) && verb?.form === "gerund" ? verb : undefined;
    const fixed = owned && capitalise(owned[to]);
    const text = owned && changeOpening(line, match[0].length, owned, to);
    return [
      {
        id: own("weak-opening", line.id),
        source: "rule",
        rule: "weak-opening",
        category: "wording",
        target: line.target,
        title: fixed ? `Start with ${quote(fixed)}` : "Start with what you did",
        reason: fixed
          ? `${quote(match[1])} describes a duty. ${quote(fixed)} says you did it.`
          : `${quote(match[1])} hides your part. If it is true, open with a verb such as ${list(pack.verbs.strong.slice(0, 3), "or")}.`,
        basedOn: line.plain,
        ...(text
          ? { operation: { op: "replaceText" as const, id: line.id, options: [text] } }
          : {}),
      },
    ];
  });
};

const tense: Rule = ({ lineList }) =>
  lineList.filter(isWork).flatMap((line): Suggestion[] => {
    if (!line.entry) return [];
    const verb = openingVerb(line.plain);
    if (!verb) return [];
    const { current } = line.entry;
    // Without an end date there is no telling whether it is over.
    if (!current && !line.entry.end) return [];
    // A current job may well mention something already finished.
    if (verb.form === "past" || (current && verb.form === "base")) return [];
    const to = current ? "base" : "past";
    const fixed = capitalise(verb[to]);
    const text = changeOpening(line, 0, verb, to);
    return [
      {
        id: own("tense", line.id),
        source: "rule",
        rule: "tense",
        category: "wording",
        target: line.target,
        title: `Change ${quote(verb.word)} to ${quote(fixed)}`,
        reason: `${
          current
            ? "Points in a current job read best as “Prepare”, not “Preparing” or “Prepares”."
            : "This job has ended, so its points belong in the past tense."
        }${text ? "" : " Change the other verbs in it to match."}`,
        basedOn: line.plain,
        ...(text
          ? { operation: { op: "replaceText" as const, id: line.id, options: [text] } }
          : {}),
      },
    ];
  });

const REPEATS = 4;

const repeatedOpening: Rule = ({ lineList, pack }) => {
  const byVerb = new Map<string, Line[]>();
  for (const line of lineList.filter(isWork)) {
    const verb = openingVerb(line.plain);
    if (verb) byVerb.set(verb.base, [...(byVerb.get(verb.base) ?? []), line]);
  }
  return [...byVerb].flatMap(([base, lines]): Suggestion[] => {
    if (lines.length < REPEATS) return [];
    const used = new Set(byVerb.keys());
    const others = pack.verbs.strong
      .filter((verb) => !used.has(openingVerb(verb)?.base ?? verb.toLowerCase()))
      .slice(0, 3);
    const last = lines[lines.length - 1];
    return [
      {
        id: own("repeated-opening", base),
        source: "rule",
        rule: "repeated-opening",
        category: "wording",
        target: last.target,
        title: `Vary ${quote(openingVerb(last.plain)!.word)}`,
        reason: `It opens ${lines.length} of your points.${others.length ? ` Where it is true, try ${list(others, "or")}.` : ""}`,
      },
    ];
  });
};

const firstPerson: Rule = ({ lineList }) =>
  lineList.flatMap((line): Suggestion[] => {
    if (!isFirstPerson(line.plain)) return [];
    const opening = line.plain.match(/^I(?:['’]ve| have)?\s+(?:also\s+)?/);
    const verb = opening && openingVerb(line.plain.slice(opening[0].length));
    // Only when removing "I" leaves nothing else to fix.
    const simple =
      opening && verb && !isFirstPerson(line.plain.slice(opening[0].length)) ? verb : undefined;
    return [
      {
        id: own("first-person", line.id),
        source: "rule",
        rule: "first-person",
        category: "wording",
        target: line.target,
        title: "Leave out “I”, “my” and “we”",
        reason: "Resumes are read as being about you, so these words only take up space.",
        basedOn: line.plain,
        ...(simple
          ? {
              operation: {
                op: "replaceText" as const,
                id: line.id,
                options: [
                  replaceStart(
                    line.text,
                    opening![0].length + simple.word.length,
                    capitalise(simple.word),
                  ),
                ],
              },
            }
          : {}),
      },
    ];
  });

// ---- Impact and length ----

/** Share of points with a figure that a field expects, from its own check. */
export function expectedFigures(pack: DisciplinePack): number {
  for (const { check } of pack.rubric) if (check.type === "numbers") return check.share;
  return 0.3;
}

const QUESTIONS_PER_ENTRY = 2;

const addNumber: Rule = ({ lineList, pack, vocabulary }) => {
  const byEntry = new Map<string, Line[]>();
  for (const line of lineList) {
    if (!isWork(line) || !line.entry) continue;
    byEntry.set(line.entry.id, [...(byEntry.get(line.entry.id) ?? []), line]);
  }
  return [...byEntry.values()].flatMap((lines) => {
    const without = lines.filter((line) => !hasFigure(line.plain, vocabulary));
    // Enough figures already: not every point needs one.
    if (1 - without.length / lines.length >= expectedFigures(pack)) return [];
    return without
      .flatMap((line): { specific: boolean; suggestion: Suggestion }[] => {
        const terms = new Set(vocabulary.find(line.plain).map((match) => match.termId));
        const specific = pack.metricPrompts.find((prompt) =>
          prompt.about.some((term) => terms.has(term.toLowerCase())),
        );
        const prompt = specific ?? pack.metricPrompts.find(({ about }) => about.length === 0);
        if (wordCount(line.plain) < 3) return [];
        return [
          {
            specific: specific !== undefined,
            suggestion: {
              id: own("add-number", line.id),
              source: "rule",
              rule: "add-number",
              category: "impact",
              target: line.target,
              title: "Add a number",
              reason: "A figure shows the size of what you did. A careful estimate is fine.",
              question: prompt?.question ?? "How many, how much or how often?",
            },
          },
        ];
      })
      .sort((a, b) => Number(b.specific) - Number(a.specific))
      .slice(0, QUESTIONS_PER_ENTRY)
      .map(({ suggestion }) => suggestion);
  });
};

const length: Rule = ({ lineList, lines }) =>
  lineList.filter((line) => line.entry && isWork(line)).flatMap((line): Suggestion[] => {
    const words = wordCount(line.plain);
    const printed = lines?.[line.id];
    if (printed === undefined ? words > LONG_WORDS : printed > LONG_LINES) {
      return [
        {
          id: own("too-long", line.id),
          source: "rule",
          rule: "too-long",
          category: "length",
          target: line.target,
          title: printed ? `Shorten this: it prints on ${printed} lines` : "Shorten this",
          reason: "Shorter points get read more often. Keep one idea, or split it in two.",
        },
      ];
    }
    if (words > 0 && words < 4) {
      return [
        {
          id: own("too-short", line.id),
          source: "rule",
          rule: "too-short",
          category: "impact",
          target: line.target,
          title: "Say a little more",
          reason: "Add what it was for, or what came of it.",
        },
      ];
    }
    return [];
  });

const duplicate: Rule = ({ lineList }) => {
  const seen: { line: Line; words: Set<string> }[] = [];
  return lineList.flatMap((line): Suggestion[] => {
    if (!line.entry) return [];
    const words = contentWords(line.plain);
    const first = seen.find((other) => isSameClaim(other.words, words));
    if (!first) {
      seen.push({ line, words });
      return [];
    }
    return [
      {
        id: own("duplicate", first.line.id, line.id),
        source: "rule",
        rule: "duplicate",
        category: "length",
        target: line.target,
        title: "Hide this repeated point",
        reason:
          first.line.entry!.id === line.entry.id
            ? "An earlier point in this entry says almost the same."
            : `${first.line.entry!.organisation || "An earlier entry"} has almost the same point.`,
        operation: { op: "hide", id: line.id },
        basedOn: line.plain,
      },
    ];
  });
};

// ---- Risk ----

const IC_NUMBER = /\b\d{6}-?\d{2}-?\d{4}\b/;
const COMPANY = /\b(?:[A-Z][\w&'’.-]*\s+){1,5}(?:Sdn\.? Bhd|Bhd|Berhad|PLT|LLP|Pte\.? Ltd|Ltd|Limited|Inc|PLC)\b/;
const TITLED_PERSON = /\b(?:Mr|Mrs|Ms|Mdm|Encik|En|Puan|Pn|Cik|Dato['’]?|Datuk|Datin|Tan Sri)\.?\s+[A-Z][a-z]+/;
const CASE_ABOUT =
  /\b(?:disciplin\w+|grievance|dismiss\w+|terminat\w+|harassment|misconduct|inquiry|investigat\w+)\b.*\b(?:of|against|by|involving|for)\s+(?!(?:Shah Alam|Kuala|Petaling|Subang|Johor|Pulau|Kota|Bukit|Port|Batu|Sungai|Seri|Sri|Negeri|Alor|Bandar|Taman|Human|Employment|Industrial|New|North|South|East|West)\b)[A-Z][a-z]+\s+(?:bin|binti|a\/[lp]|[A-Z][a-z]+)\b(?!\s+(?:plants?|offices?|branch|branches|sites?|factory|stores?|outlets?|teams?|departments?|[A-Z][a-z]+ (?:plant|office|branch)))/;
const PAY_AMOUNT =
  /\b(?:salary|salaries|wage|pay|gaji|bonus)\b(?!\s*roll)[^.]*?(?:RM|MYR|USD|SGD|\$)\s?\d[\d,.]*(?![\d,.]|\s*(?:million|billion|mil|m\b|bn))/i;

const confidential: Rule = ({ lineList, pack, resolved }) => {
  const check = pack.rubric.find((rule) => rule.check.type === "confidential");
  const about = check?.check.type === "confidential" ? check.check.about : undefined;
  const sections = resolved.sections.flatMap((s) => (s.kind === "entries" ? [s] : []));
  const employers = sections
    .filter((section) => section.role !== "engagements")
    .flatMap((section) => section.items.map((entry) => entry.organisation.trim().toLowerCase()))
    .filter(Boolean);
  const isEmployer = (name: string) =>
    employers.some((employer) => name.toLowerCase().includes(employer) || employer.includes(name.toLowerCase()));

  const warn = (id: string, target: SuggestionTarget, title: string, reason: string): Suggestion => ({
    id: own("confidential", id),
    source: "rule",
    rule: "confidential",
    category: "risk",
    target,
    title,
    reason,
  });

  const found = lineList.flatMap((line): Suggestion[] => {
    if (IC_NUMBER.test(line.plain)) {
      return [warn(line.id, line.target, "Remove the IC number", "Nobody needs one to read a resume, and it can be misused.")];
    }
    if (about === "people") {
      const person = TITLED_PERSON.test(line.plain) || CASE_ABOUT.test(line.plain);
      if (person) return [warn(line.id, line.target, "Leave out the person’s name", check!.advice)];
      if (PAY_AMOUNT.test(line.plain)) {
        return [warn(line.id, line.target, "Check that this pay figure can be shared", check!.advice)];
      }
    }
    const company = about === "clients" ? line.plain.match(COMPANY)?.[0] : undefined;
    return company && !isEmployer(company)
      ? [warn(line.id, line.target, `Can you name ${company}?`, check!.advice)]
      : [];
  });
  if (about === "clients") {
    for (const section of sections.filter(({ role }) => role === "engagements")) {
      for (const entry of section.items) {
        if (!COMPANY.test(entry.organisation)) continue;
        const target = { sectionId: section.id, itemId: entry.id };
        found.push(warn(entry.id, target, `Can you name ${entry.organisation}?`, check!.advice));
      }
    }
  }
  return found;
};

// ---- Structure ----

const dates: Rule = ({ resolved }) => {
  const shapes = new Set<string>();
  const unclear: Suggestion[] = [];
  const shape = (date: DateValue | undefined) => {
    // A year alone goes with anything.
    if (!date || date.month === undefined) return;
    const word = date.text.match(/[a-z]+/i)?.[0];
    shapes.add(word ? (word.length > 4 ? "January 2024" : "Jan 2024") : "01/2024");
  };
  for (const section of resolved.sections) {
    if (section.kind === "credentials") section.items.forEach((item) => shape(item.date));
    if (section.kind !== "entries") continue;
    for (const entry of section.items) {
      const end = entry.current ? undefined : entry.end;
      shape(entry.start);
      shape(end);
      const odd = [entry.start, end].find(dateNeedsReview);
      if (odd && section.role === "experience") {
        unclear.push({
          id: own("date-unclear", entry.id, odd.text.trim()),
          source: "rule",
          rule: "date-unclear",
          category: "structure",
          target: { sectionId: section.id, itemId: entry.id },
          title: `Write ${quote(odd.text.trim())} as a month and year`,
          reason: "Application systems may not understand it. “Mar 2021” is safe.",
        });
      }
    }
  }
  if (resolved.design.dateFormat !== "as-typed" || shapes.size < 2) return unclear;
  return [
    ...unclear,
    {
      id: own("date-formats"),
      source: "rule",
      rule: "date-formats",
      category: "structure",
      title: "Write every date the same way",
      reason: `Your dates mix ${list([...shapes])}. This prints them all as “Jan 2024”.`,
      operation: { op: "setDesign", patch: { dateFormat: "month-year" } },
    },
  ];
};

const sectionOrder: Rule = ({ profile, resume, resolved, pack }) => {
  // "General" is where everyone starts, so it says nothing about what they want.
  if (resume.discipline === "general") return [];
  const printed = new Set(resolved.sections.map((section) => section.id));
  const order = (rows: { sectionId?: string }[]) =>
    rows.flatMap(({ sectionId }) => (sectionId && printed.has(sectionId) ? [sectionId] : []));
  const { before, after } = proposePack(profile, resume, resume);
  const suggested = order(after);
  const moved = order(before).findIndex((id, i) => id !== suggested[i]);
  if (moved === -1) return [];
  const titles = new Map(after.map((row) => [row.sectionId, row.title]));
  return [
    {
      id: own("section-order", resume.discipline, ...(resume.track ? [resume.track] : []), resume.stage),
      source: "rule",
      rule: "section-order",
      category: "structure",
      title: `Use the suggested order for ${pack.label}`,
      reason: `That is ${list(suggested.map((id) => titles.get(id) ?? ""), "then")}.`,
      operation: {
        op: "applyPack",
        discipline: resume.discipline,
        ...(resume.track ? { track: resume.track } : {}),
        stage: resume.stage,
      },
    },
  ];
};

export const THIN_PAGE = 15;

const thinPage: Rule = ({ pages, resolved }) => {
  if (!pages || pages.pageCount < 2 || pages.lastPageFill >= THIN_PAGE) return [];
  const canTighten = resolved.design.spacing !== "compact";
  return [
    {
      id: own("thin-page", String(pages.pageCount)),
      source: "rule",
      rule: "thin-page",
      category: "length",
      title: `Try to fit it on ${pages.pageCount - 1} ${pages.pageCount === 2 ? "page" : "pages"}`,
      reason: `The last page is only ${pages.lastPageFill}% full.${canTighten ? " Tighter spacing may be enough." : " Hide a point or two."}`,
      ...(canTighten
        ? { operation: { op: "setDesign" as const, patch: { spacing: "compact" as const } } }
        : {}),
    },
  ];
};

// ---- The job post ----

const asked = (term: TermResult) => term.importance !== "mentioned";
const placeOf = ({ sectionId, itemId, childId }: Evidence): SuggestionTarget => ({
  sectionId,
  itemId,
  ...(childId ? { childId } : {}),
});

/** Whether any part of what holds this evidence is hidden, in this resume. */
export function isEvidenceHidden(resume: Resume, { sectionId, itemId, childId }: Evidence): boolean {
  const { hidden } = resume.selection;
  return (
    !resume.layout.some((place) => place.sectionId === sectionId && place.visible) ||
    hidden.includes(itemId) ||
    (childId !== undefined && hidden.includes(childId))
  );
}

/** In the profile but not on this resume: bring it back. */
const jobHidden: Rule = ({ job, resume }) => {
  const places = new Map<string, { evidence: Evidence; labels: string[] }>();
  for (const term of job?.match.terms ?? []) {
    if (term.status !== "hidden" || !asked(term) || !term.evidence[0]) continue;
    const [evidence] = term.evidence;
    const key = evidence.childId ?? evidence.itemId;
    const place = places.get(key) ?? { evidence, labels: [] };
    place.labels.push(term.label);
    places.set(key, place);
  }
  return [...places].flatMap(([id, { evidence, labels }]): Suggestion[] => {
    const target = placeOf(evidence);
    const base = { source: "rule" as const, category: "keywords" as const, target };
    if (isEvidenceHidden(resume, evidence)) {
      return [
        {
          ...base,
          id: own("job-show", id),
          rule: "job-show",
          title: `Show where you used ${list(labels)}`,
          reason: `The post asks for ${labels.length > 1 ? "these" : "it"}, and it is hidden in this resume.`,
          operation: { op: "show", ...target, itemId: evidence.itemId },
        },
      ];
    }
    if (!resume.overrides[id]) return [];
    return [
      {
        ...base,
        id: own("job-reworded", id),
        rule: "job-reworded",
        title: `Your original wording mentions ${list(labels)}`,
        reason: "The post asks for it, and the wording in this resume leaves it out.",
        operation: { op: "resetText", id },
      },
    ];
  });
};

const TOP_POINTS = 3;

/** Shown, but too far down an entry to be noticed. */
const jobMoveUp: Rule = ({ job, profile, resume, resolved }) => {
  if (!job) return [];
  const position = new Map<string, number>();
  for (const section of resolved.sections) {
    if (section.kind !== "entries") continue;
    for (const entry of section.items) entry.points.forEach((point, i) => position.set(point.id, i));
  }
  const byEntry = new Map<string, { sectionId: string; labels: string[]; ids: Set<string> }>();
  for (const term of job.match.terms) {
    if (term.status !== "shown" || term.importance !== "required") continue;
    const inPoints = term.evidence.filter((e) => e.childId && position.has(e.childId));
    if (!inPoints.length || inPoints.some((e) => position.get(e.childId!)! < TOP_POINTS)) continue;
    const [{ sectionId, itemId, childId }] = inPoints;
    const found = byEntry.get(itemId) ?? { sectionId, labels: [], ids: new Set() };
    found.labels.push(term.label);
    found.ids.add(childId!);
    byEntry.set(itemId, found);
  }
  return [...byEntry].flatMap(([entryId, { sectionId, labels, ids }]): Suggestion[] => {
    const section = profile.sections.find((candidate) => candidate.id === sectionId);
    const entry = section?.kind === "entries" && section.items.find((item) => item.id === entryId);
    if (!entry) return [];
    const order = applyOrder(entry.points, resume.selection.order[entryId]).map(({ id }) => id);
    return [
      {
        id: own("job-move-up", entryId, ...[...ids].sort()),
        source: "rule",
        rule: "job-move-up",
        category: "keywords",
        target: { sectionId, itemId: entryId, childId: [...ids][0] },
        title: `Move ${list(labels)} to the top`,
        reason: `The post asks for ${labels.length > 1 ? "these" : "it"}, and ${entry.organisation || "this entry"} only mentions it further down.`,
        operation: {
          op: "reorder",
          parentId: entryId,
          order: [...order.filter((id) => ids.has(id)), ...order.filter((id) => !ids.has(id))],
        },
      },
    ];
  });
};

/** The skill group a term belongs in, among those on this resume. */
function groupFor(term: TermResult, { profile, resume, vocabulary }: Context) {
  const heading = vocabulary.terms.get(term.termId)?.group.toLowerCase();
  const groups = resume.layout.flatMap((place) => {
    const section = profile.sections.find((candidate) => candidate.id === place.sectionId);
    if (!place.visible || section?.kind !== "skills") return [];
    return section.items
      .filter((group) => !resume.selection.hidden.includes(group.id))
      .map((group) => ({ sectionId: section.id, group }));
  });
  return groups.find(({ group }) => group.title.trim().toLowerCase() === heading) ?? groups[0];
}

/** Used at work, but missing from the skills list a recruiter searches. */
const jobAddSkill: Rule = (context) => {
  const { job, profile, resolved, vocabulary } = context;
  const listedHere = new Set(
    resolved.sections.filter(({ kind }) => kind === "skills").map(({ id }) => id),
  );
  const inProfile = new Set(
    profile.sections.flatMap((section) =>
      section.kind === "skills"
        ? section.items.flatMap(({ skills }) => skills.flatMap(({ text }) => vocabulary.lookup(text)))
        : [],
    ),
  );
  return (job?.match.terms ?? []).flatMap((term): Suggestion[] => {
    if (term.status !== "shown" || !asked(term)) return [];
    if (vocabulary.terms.get(term.termId)?.kind !== "skill") return [];
    if (term.evidence.some((evidence) => listedHere.has(evidence.sectionId))) return [];
    // Listed in the profile but hidden here is a choice someone made.
    if (inProfile.has(term.termId)) return [];
    const group = groupFor(term, context);
    if (!group || !term.evidence.some((e) => e.strength === "shown-in-work")) return [];
    return [
      {
        id: own("job-add-skill", term.termId),
        source: "rule",
        rule: "job-add-skill",
        category: "keywords",
        target: { sectionId: group.sectionId, itemId: group.group.id },
        title: `List ${term.label} under ${group.group.title.trim() || "your skills"}`,
        reason: "The post asks for it and your work shows it, but your skills do not.",
        operation: { op: "addSkill", groupId: group.group.id, skill: term.label },
      },
    ];
  });
};

/** Nothing in the profile. Only the user knows whether that is true. */
const jobMissing: Rule = (context) =>
  (context.job?.match.terms ?? []).flatMap((term): Suggestion[] => {
    if (term.status !== "missing" || !asked(term)) return [];
    const kind = context.vocabulary.terms.get(term.termId)?.kind ?? "skill";
    const group = kind === "skill" ? groupFor(term, context) : undefined;
    return [
      {
        id: own("job-missing", term.termId),
        source: "rule",
        rule: "job-missing",
        category: "keywords",
        ...(group ? { target: { sectionId: group.sectionId, itemId: group.group.id } } : {}),
        title: `No sign of ${term.label}`,
        reason:
          term.importance === "required" ? "The post says it is needed." : "The post says it would help.",
        question:
          kind === "credential"
            ? `Do you have ${term.label}, or are you working towards it?`
            : kind === "language"
              ? `Do you speak ${term.label}?`
              : `Have you used ${term.label}?`,
        ...(group
          ? { operation: { op: "addSkill" as const, groupId: group.group.id, skill: term.label } }
          : {}),
      },
    ];
  });

/** In the order a person should look at them. */
const RULES: Rule[] = [
  confidential,
  jobHidden,
  jobMoveUp,
  jobAddSkill,
  jobMissing,
  weakOpening,
  tense,
  firstPerson,
  addNumber,
  length,
  duplicate,
  repeatedOpening,
  sectionOrder,
  dates,
  thinPage,
];

export interface Advice {
  /** Without the ones the user rejected. */
  suggestions: Suggestion[];
  job?: JobContext;
  lines: Line[];
}

/** Everything the rules have to say. The same input always gives the same list. */
export function advise(input: AnalysisInput): Advice {
  const { profile, resume, resolved } = input;
  const job = readJob(profile, resolved);
  const context: Context = {
    ...input,
    job,
    pack: packFor(resume),
    vocabulary: vocabularyFor(resume.discipline, resume.target?.added),
    lineList: linesOf(resolved).filter((line) => !isBlank(line.text)),
  };
  const dismissed = new Set(resume.dismissed);
  return {
    suggestions: RULES.flatMap((rule) => rule(context)).filter(({ id }) => !dismissed.has(id)),
    ...(job ? { job } : {}),
    lines: context.lineList,
  };
}
