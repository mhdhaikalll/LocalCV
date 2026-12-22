import { hrVocabulary } from "./vocabulary/hr";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

export const hrPack: DisciplinePack = {
  id: "hr",
  label: "Human Resources",
  reviewed: false,
  recipes: {
    entry: [
      section("summary", "Summary"),
      section("education", "Education"),
      section("experience", "Internships & Experience"),
      section("activities", "Leadership & Activities"),
      section("skills", "HR Skills & Systems"),
      optional("certifications", "Certifications"),
      section("languages", "Languages"),
    ],
    mid: [
      section("summary", "Summary"),
      section("skills", "Core Competencies"),
      section("experience", "Experience"),
      section("systems", "HR Systems"),
      section("certifications", "Certifications"),
      section("education", "Education"),
      section("languages", "Languages"),
    ],
    senior: [
      section("summary", "Summary"),
      section("achievements", "Key Achievements"),
      section("experience", "Experience"),
      section("skills", "Core Competencies"),
      section("certifications", "Certifications & Memberships"),
      section("education", "Education"),
      optional("languages", "Languages"),
    ],
  },
  entryFields: {
    experience: [
      { key: "headcount", label: "Headcount supported", placeholder: "350 employees" },
      { key: "sites", label: "Sites or countries", placeholder: "3 sites in Selangor" },
      { key: "hris", label: "HRIS used", placeholder: "Workday" },
      { key: "groups", label: "Employee groups", placeholder: "Office and production staff" },
    ],
    activities: [{ key: "members", label: "Members or participants", placeholder: "60 members" }],
    education: EDUCATION_FIELDS,
  },
  vocabulary: hrVocabulary,
  verbs: {
    strong: [
      "Recruited", "Onboarded", "Partnered", "Advised", "Coached", "Facilitated", "Launched",
      "Negotiated", "Mediated", "Implemented", "Streamlined", "Trained", "Administered",
      "Developed", "Reduced", "Improved", "Resolved", "Introduced",
    ],
    weak: WEAK_VERBS,
  },
  metricPrompts: [
    { question: "How many roles did you fill, and in how long?", about: ["Recruitment", "Talent acquisition", "Sourcing", "Mass recruitment", "Time to hire"] },
    { question: "How many employees were on the payroll, and how accurate was it?", about: ["Payroll", "Statutory contributions", "Multi-country payroll"] },
    { question: "How did turnover change, and over what period?", about: ["Retention", "Employee engagement", "Exit interviews"] },
    { question: "How many people did you train, or how many training hours did you run?", about: ["Training and development", "Facilitation", "HRD Corp"] },
    { question: "How many new joiners did you bring on board?", about: ["Onboarding", "Orientation"] },
    { question: "How many cases did you handle, and how were they resolved overall?", about: ["Employee relations", "Grievance handling", "Disciplinary process", "Domestic inquiry", "Workplace investigations"] },
    { question: "How many reviews were completed on time?", about: ["Performance management"] },
    { question: "How many employees do these policies cover?", about: ["HR policies", "HR compliance", "Employee records"] },
    { question: "What was the size of the budget?", about: ["HR budgeting", "Compensation and benefits", "Incentive schemes"] },
    { question: "How many employees and leaders did you support?", about: ["HR business partnering", "Organizational design", "Restructuring"] },
  ],
  pointPatterns: [
    {
      pattern: "Ran {programme} for {number} employees, improving {measure}",
      example: "Ran onboarding for 120 new joiners, cutting first-year turnover from 24% to 15%",
    },
    {
      pattern: "Filled {number} {type} roles in {time}, through {channels}",
      example: "Filled 38 production roles in 10 weeks, through referrals and career fairs",
    },
    {
      pattern: "Processed payroll for {number} employees, with {accuracy or timing}",
      example: "Processed monthly payroll for 350 employees, with no late EPF or SOCSO submissions",
    },
  ],
  rubric: [
    {
      id: "hr-headcount",
      label: "Roles show the headcount supported",
      advice: "Add how many employees you supported. It is the quickest way to show the size of a role.",
      weight: 3,
      stages: ["mid", "senior"],
      check: { type: "field", role: "experience", key: "headcount" },
    },
    {
      id: "hr-numbers",
      label: "Results have numbers",
      advice: "Add time to hire, turnover, headcount or training figures to more of your points.",
      weight: 2,
      check: { type: "numbers", share: 0.3 },
    },
    {
      id: "hr-certifications",
      label: "Professional certification",
      advice: "Add any HR certification or membership, including one in progress.",
      weight: 1,
      stages: ["mid", "senior"],
      check: { type: "section", role: "certifications" },
    },
    {
      id: "hr-skills",
      label: "Covers the HR areas you know",
      advice: "List the HR areas and systems you have worked with.",
      weight: 2,
      check: { type: "skills", min: 6 },
    },
    {
      id: "hr-confidential",
      label: "Protects employees",
      advice:
        "Leave out employee names, exact salaries and details of individual cases. Say \"a disciplinary case\" or \"a senior hire\" instead.",
      weight: 3,
      check: { type: "confidential", about: "people" },
    },
  ],
  designs: ["professional", "classic", "modern", "executive"],
  aiGuidance:
    "The reader is an HR manager. Show scale through headcount and outcomes for people. Never name an employee, give an individual's salary, or describe a case so that someone could be recognised.",
};
