import type { ResolvedResume } from "@/lib/model";
import type { CoverLetter } from "@/lib/schema/cover-letter";
import { resumeText } from "./resume-text";
import { stems, wordCount } from "./words";

export interface LetterCheck {
  id: "company" | "role" | "length" | "greeting" | "opening" | "page" | "claims" | "placeholders";
  label: string;
  passed: boolean;
  /** What to do about it, or why it matters. */
  advice: string;
  /** What was found, e.g. "268 words". */
  detail?: string;
}

export const MIN_WORDS = 180;
export const MAX_WORDS = 420;

const GENERIC_GREETING = /to whom it may concern|dear\s+sir\s*(?:\/|or)?\s*madam/i;
const FILLER_OPENING = /i am writing to (?:apply|express my interest)/i;
const PLACEHOLDER = /\[[^\]\n]{1,40}\]|\{\{|lorem ipsum|\bxxx+\b/i;

export const letterBody = (letter: Pick<CoverLetter, "paragraphs">) => letter.paragraphs.join("\n\n");

const numbersIn = (text: string) =>
  (text.match(/\d[\d.,]*/g) ?? []).map((value) => value.replace(/[.,]+$/, ""));

/**
 * Figures the resume does not have. A number the candidate cannot explain in an
 * interview is the worst thing a letter can contain. Names count as known, so
 * "3M" or "Grade 41" in the job itself is not a claim.
 */
export function unsupportedNumbers(
  letter: Pick<CoverLetter, "paragraphs">,
  resume: ResolvedResume,
  names = "",
): string[] {
  const known = new Set(numbersIn(`${resumeText(resume)}\n${names}`));
  return [...new Set(numbersIn(letterBody(letter)))].filter((value) => !known.has(value));
}

/** Whether every word of the role is there, in any order and light rewording. */
export function namesRole(body: string, role: string): boolean {
  const present = new Set(stems(body));
  return stems(role).every((word) => present.has(word));
}

export function checkLetter(
  letter: CoverLetter,
  resume: ResolvedResume,
  job: { company: string; jobTitle: string },
  /** From the preview, once it has been measured. */
  pages?: number,
): LetterCheck[] {
  const body = letterBody(letter);
  const words = wordCount(body);
  const company = job.company.trim();
  const role = job.jobTitle.trim();
  const unsupported = unsupportedNumbers(letter, resume, `${company} ${role}`);
  const placeholder = [letter.subject ?? "", letter.greeting, body].join("\n").match(PLACEHOLDER);

  return [
    {
      id: "company",
      label: "Names the company",
      passed: company !== "" && body.toLowerCase().includes(company.toLowerCase()),
      advice: company
        ? `Mention ${company}, so it does not read like a letter sent to everyone.`
        : "Add the company, so it does not read like a letter sent to everyone.",
    },
    {
      id: "role",
      label: "Names the role",
      passed: role !== "" && namesRole(body, role),
      advice: role ? `Mention the ${role} role.` : "Add the job title.",
    },
    {
      id: "claims",
      label: "Every number is on your resume",
      passed: unsupported.length === 0,
      advice: `Not on your resume: ${unsupported.slice(0, 5).join(", ")}. Be ready to explain every figure, or take it out.`,
    },
    {
      id: "placeholders",
      label: "Nothing left to fill in",
      passed: !placeholder,
      advice: `Replace “${placeholder?.[0] ?? ""}”.`,
    },
    {
      id: "length",
      label: "A good length",
      passed: words >= MIN_WORDS && words <= MAX_WORDS,
      advice:
        words < MIN_WORDS
          ? `Aim for at least ${MIN_WORDS} words. Say why you want this job, which your resume cannot.`
          : `Aim for at most ${MAX_WORDS} words. Keep what matters for this job.`,
      detail: `${words} words`,
    },
    {
      id: "greeting",
      label: "Greets someone",
      passed: letter.greeting.trim() !== "" && !GENERIC_GREETING.test(letter.greeting),
      advice: "Use a name if you can find one, or the company's hiring team.",
    },
    {
      id: "opening",
      label: "Opens with something to say",
      passed: !FILLER_OPENING.test(body),
      advice: "Drop “I am writing to”. Start with the role and why you fit it.",
    },
    ...(pages === undefined
      ? []
      : [
          {
            id: "page" as const,
            label: "Fits one page",
            passed: pages === 1,
            advice: "Shorten it. A second page takes attention from your resume.",
            detail: pages === 1 ? "1 page" : `${pages} pages`,
          },
        ]),
  ];
}
