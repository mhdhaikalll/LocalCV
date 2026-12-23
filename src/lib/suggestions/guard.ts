import { vocabularyFor } from "@/lib/disciplines";
import { withImplied } from "@/lib/matching";
import { normalizeRichText, type Profile, type RichText, type Run } from "@/lib/model";
import { profileText } from "./profile-text";
import type { Claim, ClaimKind } from "./types";
import { openingVerb } from "./verbs";

/**
 * Finds what an AI wording says that the user never did. It can prove that a
 * figure or a name is new. It cannot prove that a reworded claim is true, so the
 * user still confirms every change.
 */
export interface GuardSources {
  /** What the new text may draw on: the entry it belongs to. */
  source: string;
  /** Everything the user has written about themselves. */
  profile: string;
  /** The words being replaced, when there are any. */
  original?: string;
}

// ---- Figures ----

const CURRENCIES: [string, RegExp][] = [
  ["RM", /^(?:rm|myr|ringgit)$/i],
  ["SGD", /^(?:s\$|sgd)$/i],
  ["USD", /^(?:us\$|usd|\$|dollars?)$/i],
  ["EUR", /^(?:eur|€|euros?)$/i],
  ["GBP", /^(?:gbp|£|pounds?)$/i],
];
const currencyOf = (text = "") => CURRENCIES.find(([, pattern]) => pattern.test(text))?.[0] ?? "";

const MULTIPLIERS: [number, RegExp][] = [
  [100, /^hundred$/i],
  [1e3, /^(?:k|thousand|ribu)$/i],
  [1e6, /^(?:m|mil|mn|million|juta)$/i],
  [1e9, /^(?:b|bn|billion|bilion)$/i],
];
const multiplierOf = (text = "") => MULTIPLIERS.find(([, pattern]) => pattern.test(text))?.[0] ?? 1;

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const smallValue = (word: string) => SMALL.indexOf(word.toLowerCase());
const tensValue = (word: string) => (TENS.indexOf(word.toLowerCase()) + 2) * 10;

const CURRENCY_BEFORE = "(?:RM|MYR|USD|US\\$|SGD|S\\$|EUR|GBP|\\$|€|£)";
const MAGNITUDE = "(?:hundred|thousand|million|billion|bilion|ribu|juta|mil|mn|bn|k|m|b)";
const UNIT = "(?:%|per\\s?cent\\b|peratus\\b|x\\b|×|times\\b)";
const CURRENCY_AFTER = "(?:ringgit|dollars?|euros?|pounds?|MYR|USD|SGD)\\b";

const DIGITS = new RegExp(
  `(?<![\\p{L}\\p{N}.])(${CURRENCY_BEFORE})?\\s?(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)(?:[\\s-]?(${MAGNITUDE})(?![\\p{L}\\p{N}]))?(\\+)?(?:\\s?(${UNIT}))?(\\+)?(?:\\s(${CURRENCY_AFTER}))?`,
  "giu",
);
const WORDS = new RegExp(
  `(?<![\\p{L}\\p{N}-])(?:(${TENS.join("|")})(?:[\\s-](${SMALL.slice(1, 10).join("|")}))?|(${SMALL.join("|")})|(an?)(?=\\s(?:hundred|thousand|million|billion)\\b))(?:\\s(hundred|thousand|million|billion))?(?![\\p{L}\\p{N}])(?:\\s(${UNIT}))?(?:\\s(${CURRENCY_AFTER}))?`,
  "giu",
);
const MORE_THAN = /(?:\b(?:over|above|more than|at least|exceeding|upwards? of|lebih(?: daripada)?|melebihi)|>)\s*$/i;

interface Figure {
  start: number;
  end: number;
  value: number;
  /** "%", "x" or none: 40% and 40 people are different claims. */
  unit: string;
  currency: string;
  /** "40+" and "over 40" say more than "40" does. */
  more: boolean;
}

function figuresIn(text: string): Figure[] {
  const unitOf = (unit = "") => (/^(?:%|p)/i.test(unit) ? "%" : unit ? "x" : "");
  const figure = (match: RegExpMatchArray, value: number, unit: string | undefined, currency: string, plus: boolean): Figure => {
    const start = match.index! + match[0].search(/\S/);
    return {
      start,
      end: match.index! + match[0].trimEnd().length,
      value,
      unit: unitOf(unit),
      currency,
      more: plus || MORE_THAN.test(text.slice(0, start)),
    };
  };
  const found = [...text.matchAll(DIGITS)].map((match) => {
    const [, before, digits, magnitude, plus, unit, plusAfter, after] = match;
    // "1,200" is one number, and a comma at the end belongs to the sentence.
    const value = Number(digits.replace(/,/g, "")) * multiplierOf(magnitude);
    const result = figure(match, Math.round(value * 1e6) / 1e6, unit, currencyOf(before) || currencyOf(after), Boolean(plus || plusAfter));
    if (/,$/.test(match[0])) result.end--;
    return result;
  });
  for (const match of text.matchAll(WORDS)) {
    const [, tens, ones, small, , magnitude, unit, after] = match;
    const value = tens ? tensValue(tens) + (ones ? smallValue(ones) : 0) : small ? smallValue(small) : 1;
    // "One of the first" is not a figure.
    if (value === 1 && !magnitude && !unit) continue;
    found.push(figure(match, value * multiplierOf(magnitude), unit, currencyOf(after), false));
  }
  return found;
}

/** Amounts without a number. The same idea has to be in the source. */
const LOOSE_AMOUNTS: RegExp[] = [
  /\bdozens?\b/gi,
  /\bhundreds\b/gi,
  /\bthousands\b/gi,
  /\b(?:millions|billions)\b/gi,
  /\b(?:doubl(?:ed|ing|es)|twofold|two-fold|twice)\b/gi,
  /\b(?:tripl(?:ed|ing|es)|threefold|three-fold|thrice|trebled)\b/gi,
  /\b(?:quadrupl(?:ed|ing|es)|\w+fold)\b/gi,
  /\b(?:halv(?:ed|ing|es)|(?:by|in|a|one) half|half of)\b/gi,
  /\b(?:a|one|two|three)[- ](?:third|quarter|fifth)s?\b(?! (?:party|parties))/gi,
];

// ---- Words that claim a standing ----

const STANDING: RegExp[] = [
  /\bcertified\b/gi, /\bqualified\b/gi, /\bchartered\b/gi, /\blicen[cs]ed\b/gi, /\baccredited\b/gi,
  /\baward-winning\b/gi, /\b(?:awarded|award|won)\b/gi, /\bfluent(?:ly)?\b/gi, /\bnative\b/gi, /\bbilingual\b/gi,
  /\b(?:trilingual|multilingual)\b/gi, /\bexpert\b/gi, /\bspecialist\b/gi,
  /\b(?:graduated?|degree|bachelor(?:'s)?)\b/gi, /\b(?:master'?s|MBA|PhD|doctorate)\b/gi, /\bdiploma\b/gi,
  /\bcertifications?\b/gi, /\bpromoted\b/gi,
];

/** Being in charge. "Manage" is left out where the work was already theirs. */
const IN_CHARGE =
  /(?:^leads?|\b(?:led|leading|headed|spearhead(?:ed|ing|s)?|direct(?:ed|ing|s)|oversaw|oversees?|overseeing|supervis(?:ed|ing|es?)|founded|founder|co-?founded|architected|single-handedly|solely|sole))\b/gi;
const MANAGES = /\b(?:manag(?:ed|es?|ing)|own(?:ed|s|ing)|drove|drives?|driving|establish(?:ed|es|ing)|pioneer(?:ed|s|ing)?)\b/gi;
const HELPED = /\b(?:assist(?:ed|ing|s)?|help(?:ed|ing|s)?|support(?:ed|ing|s)?|contribut(?:ed|ing|es?)|participat(?:ed|ing|es?)|involved in|part of|shadow(?:ed|ing)?|member of|membantu)\b/i;
const HELD_BEFORE = /\b(?:responsible for|in charge of|manager|head of|leader|supervisor|director|ketua)\b/i;

// ---- Names ----

const TOKEN = /[\p{L}\p{N}@][\p{L}\p{N}'’&.+#/@-]*/gu;
/** Capitalised in any English sentence. */
const ALWAYS_CAPITAL = new Set("i i'm i've ok".split(" "));

const pieces = (token: string) => token.split(/[/.&'’-]/).filter(Boolean);
const trimToken = (token: string) => token.replace(/[.'’/&-]+$/u, "");
const singular = (word: string) => word.replace(/(?:['’]s|s)$/, "");

function wordsOf(text: string): Set<string> {
  const words = new Set<string>();
  for (const [match] of text.toLowerCase().matchAll(TOKEN)) {
    const token = trimToken(match);
    for (const word of [token, ...pieces(token)]) words.add(word).add(singular(word));
  }
  return words;
}

/** Words that can only be a name: "SAP", "GitHub", "S3", "node.js", "C#". */
const isMarked = (token: string) =>
  /^\p{Lu}[\p{Lu}\p{N}&/+-]+s?$/u.test(token) ||
  /\p{Ll}\p{Lu}/u.test(token) ||
  /\p{L}\p{N}|\p{N}+\p{L}{3,}/u.test(token) ||
  /[\p{L}\p{N}][.]\p{L}{2,}|\p{L}[+#]+$/u.test(token);

const isVerb = (word: string) => openingVerb(word) !== undefined || /(?:ed|ing)$/.test(word);

// ---- The guard ----

export function findClaims(text: string, { source, profile, original }: GuardSources): Claim[] {
  const claims: Claim[] = [];
  const add = (kind: ClaimKind, start: number, end: number, elsewhere = false) => {
    if (claims.some((claim) => start < claim.end && end > claim.start)) return;
    claims.push({ kind, text: text.slice(start, end), start, end, ...(elsewhere ? { elsewhere } : {}) });
  };

  const known = figuresIn(source);
  const elsewhere = figuresIn(profile);
  const figures = figuresIn(text);
  const says = (figures: Figure[], { value, unit, currency, more }: Figure) =>
    figures.some(
      (other) =>
        other.value === value && other.unit === unit && other.currency === currency && (other.more || !more),
    );
  for (const figure of figures) {
    if (!says(known, figure)) add("number", figure.start, figure.end, says(elsewhere, figure));
  }
  const missing = (pattern: RegExp, from: string) => new RegExp(pattern.source, "i").test(from) === false;
  for (const pattern of LOOSE_AMOUNTS) {
    if (!missing(pattern, source)) continue;
    for (const match of text.matchAll(pattern)) add("number", match.index, match.index + match[0].length);
  }

  // Knows every field, so a skill from another one is recognised too.
  const vocabulary = vocabularyFor("general");
  const termsIn = (from: string) => withImplied(vocabulary, vocabulary.find(from).map((match) => match.termId));
  const here = termsIn(source);
  const anywhere = termsIn(profile);
  const lowerSource = ` ${source.toLowerCase().replace(/\s+/g, " ")} `;
  for (const { termId, start, end } of vocabulary.find(text)) {
    if (here.has(termId) || lowerSource.includes(text.slice(start, end).toLowerCase())) continue;
    add("skill", start, end, anywhere.has(termId));
  }

  for (const pattern of STANDING) {
    if (!missing(pattern, profile)) continue;
    for (const match of text.matchAll(pattern)) add("standing", match.index, match.index + match[0].length);
  }

  const before = original ?? profile;
  const wasInCharge = !missing(IN_CHARGE, before) || (original !== undefined && HELD_BEFORE.test(original));
  const onlyHelped = original !== undefined && HELPED.test(original) && missing(MANAGES, original);
  for (const pattern of [...(wasInCharge ? [] : [IN_CHARGE]), ...(onlyHelped && !wasInCharge ? [MANAGES] : [])]) {
    for (const match of text.matchAll(pattern)) {
      add("standing", match.index, match.index + match[0].length);
    }
  }

  const words = wordsOf(profile);
  let previous: { end: number } | undefined;
  for (const match of text.matchAll(TOKEN)) {
    const token = trimToken(match[0]);
    const start = match.index;
    const end = start + token.length;
    // "RM500" and "40+" were judged as figures above.
    if (figures.some((figure) => start < figure.end && end > figure.start)) continue;
    const opens = /(?:^|[.!?:;]\s+|["“(•]\s*)$/u.test(text.slice(0, start));
    const isKnown = (word: string) => {
      const lower = word.toLowerCase();
      return words.has(lower) || words.has(singular(lower)) || ALWAYS_CAPITAL.has(lower);
    };
    // For "Excel-based" and "AP/AR" only the parts that are names matter.
    const named = pieces(token).filter((part) => /^\p{Lu}/u.test(part));
    const unknown = !isKnown(token) && (named.length === 0 || !named.every(isKnown));
    const next = text.slice(end).match(/^\s(\p{Lu}[\p{L}\p{N}]*)/u)?.[1];
    // A first word is capitalised anyway, so it needs another sign of being a name.
    const isName =
      isMarked(token) ||
      (/^\p{Lu}/u.test(token) &&
        (opens ? next !== undefined && !isKnown(next) && !isVerb(token) : !openingVerb(token)));
    if (!unknown || !isName) {
      previous = undefined;
      continue;
    }
    const last = claims[claims.length - 1];
    // "Contoh Holdings Berhad" is one name.
    if (previous && last?.kind === "name" && last.end === previous.end && /^\s$/.test(text.slice(last.end, start))) {
      last.end = end;
      last.text = text.slice(last.start, end);
    } else add("name", start, end);
    previous = { end };
  }

  return claims.sort((a, b) => a.start - b.start);
}

/** Figures the new wording no longer gives. Not a false claim, but often the best part. */
export function lostFigures(original: string, text: string): string[] {
  const kept = figuresIn(text);
  return figuresIn(original)
    .filter(({ value, unit }) => !kept.some((figure) => figure.value === value && figure.unit === unit))
    .map(({ start, end }) => original.slice(start, end));
}

export function guardSources(profile: Profile, source: string, original?: string): GuardSources {
  return { source, profile: `${profileText(profile)}\n${source}`, ...(original === undefined ? {} : { original }) };
}

// ---- Tidying ----

const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g;
const PLACEHOLDER = /\[[^\]\n]*\]|\{[^}\n]*\}|<[^>\n]{1,40}>|\b[XxNn]{1,3}\s?%|(?<![\p{L}\p{N}/.-])X+(?![\p{L}\p{N}/.-])|_{3,}|\b(?:RM|USD|\$)\s?X+\b/u;
const ADDRESS = /https?:|www\.|@[\p{L}\p{N}-]+\./u;

/** Plain, single-line text without the marks models like to add. */
export function cleanText(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(INVISIBLE, "")
    .replace(/\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/g, "$1$2$3")
    .replace(/^\s*(?:[-*•·▪–—]|\d{1,2}[.)]|(?:option|version)\s*\d\s*[:.)-])\s+/i, "")
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“](.*)["”]$/, "$1")
    .trim();
}

/**
 * A usable wording, or undefined when it should not be shown at all: empty, not
 * different, far too long, with something left to fill in, or with an address
 * the user did not write.
 */
export function usableText(raw: string, original: string, maxLength: number, source = original): string | undefined {
  const text = cleanText(raw);
  const same = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}%+#]+/gu, " ").trim();
  if (!text || text.length > maxLength || same(text) === same(original)) return undefined;
  const placeholder = text.match(PLACEHOLDER)?.[0];
  if (placeholder && !source.includes(placeholder)) return undefined;
  if (ADDRESS.test(text)) {
    const addresses = text.split(/\s+/).filter((part) => ADDRESS.test(part));
    if (!addresses.every((part) => source.includes(part.replace(/[.,;:)]+$/, "")))) return undefined;
  }
  return text;
}

/**
 * Give the new wording the formatting of the old one where the same words are
 * still there: a bold figure stays bold and a link keeps its address.
 */
export function carryFormat(original: RichText, text: string): RichText {
  const formatted = original.filter((run) => run.bold || run.italic || run.underline || run.href);
  if (original.length === 1 && formatted.length === 1 && !formatted[0].href) {
    return normalizeRichText([{ ...formatted[0], text }]);
  }
  let runs: Run[] = [{ text }];
  for (const { text: words, ...format } of formatted) {
    const wanted = words.trim();
    if (wanted.length < 2 || text.split(wanted).length !== 2) continue;
    runs = runs.flatMap((run) => {
      const at = Object.keys(run).length === 1 ? run.text.indexOf(wanted) : -1;
      if (at === -1) return [run];
      return [
        { text: run.text.slice(0, at) },
        { ...format, text: wanted },
        { text: run.text.slice(at + wanted.length) },
      ];
    });
  }
  return normalizeRichText(runs);
}
