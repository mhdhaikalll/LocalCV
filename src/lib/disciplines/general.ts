import { sharedVocabulary } from "./vocabulary/shared";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

export const generalPack: DisciplinePack = {
  id: "general",
  label: "General",
  reviewed: false,
  recipes: {
    entry: [
      section("summary", "Summary"),
      section("education", "Education"),
      section("experience", "Experience"),
      optional("projects", "Projects"),
      section("skills", "Skills"),
      optional("activities", "Activities"),
      optional("awards", "Awards"),
      optional("certifications", "Certifications"),
      optional("languages", "Languages"),
    ],
    mid: [
      section("summary", "Summary"),
      section("experience", "Experience"),
      section("skills", "Skills"),
      optional("projects", "Projects"),
      section("education", "Education"),
      optional("certifications", "Certifications"),
      optional("awards", "Awards"),
      optional("languages", "Languages"),
    ],
    senior: [
      section("summary", "Summary"),
      optional("achievements", "Key Achievements"),
      section("experience", "Experience"),
      section("skills", "Skills"),
      optional("certifications", "Certifications"),
      section("education", "Education"),
      optional("awards", "Awards"),
      optional("languages", "Languages"),
    ],
  },
  entryFields: { education: EDUCATION_FIELDS },
  vocabulary: sharedVocabulary,
  verbs: {
    strong: [
      "Led", "Built", "Improved", "Reduced", "Increased", "Launched", "Delivered", "Organised",
      "Negotiated", "Trained", "Designed", "Resolved", "Introduced", "Saved", "Planned",
    ],
    weak: WEAK_VERBS,
  },
  metricPrompts: [
    { question: "How many people, customers or items did this involve?", about: [] },
    { question: "How much time or money did it save?", about: [] },
    { question: "What was the figure before, and after?", about: ["Process improvement"] },
    { question: "How many people did you lead?", about: ["Team leadership"] },
  ],
  pointPatterns: [
    {
      pattern: "{Did what} for {whom}, resulting in {measured result}",
      example: "Reorganised the stockroom for 3 outlets, cutting picking time by 25%",
    },
  ],
  rubric: [
    {
      id: "general-numbers",
      label: "Results have numbers",
      advice: "Add a figure to more of your points: how many, how much or how fast.",
      weight: 2,
      check: { type: "numbers", share: 0.3 },
    },
    {
      id: "general-skills",
      label: "Skills are listed",
      advice: "List the skills the job asks for that you have.",
      weight: 2,
      check: { type: "skills", min: 6 },
    },
  ],
  designs: ["classic", "modern", "professional"],
  aiGuidance:
    "Write in plain business English. Prefer a concrete result to a general claim, and keep each point to one idea.",
};
