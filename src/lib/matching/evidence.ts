import { toPlain, type ResolvedResume, type Section, type Profile } from "@/lib/model";
import type { JobPost, JobTerm, Requirement } from "./job-post";
import { withImplied, type Vocabulary } from "./vocabulary";

/** Where a term is backed up. */
export interface Evidence {
  sectionId: string;
  itemId: string;
  /** The point or skill, when the evidence is inside an item. */
  childId?: string;
  /** Describes something done, rather than only listing the term. */
  strength: "shown-in-work" | "listed";
}

export type TermStatus =
  /** On this resume. */
  | "shown"
  /** In the profile, but not on this resume. */
  | "hidden"
  /** Not found, but the post accepts something that is shown. */
  | "alternative"
  | "missing";

export interface TermResult extends JobTerm {
  label: string;
  status: TermStatus;
  /** Strongest first. For `hidden`, where it is in the profile. */
  evidence: Evidence[];
}

export interface RequirementResult extends Requirement {
  /** `unchecked` when no known term is named, so only the user can judge. */
  status: "met" | "partial" | "missing" | "unchecked";
}

export interface JobMatch {
  terms: TermResult[];
  requirements: RequirementResult[];
}

type EvidenceMap = Map<string, Evidence[]>;

/** Everything a set of sections is evidence for. References are not the user's skills. */
export function collectEvidence(
  sections: readonly Section[],
  vocabulary: Vocabulary,
): EvidenceMap {
  const found: EvidenceMap = new Map();
  const add = (ids: string[], evidence: Evidence) => {
    for (const id of withImplied(vocabulary, ids)) {
      const list = found.get(id) ?? [];
      if (evidence.strength === "shown-in-work") {
        // Keep strongest first without disturbing reading order.
        const at = list.findIndex((other) => other.strength === "listed");
        list.splice(at === -1 ? list.length : at, 0, evidence);
      } else list.push(evidence);
      found.set(id, list);
    }
  };
  const inText = (text: string) => vocabulary.find(text).map((match) => match.termId);

  for (const section of sections) {
    const at = (itemId: string, childId?: string) => ({
      sectionId: section.id,
      itemId,
      ...(childId ? { childId } : {}),
    });
    switch (section.kind) {
      case "text":
        for (const item of section.items) {
          add(inText(toPlain(item.text)), { ...at(item.id), strength: "listed" });
        }
        break;
      case "entries": {
        // A degree or club names a subject; only its points show it was used.
        for (const entry of section.items) {
          const heading = [toPlain(entry.title), ...entry.fields.map((field) => field.value)];
          add(heading.flatMap(inText), { ...at(entry.id), strength: "listed" });
          add(inText(toPlain(entry.summary)), { ...at(entry.id), strength: "shown-in-work" });
          for (const point of entry.points) {
            add(inText(toPlain(point.text)), {
              ...at(entry.id, point.id),
              strength: "shown-in-work",
            });
          }
        }
        break;
      }
      case "skills":
        for (const group of section.items) {
          for (const skill of group.skills) {
            add(vocabulary.lookup(skill.text), { ...at(group.id, skill.id), strength: "listed" });
          }
        }
        break;
      case "list":
        for (const item of section.items) {
          add(vocabulary.lookup(item.text), { ...at(item.id), strength: "listed" });
        }
        break;
      case "credentials":
        for (const item of section.items) {
          add([item.name, item.issuer, item.note].flatMap(inText), {
            ...at(item.id),
            strength: "listed",
          });
        }
        break;
      case "references":
        break;
    }
  }
  return found;
}

/**
 * Compare a job post with one resume and with the whole profile behind it, so a
 * gap the user can fill from their own profile is told apart from a real one.
 */
export function matchJob(
  job: JobPost,
  profile: Profile,
  resume: ResolvedResume,
  vocabulary: Vocabulary,
): JobMatch {
  const shown = collectEvidence(resume.sections, vocabulary);
  const all = collectEvidence(profile.sections, vocabulary);

  const accepted = new Set<string>();
  for (const { anyOf } of job.requirements) {
    for (const group of anyOf) {
      if (group.some((id) => shown.has(id))) group.forEach((id) => accepted.add(id));
    }
  }
  const statusOf = (id: string): TermStatus => {
    if (shown.has(id)) return "shown";
    if (accepted.has(id)) return "alternative";
    return all.has(id) ? "hidden" : "missing";
  };

  return {
    terms: job.terms.map((term) => ({
      ...term,
      label: vocabulary.terms.get(term.termId)?.label ?? term.termId,
      status: statusOf(term.termId),
      evidence: shown.get(term.termId) ?? all.get(term.termId) ?? [],
    })),
    requirements: job.requirements.map((requirement) => ({
      ...requirement,
      status: requirementStatus(requirement, (id) => shown.has(id)),
    })),
  };
}

/** Each term counts once, and a group of alternatives counts as one. */
function requirementStatus(
  { termIds, anyOf }: Requirement,
  has: (id: string) => boolean,
): RequirementResult["status"] {
  const grouped = new Set(anyOf.flat());
  const needs = [
    ...anyOf.map((group) => group.some(has)),
    ...termIds.filter((id) => !grouped.has(id)).map(has),
  ];
  if (needs.length === 0) return "unchecked";
  if (needs.every(Boolean)) return "met";
  return needs.some(Boolean) ? "partial" : "missing";
}
