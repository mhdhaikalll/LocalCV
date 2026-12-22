import type { TermMatch, Vocabulary } from "./vocabulary";

export type Importance = "required" | "preferred" | "mentioned";

/** One line of the post that asks something of the candidate. */
export interface Requirement {
  id: string;
  text: string;
  importance: Importance;
  /** Terms named in this line, in reading order. */
  termIds: string[];
  /** Groups where one is enough: "ACCA, CPA or CIMA". */
  anyOf: string[][];
}

export interface JobTerm {
  termId: string;
  /** The strongest of the lines naming it. */
  importance: Importance;
  count: number;
  requirementIds: string[];
}

export interface JobPost {
  title: string;
  requirements: Requirement[];
  /** Most important first, then in reading order. */
  terms: JobTerm[];
  /** The longest stated: "10 years, 5 of them leading" asks for 10. */
  years?: { min: number; max?: number };
}

type Part = "duties" | "required" | "preferred" | "ignored" | "intro";

/**
 * Section headings, English and Malay. Order matters: "Preferred qualifications"
 * must not be read as "Qualifications". Benefits and company text are ignored,
 * because "EPF and SOCSO provided" would otherwise read as payroll experience.
 */
const HEADINGS: [Part, RegExp][] = [
  [
    "preferred",
    /nice[- ]to[- ]have|good to have|preferred|desired|desirable|bonus (?:points|skills|if)|would be (?:great|a plus)|added advantage|kelebihan/i,
  ],
  [
    "ignored",
    /(?<!compensation (?:and|&) )benefits(?! admin)|perks|what (?:we|you'?ll) (?:offer|get)|we offer|why (?:join|work|you'?ll love)|about (?!you\b|(?:the|this) (?:role|job|position|opportunity|team))|who we are(?! looking)|our (?:values|culture|mission)|company (?:overview|profile|description)|how to apply|application process|equal opportunit|(?:compensation|salary|pay|equity)(?: range| details| transparency| package)?$|(?:base|annual) (?:pay|salary)|our commitment|take care of you|belonging|flexible work|fraudulent|hiring process|total rewards(?: philosophy)?$|accommodations?|privacy|disclosure|faedah|manfaat|tentang kami|cara memohon/i,
  ],
  [
    "required",
    /requirements?|qualifications?|what (?:you'?ll (?:need|bring)|you need|you bring|you have|we'?re looking for|we are looking for|we look for)|you (?:have|are|bring|may be|might be)|looking for (?:someone|people|candidates)|excited about you|(?:great|good) fit|you should apply|ideal candidate|who (?:you are|we are looking for|we'?re looking for)|(?:your|ideal|candidate) (?:profile|candidate|background|experience)|must[- ]haves?|skills|experience|education|about you|syarat|kelayakan|keperluan|kemahiran/i,
  ],
  [
    "duties",
    /responsibilit|duties|what you(?:'ll| will)|you(?:'ll| will)|the role|job (?:description|scope|purpose|summary|overview)|scope of work|role|tasks|day[- ]to[- ]day|the (?:position|opportunity|job)|the successful candidate will|how you|tanggungjawab|tugas|skop kerja/i,
  ],
];

const BULLET = /^\s*(?:[-*•·▪●○◦‣–—✓✔]|\(?\d{1,2}[.)]|\(?[a-z][.)])\s+/i;
const PREFERRED =
  /\b(?:nice to have|(?:is|are|be|as) an? (?:\w+ )?(?:plus|advantage|bonus|asset)|added advantage|advantageous|preferred|preferably|desirable|ideally|bonus if|kelebihan|diutamakan)\b/i;
/**
 * Benefit wording that turns up outside a benefits section. Not looked for in
 * duties, where "annual leave" is something an HR candidate manages.
 */
const OFFERED =
  /\b(?:we (?:offer|provide)|(?:is|are) provided|(?:shift|meal|travel|transport|phone|parking|monthly) allowance|medical (?:and|coverage|benefits|leave)|annual leave|(?:EPF|KWSP) \d|equal opportunity employer|without regard to|reasonable accommodation)/i;

/** "Experience with Kafka" is a requirement; "Experience" is a heading. */
const CONTENT_START = /^(?:\w+ ){0,2}(?:experience|skills?|knowledge|background|education|role)\s+(?:with|in|of|using|as|working)\b/i;

const wordCount = (text: string) => text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

/**
 * The part a line opens, if it is a heading. Pasted posts lose their formatting,
 * so this goes by wording, and is stricter for a line with neither a colon nor
 * a blank line before it.
 */
function headingPart(line: string, previous?: string): Part | undefined {
  // "You will…" opens a list just as "You will:" does.
  const colon = /(?:[:：…]|\.\.\.)\s*$/.test(line);
  const text = line.replace(/[:：…\s]+$|\.\.\.\s*$/, "").trim();
  if (!text || text.length > 60 || wordCount(text) > 10) return undefined;
  if (!colon && (BULLET.test(line) || /[.;,]/.test(text) || CONTENT_START.test(text))) {
    return undefined;
  }
  for (const [part, pattern] of HEADINGS) {
    const match = text.match(pattern);
    if (!match) continue;
    const apart = colon || !previous?.trim();
    const others = wordCount(text) - wordCount(match[0]);
    return others <= (apart ? 5 : 1) ? part : undefined;
  }
  return undefined;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const MORE = "(?:\\s*(?:\\+|or more|and above|or above|plus))?";
const COUNT = `(\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")})`;
const YEARS = new RegExp(
  `\\b${COUNT}(?:\\s*\\(\\d+\\))?(?:\\s*(?:-|–|—|to)\\s*${COUNT})?${MORE}\\s*(?:years?|yrs?|tahun)\\b(?![\\s-]*old)`,
  "gi",
);

function statedYears(line: string): { min: number; max?: number }[] {
  const value = (word: string) => NUMBER_WORDS[word.toLowerCase()] ?? Number(word);
  return [...line.matchAll(YEARS)]
    .map((m) => ({ min: value(m[1]), ...(m[2] ? { max: value(m[2]) } : {}) }))
    .filter(({ min }) => min > 0 && min <= 25);
}

/** Terms joined only by commas, slashes and "or", with at least one "or". */
function alternatives(line: string, matches: TermMatch[], vocabulary: Vocabulary): string[][] {
  const isCredential = (match: TermMatch) =>
    vocabulary.terms.get(match.termId)?.kind === "credential";
  const groups: string[][] = [];
  let run: TermMatch[] = [];
  let hasOr = false;
  const close = () => {
    const ids = [...new Set(run.map((match) => match.termId))];
    if (hasOr && ids.length > 1) groups.push(ids);
    run = [];
    hasOr = false;
  };
  for (const match of matches) {
    const last = run[run.length - 1];
    if (last) {
      const between = line.slice(last.end, match.start);
      const both = isCredential(last) && isCredential(match);
      if (match.start === last.start) {
        // One name for two qualifications: "SHRM certified".
        hasOr ||= both;
      } else if (/^[\s,/()]*(?:(?:or|atau)\b(?:\s+an?\b)?)?[\s(]*$/i.test(between)) {
        // "ACCA/CPA" means either; "AP/AR" means both.
        hasOr ||= /\b(?:or|atau)\b/i.test(between) || (both && between.includes("/"));
      } else close();
    }
    run.push(match);
  }
  close();
  return groups;
}

const RANK: Record<Importance, number> = { required: 0, preferred: 1, mentioned: 2 };

function findTitle(lines: string[]): string {
  for (const line of lines.slice(0, 12)) {
    const labelled = line.match(/^\s*(?:job title|position|role|jawatan)\s*[:：]\s*(.+)$/i);
    if (labelled) return labelled[1].trim();
  }
  const first = lines.find((line) => line.trim() !== "")?.trim() ?? "";
  const isTitle =
    first.length <= 90 && !/[.!?:]$/.test(first) && !BULLET.test(first) && !headingPart(first);
  return isTitle ? first : "";
}

export function parseJobPost(text: string, vocabulary: Vocabulary): JobPost {
  const lines = text
    .replace(/\r\n?/g, "\n")
    // Also keeps the patterns below fast on a paste full of blank space.
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/[‘’]/g, "'")
    // Some sites paste each bullet on a line of its own, above its text.
    .replace(/^([ \t]*[-*•·▪●○◦‣–])[ \t]*\n+(?=[ \t]*[\p{L}\p{N}])/gmu, "$1 ")
    .split("\n");
  const title = findTitle(lines);
  const requirements: Requirement[] = [];
  const terms = new Map<string, JobTerm>();
  const years: { min: number; max?: number }[] = [];
  /** Often about the company ("20 years of experience"), so only a fallback. */
  const introYears: typeof years = [];
  let part: Part = "intro";

  lines.forEach((line, index) => {
    if (line.trim() === "") return;
    // The title may contain "role" or "experience" without opening a section.
    if (line.trim() !== title) {
      const next = headingPart(line, lines[index - 1]);
      if (next) {
        part = next;
        return;
      }
      // "Requirements: three years of experience"
      const label = BULLET.test(line) ? null : line.match(/^\s*([^:：]{3,40})[:：]\s+\S/);
      part = (label && headingPart(`${label[1]}:`)) || part;
    }
    if (part === "ignored" || (part !== "duties" && OFFERED.test(line))) return;

    const content = line.replace(BULLET, "").trim();
    const matches = vocabulary.find(content);
    const importance: Importance =
      part === "preferred" || (part === "required" && PREFERRED.test(content))
        ? "preferred"
        : part === "required"
          ? "required"
          : "mentioned";
    if (part !== "intro") years.push(...statedYears(content));
    else if (/experience|pengalaman/i.test(content)) introYears.push(...statedYears(content));

    const termIds = [...new Set(matches.map((match) => match.termId))];
    // Introductions name terms but ask for nothing, unless the post has no
    // headings we know and goes straight to a list.
    const id = `r${index}`;
    const asks = part !== "intro" || BULLET.test(line);
    if (asks) {
      const anyOf = alternatives(content, matches, vocabulary);
      requirements.push({ id, text: content, importance, termIds, anyOf });
    }
    for (const { termId } of matches) {
      const term: JobTerm = terms.get(termId) ?? { termId, importance, count: 0, requirementIds: [] };
      term.count++;
      if (RANK[importance] < RANK[term.importance]) term.importance = importance;
      if (asks && !term.requirementIds.includes(id)) term.requirementIds.push(id);
      terms.set(termId, term);
    }
  });

  const stated = years.length ? years : introYears;
  const asked = stated.length
    ? stated.reduce((most, next) => (next.min > most.min ? next : most))
    : undefined;
  return {
    title,
    requirements,
    terms: [...terms.values()].sort((a, b) => RANK[a.importance] - RANK[b.importance]),
    ...(asked ? { years: asked } : {}),
  };
}
