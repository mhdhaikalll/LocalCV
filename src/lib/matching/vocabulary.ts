import { findPhrases, type Phrase, parsePhrase, wholeKey } from "./phrases";

export type TermKind = "skill" | "credential" | "language";

/**
 * Terms under the heading a resume would list them. Each key is the name shown
 * to the user; its values are the other ways people write the same thing.
 *
 * Only true synonyms belong together. BigQuery is not a way to write Snowflake,
 * and treating it as one would tell a user they have a skill they do not.
 *
 * Matching ignores case, plurals and British/American spelling. Two markers and
 * a wildcard cover the rest:
 *
 *  - `=AP`     only in this exact case, for words that are also ordinary English
 *  - `+Go`     exact case, and only as an item in a list
 *  - `a * b`   up to three other words may stand between a and b
 *
 * The key matches too, unless a marked version of it is among the values.
 */
export interface LexiconGroup {
  title: string;
  terms: Record<string, string[]>;
}

export interface VocabularySource {
  groups: LexiconGroup[];
  credentials: Record<string, string[]>;
  languages?: Record<string, string[]>;
  /** Having the first implies having the others: Next.js means React. */
  implies?: Record<string, string[]>;
}

export interface Term {
  id: string;
  label: string;
  kind: TermKind;
  /** Skill group heading this belongs under. Empty for credentials and languages. */
  group: string;
  implies: string[];
}

export interface TermMatch {
  termId: string;
  start: number;
  end: number;
}

export interface Vocabulary {
  terms: ReadonlyMap<string, Term>;
  /** Every term in a text, in reading order. The longest reading wins. */
  find: (text: string) => TermMatch[];
  /** The terms a whole skill entry names. Case never matters here. */
  lookup: (text: string) => string[];
}

export function termId(label: string): string {
  return label.toLowerCase();
}

/** Merge sources into one vocabulary. Earlier sources decide label and group. */
export function buildVocabulary(sources: readonly VocabularySource[]): Vocabulary {
  const terms = new Map<string, Term>();
  const phrases: Phrase[] = [];
  const whole = new Map<string, Set<string>>();

  const add = (label: string, variants: string[], kind: TermKind, group: string) => {
    const id = termId(label);
    if (!terms.has(id)) terms.set(id, { id, label, kind, group, implies: [] });
    const marked = variants.some((variant) => /^[=+]/.test(variant) && variant.slice(1) === label);
    for (const variant of marked ? variants : [label, ...variants]) {
      const phrase = parsePhrase(variant, id);
      phrases.push(phrase);
      if (phrase.tokens.includes("*")) continue;
      const key = wholeKey(phrase.source);
      whole.set(key, (whole.get(key) ?? new Set()).add(id));
    }
  };

  for (const source of sources) {
    for (const group of source.groups) {
      for (const [label, variants] of Object.entries(group.terms)) {
        add(label, variants, "skill", group.title);
      }
    }
    for (const [label, variants] of Object.entries(source.credentials)) {
      add(label, variants, "credential", "");
    }
    for (const [label, variants] of Object.entries(source.languages ?? {})) {
      add(label, variants, "language", "");
    }
  }
  for (const { implies = {} } of sources) {
    for (const [label, others] of Object.entries(implies)) {
      const term = terms.get(termId(label));
      if (term) term.implies = [...new Set([...term.implies, ...others.map(termId)])];
    }
  }

  const find = findPhrases(phrases);
  return {
    terms,
    find,
    lookup: (text) => [...(whole.get(wholeKey(text)) ?? find(text).map((m) => m.termId))],
  };
}

/** The given terms plus everything they imply, however far removed. */
export function withImplied(vocabulary: Vocabulary, ids: Iterable<string>): Set<string> {
  const result = new Set<string>();
  const visit = (id: string) => {
    if (result.has(id)) return;
    result.add(id);
    vocabulary.terms.get(id)?.implies.forEach(visit);
  };
  for (const id of ids) visit(id);
  return result;
}
