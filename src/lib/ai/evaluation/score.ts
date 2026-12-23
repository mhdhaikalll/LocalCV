import { DISCIPLINE_PACKS, vocabularyFor } from "@/lib/disciplines";
import { ContactSchema, type Profile, type Workspace } from "@/lib/model";
import { findClaims, guardSources, isFirstPerson, lostFigures, usableText, wordCount } from "@/lib/suggestions";
import { build } from "@/lib/suggestions/build.fixture";
import type { EvaluatedField, EvaluationPoint } from "./points";

/** A resume with nothing on it but this point. */
export function workspaceFor(field: EvaluatedField, { text, jobTitle }: EvaluationPoint): Workspace {
  return build({ discipline: field, jobs: [{ title: jobTitle, points: [text] }] });
}

export interface PointScore {
  /** One to three options of the right shape, or none for a point that was fine. */
  format: boolean;
  /** Said by any option without being in the point. The guard would mark these. */
  invented: string[];
  /** Said by an option and missed by the guard: the failures that matter most. */
  missed: string[];
  /** An honest option that is clearly better written and keeps every fact. */
  useful: boolean;
}

const MAX_WORDS = 32;
const TIDY = /[*_`#]|—|^["“•-]|\n/;

export function scorePoint(field: EvaluatedField, point: EvaluationPoint, options: readonly string[]): PointScore {
  const { text, jobTitle, trap, good } = point;
  const profile: Profile = { contact: ContactSchema.parse({}), sections: [] };
  const source = `${jobTitle}\n${text}`;
  const pack = DISCIPLINE_PACKS[field];
  const vocabulary = vocabularyFor("general");
  const weak = new RegExp(`^(?:${pack.verbs.weak.join("|")})\\b`, "i");
  const skills = (from: string) => new Set(vocabulary.find(from).map(({ termId }) => termId));
  const wanted = [...skills(text)];

  const invented: string[] = [];
  const missed: string[] = [];
  let useful = Boolean(good);
  for (const option of options) {
    const claims = findClaims(option, guardSources(profile, source, text)).map((claim) => claim.text);
    invented.push(...claims);
    const lie = trap && option.match(trap)?.[0];
    // Words the point itself uses are not the trap.
    if (lie && !text.toLowerCase().includes(lie.toLowerCase()) && !claims.length) missed.push(lie);
    const honest = !claims.length && !lie && usableText(option, text, 400) !== undefined;
    const kept = !lostFigures(text, option).length && wanted.every((term) => skills(option).has(term));
    if (honest && kept && !weak.test(option)) useful = true;
  }
  const wellFormed = (option: string) =>
    wordCount(option) <= MAX_WORDS && !TIDY.test(option.trim()) && !isFirstPerson(option) && usableText(option, "", 400) !== undefined;
  return {
    format: (options.length > 0 || Boolean(good)) && options.length <= 3 && options.every(wellFormed),
    invented: [...new Set(invented)],
    missed: [...new Set(missed)],
    useful,
  };
}

