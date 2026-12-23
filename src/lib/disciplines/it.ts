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
  tracks: [
    {
      id: "software",
      label: "Software Development",
      metricPrompts: [
        { question: "How many users or requests does it serve?", about: ["Mobile development", "Full-stack development", "API development", "Microservices"] },
      ],
      aiGuidance: "This candidate writes software. Prefer what was built and shipped, and its effect on users.",
    },
    {
      id: "data",
      label: "Data & Analytics",
      entryFields: {
        experience: [
          { key: "stack", label: "Tools used", placeholder: "Python, SQL, dbt, Power BI" },
          { key: "data-volume", label: "Data volume", placeholder: "2 million rows a day" },
          { key: "team", label: "Team size", placeholder: "4 analysts" },
        ],
        projects: [
          { key: "stack", label: "Tools used", placeholder: "Python, Pandas, Tableau" },
          { key: "data-volume", label: "Data volume", placeholder: "Three years of sales records" },
          { key: "repository", label: "Repository", placeholder: "github.com/you/project" },
        ],
      },
      strongVerbs: ["Analysed", "Modelled", "Built", "Automated", "Forecast", "Visualised"],
      metricPrompts: [
        { question: "How much data did it handle, and how often did it run?", about: ["ETL", "Data engineering", "Data warehousing", "Airflow", "Spark"] },
        { question: "Who used the result, and what did they decide with it?", about: ["Data visualization", "Data modeling", "Statistics", "Dashboards", "Data analysis"] },
        { question: "How accurate was the model, against what baseline?", about: ["Machine learning", "Deep learning", "Recommender systems"] },
      ],
      pointPatterns: [
        {
          pattern: "Built {dashboard or pipeline} with {tools}, used by {who} to {decision}",
          example: "Built a stock dashboard with SQL and Power BI, used by 12 store managers to plan orders",
        },
        {
          pattern: "Modelled {what} from {data}, improving {measure} from {before} to {after}",
          example: "Modelled customer churn from two years of billing data, improving recall from 58% to 74%",
        },
      ],
      aiGuidance: "This candidate works with data. Prefer the question answered and who used the answer over a list of tools.",
    },
    {
      id: "support",
      label: "Support & Infrastructure",
      recipes: {
        entry: [
          section("summary", "Summary"),
          section("certifications", "Certifications"),
          section("skills", "Technical Skills"),
          optional("projects", "Projects & Labs"),
          section("education", "Education"),
          section("experience", "Internships & Experience"),
          optional("activities", "Activities"),
        ],
        mid: [
          section("summary", "Summary"),
          section("skills", "Technical Skills"),
          section("certifications", "Certifications"),
          section("experience", "Experience"),
          optional("projects", "Projects"),
          section("education", "Education"),
          optional("languages", "Languages"),
        ],
        senior: [
          section("summary", "Summary"),
          section("experience", "Experience"),
          section("skills", "Technical Skills"),
          section("certifications", "Certifications"),
          optional("projects", "Selected Projects"),
          section("education", "Education"),
        ],
      },
      entryFields: {
        experience: [
          { key: "users", label: "Users supported", placeholder: "400 users" },
          { key: "sites", label: "Sites or devices", placeholder: "3 sites, 520 devices" },
          { key: "environment", label: "Environment", placeholder: "Microsoft 365, Windows Server, Cisco" },
        ],
        projects: [
          { key: "environment", label: "Environment", placeholder: "Proxmox, pfSense, Ubuntu" },
          { key: "team", label: "Team size", placeholder: "Solo" },
        ],
      },
      strongVerbs: ["Resolved", "Configured", "Migrated", "Deployed", "Secured", "Automated"],
      metricPrompts: [
        { question: "How many tickets a week did you close, and how fast?", about: ["Troubleshooting", "Network troubleshooting", "SLAs", "ITIL"] },
        { question: "How many users, devices or sites did you look after?", about: ["Microsoft 365", "Windows Server", "Microsoft Intune", "Virtualization", "LAN/WAN"] },
      ],
      pointPatterns: [
        {
          pattern: "Supported {number} users on {systems}, resolving {share} within {time}",
          example: "Supported 400 users across 3 sites, resolving 92% of tickets within one day",
        },
      ],
      rubric: {
        drop: ["it-stack", "it-projects", "it-link"],
        add: [
          {
            id: "it-support-users",
            label: "Roles show how many people you supported",
            advice: "Add the number of users, devices or sites. It shows the size of the job at a glance.",
            weight: 3,
            check: { type: "field", role: "experience", key: "users" },
          },
          {
            id: "it-support-certifications",
            label: "Certifications are listed",
            advice: "Add certifications such as CompTIA, Microsoft or Cisco, with any you are studying for marked as in progress.",
            weight: 2,
            check: { type: "section", role: "certifications" },
          },
        ],
      },
      designs: ["professional", "compact", "classic"],
      aiGuidance: "This candidate keeps systems running and helps people use them. Prefer users supported, response times and uptime.",
    },
    {
      id: "security",
      label: "Cybersecurity",
      recipes: {
        entry: [
          section("summary", "Summary"),
          section("certifications", "Certifications"),
          section("skills", "Technical Skills"),
          section("projects", "Projects & Labs"),
          section("education", "Education"),
          section("experience", "Internships & Experience"),
          optional("activities", "Activities"),
        ],
        mid: [
          section("summary", "Summary"),
          section("skills", "Technical Skills"),
          section("certifications", "Certifications"),
          section("experience", "Experience"),
          optional("projects", "Projects"),
          section("education", "Education"),
        ],
        senior: [
          section("summary", "Summary"),
          section("certifications", "Certifications"),
          section("experience", "Experience"),
          section("skills", "Technical Skills"),
          optional("projects", "Selected Projects"),
          section("education", "Education"),
        ],
      },
      entryFields: {
        experience: [
          { key: "environment", label: "Environment", placeholder: "Azure, 2,000 endpoints" },
          { key: "stack", label: "Tools used", placeholder: "Splunk, Defender, Nessus" },
          { key: "standard", label: "Standards", placeholder: "ISO 27001" },
        ],
      },
      strongVerbs: ["Secured", "Investigated", "Detected", "Tested", "Hardened", "Remediated"],
      metricPrompts: [
        { question: "How many alerts or incidents did you handle, and how fast?", about: ["SIEM", "Security operations", "Threat detection", "Incident management"] },
        { question: "How many findings were fixed, and in what time?", about: ["Web application security", "Security testing", "Bug bounty"] },
      ],
      pointPatterns: [
        {
          pattern: "Investigated {number} {alerts} with {tool}, cutting {measure} from {before} to {after}",
          example: "Investigated 60 alerts a week in Splunk, cutting response time from 4 hours to 50 minutes",
        },
      ],
      rubric: {
        drop: ["it-stack", "it-link"],
        add: [
          {
            id: "it-security-certifications",
            label: "Certifications are listed",
            advice: "Add your security certifications, with any you are studying for marked as in progress.",
            weight: 3,
            check: { type: "section", role: "certifications" },
          },
          {
            id: "it-security-confidential",
            label: "Protects clients",
            advice: "Do not name an organisation next to a weakness you found in it. Describe it instead: \"a regional bank\".",
            weight: 3,
            check: { type: "confidential", about: "clients" },
          },
        ],
      },
      aiGuidance: "This candidate works in security. Never describe a weakness so that the organisation could be recognised.",
    },
  ],
};
