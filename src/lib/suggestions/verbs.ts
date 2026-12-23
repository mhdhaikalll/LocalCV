/**
 * Verbs resumes open with. Knowing the forms of these few is enough to fix a
 * tense, and safer than guessing at the endings of every word.
 */
const IRREGULAR: [base: string, past: string, gerund: string][] = [
  ["build", "built", "building"],
  ["begin", "began", "beginning"],
  ["drive", "drove", "driving"],
  ["find", "found", "finding"],
  ["give", "gave", "giving"],
  ["grow", "grew", "growing"],
  ["hold", "held", "holding"],
  ["keep", "kept", "keeping"],
  ["lead", "led", "leading"],
  ["make", "made", "making"],
  ["oversee", "oversaw", "overseeing"],
  ["run", "ran", "running"],
  ["sell", "sold", "selling"],
  ["set", "set", "setting"],
  ["take", "took", "taking"],
  ["teach", "taught", "teaching"],
  ["win", "won", "winning"],
  ["write", "wrote", "writing"],
];

const REGULAR = `achieve administer advise analyse analyze answer arrange assess assist attend audit automate
  budget calculate check clear close coach collect communicate compile complete compute configure conduct
  consolidate coordinate create deliver deploy design develop document ensure establish evaluate
  enhance escalate execute facilitate file generate guide handle implement improve increase inspect
  install integrate interview introduce investigate issue launch liaise maintain manage mediate mentor migrate monitor negotiate detect fill redesign remediate reposition specify visualise visualize onboard optimise optimize
  organise organize participate partner perform plan post prepare present process produce provide reconcile record recover recruit
  reduce report research resolve respond review save schedule screen simplify solve standardise
  standardize streamline submit supervise support test track train translate troubleshoot update
  upgrade validate verify work`
  .split(/\s+/)
  .filter(Boolean);

/** Final consonant is doubled: plan, planned, planning. */
const DOUBLED = new Set(["plan", "submit"]);

function regular(base: string): [string, string, string] {
  if (base === "troubleshoot") return [base, "troubleshot", "troubleshooting"];
  if (DOUBLED.has(base)) {
    const stem = base + base.slice(-1);
    return [base, `${stem}ed`, `${stem}ing`];
  }
  if (base.endsWith("e")) return [base, `${base}d`, `${base.slice(0, -1)}ing`];
  if (/[^aeiou]y$/.test(base)) return [base, `${base.slice(0, -1)}ied`, `${base}ing`];
  return [base, `${base}ed`, `${base}ing`];
}

export interface VerbForms {
  base: string;
  past: string;
  form: "base" | "past" | "gerund" | "third";
}

const FORMS = new Map<string, VerbForms>();
for (const [base, past, gerund] of [...IRREGULAR, ...REGULAR.map(regular)]) {
  const third = /[^aeiou]y$/.test(base)
    ? `${base.slice(0, -1)}ies`
    : /(?:s|sh|ch|x|z)$/.test(base)
      ? `${base}es`
      : `${base}s`;
  FORMS.set(base, { base, past, form: "base" });
  FORMS.set(third, { base, past, form: "third" });
  FORMS.set(gerund, { base, past, form: "gerund" });
  FORMS.set(past, { base, past, form: "past" });
}

/** Also nouns: "Design system for…", "Lead developer". */
const ALSO_NOUNS = new Set(
  `audit budget check design document file issue lead partner plan post present process produce
  record report research review schedule screen support test track train update upgrade find
  drive hold run win post launch build guide interview work set`.split(/\s+/),
);

/**
 * The verb a point opens with. A word that is also a noun only counts when what
 * follows shows it is a verb.
 */
export function openingVerb(text: string): (VerbForms & { word: string }) | undefined {
  const match = text.match(/^([A-Za-z]+)(?:\s+(\S+))?/);
  const forms = match && FORMS.get(match[1].toLowerCase());
  if (!match || !forms) return undefined;
  if (forms.form === "base" || forms.form === "third") {
    const followed = /^(?:a|an|the|all|our|their|its|new|and|\d.*)$/i.test(match[2] ?? "");
    if (ALSO_NOUNS.has(forms.base) && !followed) return undefined;
  }
  // "Accounting reports", "Working capital" and "Training materials" are things, not actions.
  if (forms.form === "gerund" && /^(?:and|of|for|materials?|programmes?|programs?|capital|knowledge)$/i.test(match[2] ?? "")) {
    return undefined;
  }
  return { ...forms, word: match[1] };
}

const DETERMINER = /^(?:a|an|the|all|their|our|its|with)$/i;

/**
 * The other verbs that share the opening one's tense: "prepare" in "Perform
 * reconciliations and prepare reports". Changing only the first would leave the
 * sentence wrong, so this returns undefined when a later word could be a verb
 * and there is no telling.
 */
export function followingVerbs(
  text: string,
  form: VerbForms["form"],
): (VerbForms & { word: string; at: number })[] | undefined {
  const found: (VerbForms & { word: string; at: number })[] = [];
  for (const match of text.matchAll(/(?:,|\b(?:and|then))\s+(?:(?:and|then|also)\s+)?([a-z]+)(?:\s+([^\s,]+))?/g)) {
    const [, word, next = ""] = match;
    const at = match.index + match[0].indexOf(word, match[0].search(/\s(?!(?:and|then|also)\s)/));
    const forms = FORMS.get(word);
    if (!forms) {
      // A verb this list does not know, such as "curate the".
      if (!/(?:ed|ing|s)$/.test(word) && DETERMINER.test(next)) return undefined;
      continue;
    }
    if (forms.form !== form) continue;
    const verb = openingVerb(text.slice(at));
    if (!verb) return undefined;
    // "budgets and reporting packs"
    if (form === "gerund" && ALSO_NOUNS.has(verb.base) && !DETERMINER.test(next)) return undefined;
    found.push({ ...verb, at });
  }
  return found;
}

export const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
