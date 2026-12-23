import { engineeringVocabulary } from "./vocabulary/engineering";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

/** Civil, mechanical, electrical and process engineering. Software is in the IT pack. */
export const engineeringPack: DisciplinePack = {
  id: "engineering",
  label: "Engineering",
  reviewed: false,
  recipes: {
    entry: [
      section("summary", "Summary"),
      section("education", "Education"),
      section("projects", "Design & Final Year Projects"),
      section("experience", "Internships & Experience"),
      section("skills", "Technical Skills"),
      section("certifications", "Registration & Certifications"),
      optional("activities", "Activities"),
      optional("languages", "Languages"),
    ],
    mid: [
      section("summary", "Summary"),
      section("certifications", "Registration & Certifications"),
      section("experience", "Experience"),
      optional("projects", "Selected Projects"),
      section("skills", "Technical Skills"),
      section("education", "Education"),
      optional("languages", "Languages"),
    ],
    senior: [
      section("summary", "Summary"),
      section("certifications", "Registration & Certifications"),
      section("experience", "Experience"),
      section("projects", "Selected Projects"),
      section("skills", "Technical Skills"),
      section("education", "Education"),
      optional("languages", "Languages"),
    ],
  },
  entryFields: {
    experience: [
      { key: "industry", label: "Industry", placeholder: "Highways, or semiconductor" },
      { key: "value", label: "Project value", placeholder: "RM120 million" },
      { key: "plant", label: "Site or plant", placeholder: "2 lines, 300 staff" },
      { key: "standard", label: "Standards", placeholder: "Eurocode, ISO 9001" },
    ],
    projects: [
      { key: "value", label: "Project value", placeholder: "RM18 million" },
      { key: "role", label: "Role", placeholder: "Design engineer" },
      { key: "stack", label: "Software used", placeholder: "SolidWorks, ANSYS" },
      { key: "standard", label: "Standards", placeholder: "Eurocode 2" },
    ],
    education: EDUCATION_FIELDS,
  },
  vocabulary: engineeringVocabulary,
  verbs: {
    strong: [
      "Designed", "Built", "Commissioned", "Installed", "Inspected", "Calculated", "Tested",
      "Reduced", "Improved", "Supervised", "Analysed", "Maintained", "Validated", "Specified",
      "Delivered", "Redesigned", "Standardised", "Resolved",
    ],
    weak: WEAK_VERBS,
  },
  metricPrompts: [
    { question: "What was the project worth, and did it finish on time and on budget?", about: ["Construction management", "Site supervision", "Project planning", "Contract administration", "Tendering"] },
    { question: "How large was what you designed? Span, load, area or capacity?", about: ["Structural design", "Mechanical design", "Electrical design", "HVAC", "Piping design", "Geotechnical engineering", "Drainage design"] },
    { question: "How much did downtime fall, or time between failures rise?", about: ["Preventive maintenance", "Equipment maintenance", "Reliability engineering", "Root cause analysis"] },
    { question: "How did yield, scrap or cycle time change?", about: ["Process engineering", "Lean manufacturing", "Statistical process control", "Production planning", "Process validation"] },
    { question: "How many defects or non-conformances, before and after?", about: ["Quality control", "Quality management systems", "Inspection"] },
    { question: "How many hours without a lost-time injury?", about: ["Occupational safety and health", "HIRARC", "Permit to work"] },
    { question: "How much energy or money did it save?", about: ["Energy efficiency", "Cost estimation", "Value engineering"] },
    { question: "How many inputs, panels or machines did you automate or commission?", about: ["PLC programming", "SCADA", "Commissioning", "Instrumentation", "Industrial automation"] },
    { question: "How many people or subcontractors did you supervise?", about: ["Site supervision", "Subcontractor management"] },
  ],
  pointPatterns: [
    {
      pattern: "Designed {what, with its size} to {standard}, {result}",
      example: "Designed a 24 m composite footbridge to Eurocode 4, saving 11 tonnes of steel",
    },
    {
      pattern: "Reduced {downtime, scrap or cost} by {amount}, by {what you changed}",
      example: "Reduced filling line downtime by 28%, by moving to vibration-based maintenance",
    },
    {
      pattern: "Supervised {works} worth {value}, {time, quality or safety result}",
      example: "Supervised drainage works worth RM14 million, finished three weeks early with no lost-time injury",
    },
  ],
  rubric: [
    {
      id: "engineering-registration",
      label: "Registration is clear",
      advice: "Add your registration, such as Graduate Engineer with BEM, and any competency cards. Say so if one is in progress.",
      weight: 3,
      check: { type: "section", role: "certifications" },
    },
    {
      id: "engineering-numbers",
      label: "Results have numbers",
      advice: "Add sizes, values, downtime, yield or savings to more of your points.",
      weight: 3,
      check: { type: "numbers", share: 0.4 },
    },
    {
      id: "engineering-projects",
      label: "Projects show what you can design",
      advice: "Add your final year or design project, with the software and standard you used.",
      weight: 2,
      stages: ["entry"],
      check: { type: "section", role: "projects" },
    },
    {
      id: "engineering-industry",
      label: "Roles name the industry",
      advice: "Add the industry or type of project. Titles alone do not show it.",
      weight: 1,
      stages: ["mid", "senior"],
      check: { type: "field", role: "experience", key: "industry" },
    },
    {
      id: "engineering-skills",
      label: "Software and technical skills are listed",
      advice: "List the software, standards and methods you can use without help.",
      weight: 2,
      check: { type: "skills", min: 7 },
    },
  ],
  designs: ["professional", "classic", "compact", "modern"],
  aiGuidance:
    "The reader is an engineering manager. Keep every quantity, unit and standard exactly as given. Never imply the candidate signed off, certified or was registered for something they did not say.",
};
