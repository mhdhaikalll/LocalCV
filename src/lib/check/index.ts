import { DISCIPLINE_PACKS, vocabularyFor, type RubricCheck } from "@/lib/disciplines";
import type { ResolvedResume, SectionRole } from "@/lib/model";
import {
  hasFigure,
  isWork,
  type Advice,
  type AnalysisInput,
  type RuleId,
  type SuggestionTarget,
} from "@/lib/suggestions";

export type CheckGroup = "content" | "writing" | "layout" | "field" | "job";

export interface CheckItem {
  id: string;
  group: CheckGroup;
  label: string;
  /** What to do about it. */
  advice: string;
  /** 0 to 1. */
  score: number;
  weight: number;
  /** "4 of 10 points", where counting makes sense. */
  detail?: string;
  /** Where to start fixing it. */
  target?: SuggestionTarget;
}

export interface CheckResult {
  /** 0 to 100. */
  score: number;
  items: CheckItem[];
}

const MAX_PAGES = { entry: 1, mid: 2, senior: 3 } as const;

/**
 * Scores a resume against what its field looks for. It does not imitate any
 * application system. A check that does not apply is left out, never passed.
 */
export function checkResume(
  { resolved, resume, pages }: AnalysisInput,
  { suggestions, job, lines }: Advice,
): CheckResult {
  const items: CheckItem[] = [];
  const add = (item: CheckItem | undefined) => item && items.push(item);
  const { contact, sections } = resolved;
  const pack = DISCIPLINE_PACKS[resume.discipline];
  const work = lines.filter(isWork);
  const withRole = (role: SectionRole) => sections.filter((section) => section.role === role);

  /** Share of points a rule has nothing to say about. */
  const free = (rules: RuleId[], among = work) => {
    if (!among.length) return undefined;
    const ids = new Set(among.map((line) => line.id));
    const flagged = suggestions.filter(
      ({ rule, target }) => rules.includes(rule) && ids.has(target?.childId ?? target?.itemId ?? ""),
    );
    const count = new Set(flagged.map(({ target }) => target!.childId ?? target!.itemId)).size;
    return {
      score: 1 - count / among.length,
      ...(count ? { detail: `${count} of ${among.length} to fix`, target: flagged[0].target } : {}),
    };
  };
  const first = (rule: RuleId) => suggestions.find((suggestion) => suggestion.rule === rule);

  // ---- Content ----

  const missing = [
    !contact.name.trim() && "name",
    !contact.email.trim() && "email",
    !contact.phone.trim() && "phone",
    !contact.location.trim() && "location",
  ].filter((part) => part !== false);
  add({
    id: "contact",
    group: "content",
    label: "You can be reached",
    advice: `Add your ${missing.join(", ")}.`,
    score: 1 - missing.length / 4,
    weight: 3,
    target: { sectionId: "contact" },
  });
  add({
    id: "summary",
    group: "content",
    label: "Opens with a summary",
    advice: "Add two or three lines on what you do and what you are best at.",
    score: withRole("summary").length ? 1 : 0,
    weight: 1,
  });
  add({
    id: "work",
    group: "content",
    label: "Shows what you have done",
    advice:
      resume.stage === "entry"
        ? "Add jobs, internships, projects or activities, with two or three points each."
        : "Add your jobs, with three or more points for the recent ones.",
    score: Math.min(1, work.length / (resume.stage === "entry" ? 4 : 6)),
    weight: 3,
    detail: `${work.length} points`,
  });

  // ---- Writing ----

  const writing = (
    id: string,
    label: string,
    advice: string,
    weight: number,
    rules: RuleId[],
    among = work,
  ) => {
    const result = free(rules, among);
    if (result) add({ id, group: "writing", label, advice, weight, ...result });
  };
  writing("openings", "Points open with what you did", "Start points with a verb that says your part.", 2, ["weak-opening"]);
  writing("tense", "Past jobs are in the past tense", "Use the past tense for jobs that have ended.", 1, ["tense"]);
  writing("person", "Leaves out “I” and “my”", "Drop “I”, “my” and “we”.", 1, ["first-person"], lines);
  writing("length", "Points are a good length", "Keep points between four words and two printed lines.", 2, ["too-long", "too-short"]);
  writing("repeats", "Nothing is said twice", "Hide points that repeat another.", 1, ["duplicate"]);

  // ---- Layout ----

  if (pages) {
    const limit = MAX_PAGES[resume.stage];
    const thin = first("thin-page");
    add({
      id: "pages",
      group: "layout",
      label: "A good number of pages",
      advice:
        pages.pageCount > limit
          ? `Aim for ${limit === 1 ? "one page" : `${limit} pages or fewer`} at your stage. Hide older or weaker points.`
          : "The last page is nearly empty. Tighten the spacing or hide a point.",
      score: pages.pageCount > limit ? Math.max(0, 1 - (pages.pageCount - limit) / 2) : thin ? 0.5 : 1,
      weight: 2,
      detail: pages.pageCount === 1 ? "1 page" : `${pages.pageCount} pages`,
    });
  }
  const unclear = first("date-unclear");
  const mixed = first("date-formats");
  if (sections.some((section) => section.kind === "entries")) {
    add({
      id: "dates",
      group: "layout",
      label: "Dates are clear and consistent",
      advice: unclear ? "Write dates as a month and year." : "Write every date the same way.",
      score: unclear ? 0 : mixed ? 0.5 : 1,
      weight: 1,
      ...(unclear?.target ? { target: unclear.target } : {}),
    });
  }

  // ---- The field ----

  for (const rule of pack.rubric) {
    if (rule.stages && !rule.stages.includes(resume.stage)) continue;
    const result = runFieldCheck(rule.check, resolved, () => ({
      vocabulary: vocabularyFor(resume.discipline, resume.target?.added),
      work,
      risk: first("confidential")?.target,
      risky: first("confidential") !== undefined,
    }));
    if (!result) continue;
    const { id, label, advice, weight } = rule;
    add({ id, group: "field", label, advice, weight, ...result });
  }

  // ---- The job post, only when there is one ----

  if (job) {
    for (const [importance, label, weight] of [
      ["required", "Shows what the post requires", 4],
      ["preferred", "Shows what the post would like", 1],
    ] as const) {
      const terms = job.match.terms.filter((term) => term.importance === importance);
      if (!terms.length) continue;
      const met = terms.filter(({ status }) => status === "shown" || status === "alternative");
      const gaps = terms.filter((term) => !met.includes(term)).map((term) => term.label);
      add({
        id: `job-${importance}`,
        group: "job",
        label,
        advice: `Not shown: ${gaps.slice(0, 6).join(", ")}${gaps.length > 6 ? ` and ${gaps.length - 6} more` : ""}. Add only what is true.`,
        score: met.length / terms.length,
        weight,
        detail: `${met.length} of ${terms.length}`,
      });
    }
  }

  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const earned = items.reduce((sum, item) => sum + item.weight * item.score, 0);
  return { score: total ? Math.round((earned / total) * 100) : 0, items };
}

function runFieldCheck(
  check: RubricCheck,
  { sections, contact }: ResolvedResume,
  facts: () => {
    vocabulary: ReturnType<typeof vocabularyFor>;
    work: Advice["lines"];
    risk?: SuggestionTarget;
    risky: boolean;
  },
): Pick<CheckItem, "score" | "detail" | "target"> | undefined {
  switch (check.type) {
    case "section":
      return { score: sections.some((section) => section.role === check.role) ? 1 : 0 };
    case "field": {
      const entries = sections.flatMap((section) =>
        section.kind === "entries" && section.role === check.role
          ? section.items.map((entry) => ({ entry, sectionId: section.id }))
          : [],
      );
      if (!entries.length) return undefined;
      const without = entries.filter(
        ({ entry }) => !entry.fields.some((field) => field.key === check.key && field.value.trim()),
      );
      return {
        score: 1 - without.length / entries.length,
        ...(without[0]
          ? { target: { sectionId: without[0].sectionId, itemId: without[0].entry.id } }
          : {}),
      };
    }
    case "numbers": {
      const { work, vocabulary } = facts();
      if (!work.length) return undefined;
      const without = work.filter((line) => !hasFigure(line.plain, vocabulary));
      const count = work.length - without.length;
      const score = Math.min(1, count / work.length / check.share);
      return {
        score,
        detail: `${count} of ${work.length} points`,
        ...(score < 1 && without[0] ? { target: without[0].target } : {}),
      };
    }
    case "skills": {
      const groups = sections.flatMap((section) =>
        section.kind === "skills" ? section.items.map((group) => ({ group, id: section.id })) : [],
      );
      const count = groups.reduce((sum, { group }) => sum + group.skills.length, 0);
      return {
        score: Math.min(1, count / check.min),
        detail: `${count} listed`,
        ...(groups[0] ? { target: { sectionId: groups[0].id, itemId: groups[0].group.id } } : {}),
      };
    }
    case "link": {
      const inEntry = sections.some(
        (section) => section.kind === "entries" && section.items.some((entry) => entry.link?.url),
      );
      const linked = contact.github.trim() || contact.website.trim() || inEntry;
      return { score: linked ? 1 : 0, target: { sectionId: "contact" } };
    }
    case "confidential": {
      const { risk, risky, work } = facts();
      if (!work.length) return undefined;
      return { score: risky ? 0 : 1, ...(risk ? { target: risk } : {}) };
    }
  }
}
