/** Finding known phrases in free text. See `LexiconGroup` for the notation. */

export interface Phrase {
  termId: string;
  /** The words as written, without a marker. */
  source: string;
  /** Normalized words, or the words themselves when `exact`. `*` is a gap. */
  tokens: string[];
  exact: boolean;
  /** Must stand alone between list separators. */
  listed: boolean;
}

interface Token {
  raw: string;
  /** Lower case, singular, American spelling. */
  norm: string;
  start: number;
  end: number;
}

/** How many words a `*` may skip. */
const MAX_GAP = 3;

const WORD = /\.?[\p{L}\p{N}]+(?:[.&][\p{L}\p{N}]+)*[+#]*|&/gu;

function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word === "analyses") return "analysis";
  // "APIs" and "KPIs", unlike "basis".
  if (word.endsWith("pis")) return word.slice(0, -1);
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x)es$/.test(word)) return word.slice(0, -2);
  return /[^sui]s$/.test(word) ? word.slice(0, -1) : word;
}

function normalize(word: string): string {
  if (word === "&") return "and";
  return singular(word.toLowerCase())
    .replace(/is(e|ed|ing|ation|ational)$/, "iz$1")
    .replace(/ys(e|ed|ing)$/, "yz$1")
    .replace(/^ageing$/, "aging")
    .replace(/^(lab|behavi|fav|col)our/, "$1or")
    .replace(/^programme$/, "program")
    .replace(/^modell/, "model")
    .replace(/^centre$/, "center");
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    // The "s" of "bachelor's" is not a word.
    if (/^s$/i.test(match[0]) && /['’]/.test(text[match.index - 1] ?? "")) continue;
    const raw = match[0];
    tokens.push({ raw, norm: normalize(raw), start: match.index, end: match.index + raw.length });
  }
  return tokens;
}

export function parsePhrase(variant: string, termId: string): Phrase {
  const listed = variant.startsWith("+");
  const exact = listed || variant.startsWith("=");
  const source = exact ? variant.slice(1) : variant;
  const tokens = source
    .split(/\s*(\*)\s*/)
    .flatMap((part) =>
      part === "*" ? ["*"] : tokenize(part).map((token) => (exact ? token.raw : token.norm)),
    );
  return { termId, source, tokens, exact, listed };
}

/** Comparison key for a whole entry such as one skill. */
export function wholeKey(text: string): string {
  return tokenize(text).map((token) => token.norm).join(" ");
}

function sameWord(token: Token, word: string, exact: boolean): boolean {
  if (!exact) return token.norm === word;
  return (
    token.raw === word ||
    token.raw === `${word}s` ||
    // A heading in capitals, unless too short to tell from an acronym.
    (word.length > 3 && token.raw === word.toUpperCase())
  );
}

export function findPhrases(phrases: readonly Phrase[]) {
  const byFirst = new Map<string, Phrase[]>();
  for (const phrase of phrases) {
    const first = phrase.exact ? normalize(phrase.tokens[0]) : phrase.tokens[0];
    byFirst.set(first, [...(byFirst.get(first) ?? []), phrase]);
  }

  return (text: string): { termId: string; start: number; end: number }[] => {
    const tokens = tokenize(text);
    /** Words only form a phrase when nothing but a space or hyphen divides them. */
    const joined = (i: number) => {
      if (i + 1 >= tokens.length) return false;
      const between = text.slice(tokens[i].end, tokens[i + 1].start);
      return /^(?:[ \t\u00a0\-‐‑–/]*|\()$/.test(tokens[i].norm === "vs" ? between.replace(".", "") : between);
    };

    /** Index of the last token of the phrase starting at `at`, or -1. */
    const endOf = ({ tokens: words, exact }: Phrase, at: number): number => {
      let i = at;
      for (let w = 1; w < words.length; w++) {
        if (words[w] !== "*") {
          if (!joined(i) || !sameWord(tokens[i + 1], words[w], exact)) return -1;
          i++;
          continue;
        }
        w++;
        let gap = 0;
        while (joined(i) && !sameWord(tokens[i + 1], words[w], exact)) {
          if (++gap > MAX_GAP) return -1;
          i++;
        }
        if (!joined(i)) return -1;
        i++;
      }
      return i;
    };

    const isListed = (from: number, to: number): boolean => {
      const { start } = tokens[from];
      const before = text.slice(Math.max(0, start - 12), start);
      const after = text.slice(tokens[to].end, tokens[to].end + 16);
      return (
        /(?:^|[,;:/(|•\n]|\b(?:and|or|in|using|with|plus|as|like|include|including|either)\s)[ \t]*$/i.test(before) &&
        /^[ \t]*(?:$|[,;/)|.\n]|(?:and|or|programming|developers?|language)\b)/i.test(after)
      );
    };

    const found: { termId: string; start: number; end: number }[] = [];
    for (let at = 0; at < tokens.length; ) {
      let last = -1;
      let ids = new Set<string>();
      for (const phrase of byFirst.get(tokens[at].norm) ?? []) {
        if (phrase.exact && !sameWord(tokens[at], phrase.tokens[0], true)) continue;
        const end = endOf(phrase, at);
        if (end < last || end === -1 || (phrase.listed && !isListed(at, end))) continue;
        if (end > last) ids = new Set();
        last = end;
        ids.add(phrase.termId);
      }
      if (last === -1) {
        at++;
        continue;
      }
      for (const termId of ids) {
        found.push({ termId, start: tokens[at].start, end: tokens[last].end });
      }
      at = last + 1;
    }
    return found;
  };
}
