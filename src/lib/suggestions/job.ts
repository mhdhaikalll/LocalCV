import { DISCIPLINE_PACKS, vocabularyFor } from "@/lib/disciplines";
import {
  matchJob,
  parseJobPost,
  termId,
  type JobMatch,
  type JobPost,
  type Vocabulary,
} from "@/lib/matching";
import type { Profile, ResolvedResume, Target } from "@/lib/model";

export interface JobContext {
  post: JobPost;
  match: JobMatch;
}

let parsed: { target: Target; vocabulary: Vocabulary; post: JobPost } | undefined;

/** Every HR post says "Human resources". That is the field, not a skill to show. */
const FIELD_NAMES = new Set(Object.values(DISCIPLINE_PACKS).map(({ label }) => label.toLowerCase()));

/** The post with the user's corrections applied. */
export function readTarget(target: Target, vocabulary: Vocabulary): JobPost {
  if (parsed?.target === target && parsed.vocabulary === vocabulary) return parsed.post;
  const post = parseJobPost(target.description, vocabulary);
  const ignored = new Set(target.ignored ?? []);
  const terms = post.terms.filter(
    ({ termId: id }) => !ignored.has(id) && !FIELD_NAMES.has(vocabulary.terms.get(id)?.label.toLowerCase() ?? ""),
  );
  for (const label of target.added ?? []) {
    const id = termId(label);
    const known = terms.find((term) => term.termId === id);
    // Someone who adds a term by hand means it.
    if (known) known.importance = "required";
    else terms.push({ termId: id, importance: "required", count: 1, requirementIds: [] });
  }
  parsed = { target, vocabulary, post: { ...post, terms } };
  return parsed.post;
}

/** How the resume answers its job post, or undefined when there is none. */
export function readJob(profile: Profile, resolved: ResolvedResume): JobContext | undefined {
  const { target } = resolved;
  if (!target || (!target.description.trim() && !target.added?.length)) return undefined;
  const vocabulary = vocabularyFor(resolved.discipline, target.added);
  const post = readTarget(target, vocabulary);
  return { post, match: matchJob(post, profile, resolved, vocabulary) };
}
