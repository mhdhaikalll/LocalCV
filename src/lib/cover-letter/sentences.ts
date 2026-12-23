import type { CoverLetterTone } from "@/lib/schema/cover-letter";

/**
 * Sentences for the letter drafted from a resume.
 *
 * House rules for every string here:
 * - it says nothing about the candidate that the resume may not back up: no
 *   years, no daily habits, no notice period;
 * - it fits any field, so no "stack" or "shipped";
 * - no dashes, and no "I am writing to apply for" or "to express my interest";
 * - every opening names the role and the company.
 */
type Bank = Record<CoverLetterTone, string[]>;

export const FALLBACK_COMPANY = "your company";
export const FALLBACK_ROLE = "open";

const OPENING: Bank = {
  direct: [
    "I am applying for the {role} role at {company} because it matches work I have already done well.",
    "The {role} role at {company} lines up closely with my experience.",
    "I would like to bring my experience to {company} in the {role} role.",
    "My experience is a direct answer to what {company} needs in the {role} role.",
  ],
  warm: [
    "The {role} role at {company} is the kind of work I want to be doing next.",
    "I was glad to see the {role} role at {company}, because it fits what I do best.",
    "I would enjoy joining {company} in the {role} role, and I have the record to show why.",
    "What drew me to {company} is the {role} role, which describes work I care about.",
  ],
  formal: [
    "Please consider my application for the {role} position at {company}.",
    "I wish to be considered for the {role} position at {company}.",
    "I am pleased to submit my application for the {role} position at {company}.",
    "This letter sets out my application for the {role} position at {company}.",
  ],
};

/** Leads into one achievement, which follows after the colon. */
const HIGHLIGHT: Bank = {
  direct: [
    "The clearest example: {fact}",
    "One result worth starting with: {fact}",
    "The work I would point to first: {fact}",
    "Most relevant here: {fact}",
  ],
  warm: [
    "The work I am proudest of: {fact}",
    "A good example of how I work: {fact}",
    "One thing I would enjoy talking about: {fact}",
    "The work that best shows what I bring: {fact}",
  ],
  formal: [
    "One relevant example: {fact}",
    "A representative achievement: {fact}",
    "By way of illustration: {fact}",
    "One example from my record: {fact}",
  ],
};

const EVIDENCE: Bank = {
  direct: [
    "That was not the only relevant work.",
    "The rest of my record points the same way.",
    "Other parts of my record are just as relevant.",
  ],
  warm: [
    "There is more I would like to mention.",
    "The same pattern shows up elsewhere in my record.",
    "The rest of my record tells a similar story.",
  ],
  formal: [
    "Further relevant experience is set out below.",
    "The following results may also be of interest.",
    "Further evidence from my record follows.",
  ],
};

/** Only used with skills that the job post asks for and the resume lists. */
const MATCHING_SKILLS: Bank = {
  direct: [
    "Of what the post asks for, I bring {skills}.",
    "The post asks for {skills}, which I have worked with before.",
  ],
  warm: [
    "It is a good match on the specifics too: the post mentions {skills}, which I know well.",
    "I was glad to see {skills} in the post, which I have worked with before.",
  ],
  formal: [
    "Of the listed requirements, my experience covers {skills}.",
    "The position calls for {skills}, which form part of my experience.",
  ],
};

const SKILLS: Bank = {
  direct: ["My main strengths are {skills}."],
  warm: ["I am at my best working with {skills}."],
  formal: ["My principal areas of experience are {skills}."],
};

const PROJECT: Bank = {
  direct: ["My project {project} shows the same approach: {fact}", "I also worked on {project}: {fact}"],
  warm: ["One project I am fond of is {project}: {fact}", "I also enjoyed working on {project}: {fact}"],
  formal: ["A relevant project is {project}: {fact}", "My project work includes {project}: {fact}"],
};

const CLOSING: Bank = {
  direct: [
    "I would welcome a conversation about the role.",
    "I would be glad to go through any of this in person.",
    "I am happy to talk through any of the above at a time that suits you.",
  ],
  warm: [
    "I would love to talk about the role and where I could help first.",
    "I hope we get the chance to speak about the role.",
    "I would enjoy hearing more about the role and the team.",
  ],
  formal: [
    "I am available for interview at your convenience.",
    "I would welcome the opportunity to discuss my application further.",
    "I would be pleased to provide further detail at interview.",
  ],
};

const SIGN_OFF: Record<CoverLetterTone, string> = {
  direct: "Sincerely,",
  warm: "Best regards,",
  formal: "Yours sincerely,",
};

const BANKS = {
  opening: OPENING,
  highlight: HIGHLIGHT,
  evidence: EVIDENCE,
  matchingSkills: MATCHING_SKILLS,
  skills: SKILLS,
  project: PROJECT,
  closing: CLOSING,
};
export type Slot = keyof typeof BANKS;

/** FNV-1a, so the same job always gets the same sentences, in every browser. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return value;
}

/** A sentence chosen by `seed`, filled in one pass so text with braces is safe. */
export function sentence(
  slot: Slot,
  tone: CoverLetterTone,
  seed: string,
  values: Record<string, string> = {},
): string {
  const variants = BANKS[slot][tone];
  return variants[hash(`${slot}:${seed}`) % variants.length].replace(
    /\{(\w+)\}/g,
    (whole, key: string) => values[key] ?? whole,
  );
}

export const signOffFor = (tone: CoverLetterTone): string => SIGN_OFF[tone];

/** Every sentence, for the test that checks the house rules. */
export function allSentences(): { slot: Slot; text: string }[] {
  return (Object.entries(BANKS) as [Slot, Bank][]).flatMap(([slot, bank]) =>
    Object.values(bank).flatMap((list) => list.map((text) => ({ slot, text }))),
  );
}
