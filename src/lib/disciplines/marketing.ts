import { marketingVocabulary } from "./vocabulary/marketing";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

export const marketingPack: DisciplinePack = {
  id: "marketing",
  label: "Marketing",
  reviewed: false,
  recipes: {
    entry: [
      section("summary", "Summary"),
      section("education", "Education"),
      section("skills", "Marketing Skills & Tools"),
      section("experience", "Internships & Experience"),
      section("projects", "Campaigns"),
      optional("certifications", "Certifications"),
      optional("activities", "Leadership & Activities"),
      optional("languages", "Languages"),
    ],
    mid: [
      section("summary", "Summary"),
      section("experience", "Experience"),
      optional("projects", "Selected Campaigns"),
      section("skills", "Marketing Skills & Tools"),
      optional("certifications", "Certifications"),
      section("education", "Education"),
      optional("awards", "Awards"),
      section("languages", "Languages"),
    ],
    senior: [
      section("summary", "Summary"),
      section("achievements", "Key Achievements"),
      section("experience", "Experience"),
      optional("projects", "Selected Campaigns"),
      section("skills", "Marketing Skills & Tools"),
      optional("awards", "Awards"),
      section("education", "Education"),
      optional("certifications", "Certifications"),
      optional("languages", "Languages"),
    ],
  },
  entryFields: {
    experience: [
      { key: "budget", label: "Budget", placeholder: "RM400,000 a year" },
      { key: "channels", label: "Channels", placeholder: "Meta, Google Ads, email" },
      { key: "market", label: "Market", placeholder: "Malaysia and Singapore" },
      { key: "team", label: "Team size", placeholder: "3 people and 1 agency" },
    ],
    projects: [
      { key: "channels", label: "Channels", placeholder: "TikTok, in-store" },
      { key: "budget", label: "Budget", placeholder: "RM25,000" },
      { key: "result", label: "Result", placeholder: "1.2 million views, 3,400 orders" },
    ],
    education: EDUCATION_FIELDS,
  },
  vocabulary: marketingVocabulary,
  verbs: {
    strong: [
      "Launched", "Grew", "Increased", "Planned", "Produced", "Wrote", "Ran", "Optimised",
      "Tested", "Positioned", "Negotiated", "Analysed", "Built", "Reduced", "Repositioned",
      "Organised", "Designed", "Generated",
    ],
    weak: [...WEAK_VERBS, "utilised"],
  },
  metricPrompts: [
    { question: "What did it return for what it cost?", about: ["Paid media", "Google Ads", "Meta Ads", "Performance marketing", "Media buying", "TikTok Ads"] },
    { question: "How much did traffic or ranking change, and over what period?", about: ["SEO", "Content marketing", "Google Analytics", "Search engine marketing"] },
    { question: "How many leads or sales came from it?", about: ["Lead generation", "Campaign management", "Marketing automation", "Conversion rate optimization", "Demand generation"] },
    { question: "What were the open, click or repeat purchase rates, before and after?", about: ["Email marketing", "CRM marketing", "Customer retention"] },
    { question: "How did followers, reach or engagement change?", about: ["Social media", "Community management", "Influencer marketing", "Video production"] },
    { question: "How many people came, and what came of it?", about: ["Event management", "Trade shows", "Partnership marketing"] },
    { question: "How much coverage did it get, and where?", about: ["Public relations", "Media relations"] },
    { question: "How did awareness, share or preference move?", about: ["Brand management", "Market research", "Product launches"] },
    { question: "How large was the budget you looked after?", about: ["Marketing budgets", "Agency management"] },
  ],
  pointPatterns: [
    {
      pattern: "Grew {measure} from {before} to {after} in {time}, through {channels}",
      example: "Grew online orders from 900 to 2,300 a month in one year, through search and email",
    },
    {
      pattern: "Launched {campaign} on {channels} with {budget}, bringing {result}",
      example: "Launched a Raya campaign on TikTok with RM25,000, bringing 3,400 orders in two weeks",
    },
    {
      pattern: "Cut {cost per result} by {amount}, by {what you changed}",
      example: "Cut cost per lead by 31%, by testing 14 landing pages against the old one",
    },
  ],
  rubric: [
    {
      id: "marketing-numbers",
      label: "Results have numbers",
      advice: "Add reach, leads, sales or cost figures to more of your points.",
      weight: 3,
      check: { type: "numbers", share: 0.5 },
    },
    {
      id: "marketing-channels",
      label: "Roles name the channels you ran",
      advice: "Add the channels you worked with, so a reader sees at once whether they match.",
      weight: 2,
      check: { type: "field", role: "experience", key: "channels" },
    },
    {
      id: "marketing-budget",
      label: "Roles show the size of the budget",
      advice: "Add the budget you managed, rounded if it is not public.",
      weight: 1,
      stages: ["mid", "senior"],
      check: { type: "field", role: "experience", key: "budget" },
    },
    {
      id: "marketing-portfolio",
      label: "Work can be looked at",
      advice: "Add a portfolio, or a link to a campaign that is still online.",
      weight: 2,
      check: { type: "link" },
    },
    {
      id: "marketing-skills",
      label: "Skills and tools are listed",
      advice: "List the areas of marketing and the tools you have used.",
      weight: 2,
      check: { type: "skills", min: 7 },
    },
  ],
  designs: ["modern", "creative", "professional", "classic"],
  aiGuidance:
    "The reader is a marketing manager. Lead with the result, then the channel and what was done. Never turn reach into sales, and never claim a whole team's result for one person.",
};
