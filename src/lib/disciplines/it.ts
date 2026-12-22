import { itVocabulary } from "./vocabulary/it";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

export const itPack: DisciplinePack = {
  id: "it",
  label: "IT",
  reviewed: false,
  recipes: {
    entry: [
      optional("summary", "Summary"),
      section("education", "Education"),
      section("skills", "Technical Skills"),
      section("projects", "Projects"),
      section("experience", "Internships & Experience"),
      optional("certifications", "Certifications"),
      optional("activities", "Activities"),
    ],
    mid: [
      section("summary", "Summary"),
      section("skills", "Technical Skills"),
      section("experience", "Experience"),
      optional("projects", "Projects"),
      optional("certifications", "Certifications"),
      section("education", "Education"),
    ],
    senior: [
      section("summary", "Summary"),
      section("experience", "Experience"),
      section("skills", "Technical Skills"),
      optional("projects", "Selected Projects"),
      optional("certifications", "Certifications"),
      section("education", "Education"),
    ],
  },
  entryFields: {
    experience: [
      { key: "stack", label: "Tech stack", placeholder: "TypeScript, React, PostgreSQL" },
      { key: "team", label: "Team size", placeholder: "6 engineers" },
      { key: "scale", label: "Scale", placeholder: "40,000 monthly users" },
    ],
    projects: [
      { key: "stack", label: "Tech stack", placeholder: "Flutter, Firebase" },
      { key: "repository", label: "Repository", placeholder: "github.com/you/project" },
      { key: "team", label: "Team size", placeholder: "Solo, or 4 students" },
    ],
    education: EDUCATION_FIELDS,
  },
  vocabulary: itVocabulary,
  verbs: {
    strong: [
      "Built", "Designed", "Implemented", "Shipped", "Migrated", "Automated", "Optimised",
      "Refactored", "Deployed", "Integrated", "Debugged", "Architected", "Secured", "Scaled",
      "Resolved", "Configured", "Reduced", "Tested",
    ],
    weak: [...WEAK_VERBS, "coded", "used"],
  },
  metricPrompts: [
    { question: "How many users or requests does it serve?", about: ["Back-end development", "Front-end development", "Mobile development", "Distributed systems"] },
    { question: "How much faster did it become? From what to what?", about: ["Performance tuning", "Query optimization", "Caching", "Core Web Vitals"] },
    { question: "What uptime did you keep, or how many incidents did you prevent?", about: ["Monitoring", "Incident management", "On-call", "Site reliability engineering"] },
    { question: "How often did the team deploy, before and after?", about: ["CI/CD", "DevOps"] },
    { question: "How much did test coverage rise, or how many bugs were caught?", about: ["Unit testing", "Test automation", "Quality assurance", "UAT"] },
    { question: "How many tickets a week did you close, and how fast?", about: ["Help desk", "Technical support", "Ticketing systems"] },
    { question: "How many users, devices or sites did you support?", about: ["System administration", "Networking", "Active Directory", "Hardware troubleshooting", "Device management"] },
    { question: "How much data did it handle?", about: ["ETL", "Data warehousing", "Big data", "Stream processing"] },
    { question: "How many vulnerabilities were found or fixed?", about: ["Vulnerability management", "Penetration testing", "Application security"] },
    { question: "How much did it save in cloud costs or manual hours?", about: ["AWS", "Azure", "Google Cloud", "Automation"] },
  ],
  pointPatterns: [
    {
      pattern: "Built {what} with {tools}, reducing {measure} by {amount}",
      example: "Built a report exporter with Node.js and Redis, reducing wait time from 40 s to 6 s",
    },
    {
      pattern: "Migrated {system} from {old} to {new}, with {result}",
      example: "Migrated 14 services from VMs to Kubernetes, with no customer downtime",
    },
    {
      pattern: "Supported {number} users on {systems}, resolving {share} within {time}",
      example: "Supported 400 users on Microsoft 365, resolving 92% of tickets within one day",
    },
  ],
  rubric: [
    {
      id: "it-skills",
      label: "Technical skills are easy to scan",
      advice: "List the languages, frameworks and tools you can discuss in an interview.",
      weight: 3,
      check: { type: "skills", min: 8 },
    },
    {
      id: "it-stack",
      label: "Projects name their tech stack",
      advice: "Add the tech stack to each project, so a reader can see where you used a skill.",
      weight: 2,
      stages: ["entry", "mid"],
      check: { type: "field", role: "projects", key: "stack" },
    },
    {
      id: "it-projects",
      label: "Projects show what you can build",
      advice: "Add two or three projects. They stand in for experience at this stage.",
      weight: 3,
      stages: ["entry"],
      check: { type: "section", role: "projects" },
    },
    {
      id: "it-link",
      label: "Work can be looked up",
      advice: "Add GitHub or a portfolio, if you have public work worth showing.",
      weight: 1,
      check: { type: "link" },
    },
    {
      id: "it-numbers",
      label: "Results have numbers",
      advice: "Add scale, speed or reliability figures to more of your points.",
      weight: 2,
      check: { type: "numbers", share: 0.4 },
    },
  ],
  designs: ["modern", "professional", "compact", "classic"],
  aiGuidance:
    "The reader is a technical recruiter, then an engineer. Name the technology and what it achieved. Never add a tool, version or scale figure the candidate did not give.",
};
