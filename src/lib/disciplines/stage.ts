import { toPlain, type DateValue, type Entry, type Profile, type Stage } from "@/lib/model";

export interface StageSuggestion {
  stage: Stage;
  /** Working time outside internships, with overlapping jobs counted once. */
  months: number;
  studying: boolean;
  /** False when some jobs have dates we could not read, so it may be too low. */
  complete: boolean;
}

const ENTRY_BELOW_MONTHS = 24;
/** Someone still studying is entry level for longer. */
const STUDYING_ENTRY_BELOW_MONTHS = 36;
const SENIOR_FROM_MONTHS = 96;

const INTERNSHIP =
  /\bintern(?:ship)?\b|\bindustrial (?:training|trainee|attachment)\b|\bpraktikal\b|\blatihan industri\b/i;

/** Months since year 0. A year alone counts as its middle. */
function monthIndex(date: DateValue | undefined): number | undefined {
  return date?.year === undefined ? undefined : date.year * 12 + (date.month ?? 7) - 1;
}

function period(entry: Entry, now: number): [start: number, end: number] | undefined {
  const start = monthIndex(entry.start);
  if (start === undefined) return undefined;
  if (entry.current) return [start, now];
  const end = monthIndex(entry.end);
  if (end === undefined) return undefined;
  // "2022 – 2022" is some part of a year, not none of it.
  const wholeYear = entry.start?.month === undefined && entry.end?.month === undefined;
  return [start, Math.min(end, now) + (wholeYear && start === end ? 5 : 0)];
}

/** A starting point for the user to confirm, never applied on its own. */
export function suggestStage(profile: Profile, today = new Date()): StageSuggestion {
  const now = today.getFullYear() * 12 + today.getMonth();
  const entries = (role: "experience" | "education") =>
    profile.sections.flatMap((section) =>
      section.role === role && section.kind === "entries" ? section.items : [],
    );

  const jobs = entries("experience").filter((entry) => !INTERNSHIP.test(toPlain(entry.title)));
  const periods = jobs.map((entry) => period(entry, now));
  const known = periods
    .filter((range) => range !== undefined)
    .sort(([a], [b]) => a - b);

  let months = 0;
  let countedTo = -Infinity;
  for (const [start, end] of known) {
    // The final month was worked too.
    const from = Math.max(start, countedTo);
    if (end + 1 > from) months += end + 1 - from;
    countedTo = Math.max(countedTo, end + 1);
  }

  const studying = entries("education").some(
    (entry) => entry.current || (monthIndex(entry.end) ?? -Infinity) > now,
  );
  const entryBelow = studying ? STUDYING_ENTRY_BELOW_MONTHS : ENTRY_BELOW_MONTHS;
  return {
    stage: months >= SENIOR_FROM_MONTHS ? "senior" : months < entryBelow ? "entry" : "mid",
    months,
    studying,
    complete: periods.every((range) => range !== undefined),
  };
}
