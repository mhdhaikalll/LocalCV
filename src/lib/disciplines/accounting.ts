import { accountingVocabulary } from "./vocabulary/accounting";
import { EDUCATION_FIELDS, optional, section, WEAK_VERBS } from "./recipes";
import type { DisciplinePack } from "./types";

export const accountingPack: DisciplinePack = {
  id: "accounting",
  label: "Accounting & Finance",
  reviewed: false,
  recipes: {
    entry: [
      section("summary", "Summary"),
      section("education", "Education"),
      section("certifications", "Professional Qualification Progress"),
      section("experience", "Internships & Experience"),
      section("skills", "Accounting Skills & Systems"),
      optional("activities", "Activities"),
      optional("references", "References"),
    ],
    mid: [
      section("summary", "Summary"),
      section("certifications", "Professional Qualifications"),
      section("experience", "Experience"),
      section("skills", "Accounting Skills & Systems"),
      section("education", "Education"),
      optional("languages", "Languages"),
    ],
    senior: [
      section("summary", "Summary"),
      section("certifications", "Professional Qualifications & Memberships"),
      section("experience", "Experience"),
      optional("engagements", "Selected Engagements"),
      section("skills", "Skills & Systems"),
      section("education", "Education"),
    ],
  },
  entryFields: {
    experience: [
      { key: "industry", label: "Industry", placeholder: "Manufacturing, listed group" },
      { key: "size", label: "Revenue or portfolio size", placeholder: "RM80 million revenue" },
      { key: "standard", label: "Reporting standard", placeholder: "MFRS" },
      { key: "erp", label: "ERP or software", placeholder: "SAP" },
    ],
    engagements: [
      { key: "industry", label: "Client industry", placeholder: "A listed plantation group" },
      { key: "size", label: "Client size", placeholder: "RM250 million revenue" },
      { key: "standard", label: "Reporting standard", placeholder: "MFRS" },
    ],
    education: EDUCATION_FIELDS,
  },
  vocabulary: accountingVocabulary,
  verbs: {
    strong: [
      "Prepared", "Reconciled", "Audited", "Analysed", "Closed", "Consolidated", "Forecast",
      "Reviewed", "Reported", "Recovered", "Reduced", "Streamlined", "Implemented", "Budgeted",
      "Computed", "Filed", "Identified", "Automated",
    ],
    weak: WEAK_VERBS,
  },
  metricPrompts: [
    { question: "How many days did the close take, before and after?", about: ["Month-end close", "Year-end close", "Consolidation"] },
    { question: "How many invoices or payments did you process a month?", about: ["Accounts payable", "Invoice processing", "Payment runs", "Expense claims"] },
    { question: "How much was outstanding, and how much did you collect?", about: ["Accounts receivable", "Credit control", "Ageing reports"] },
    { question: "How many accounts did you reconcile, and for what value?", about: ["Account reconciliation", "Bank reconciliation", "Vendor reconciliation", "Intercompany reconciliation"] },
    { question: "How many audits did you work on, and how large were the clients?", about: ["Audit", "Statutory audit", "Internal audit"] },
    { question: "Were there any audit adjustments, or fewer than the year before?", about: ["Financial statements", "Financial reporting", "Audit schedules"] },
    { question: "How many entities or clients did you file for? Any penalties?", about: ["Tax compliance", "Corporate tax", "Tax computations", "SST", "Indirect tax"] },
    { question: "How close was the forecast to the actual figure?", about: ["Budgeting", "Forecasting", "FP&A", "Variance analysis"] },
    { question: "How much did you save or recover?", about: ["Cost analysis", "Cost accounting", "Internal controls"] },
    { question: "How many entities did you look after?", about: ["Full set of accounts", "Management accounts", "General ledger"] },
  ],
  pointPatterns: [
    {
      pattern: "Prepared {report} for {entity and size}, {speed or accuracy result}",
      example: "Prepared monthly accounts for 4 entities with RM60 million revenue, 3 days faster than before",
    },
    {
      pattern: "Reconciled {number} {accounts} a month, clearing {amount}",
      example: "Reconciled 45 vendor accounts a month, clearing RM210,000 in old differences",
    },
    {
      pattern: "Audited {type of client} under {standard}, {finding or outcome}",
      example: "Audited a listed manufacturing client under MFRS, identifying RM1.2 million in stock errors",
    },
  ],
  rubric: [
    {
      id: "accounting-qualification",
      label: "Professional qualification is clear",
      advice: "Add your professional qualification, or the papers you have passed so far.",
      weight: 3,
      check: { type: "section", role: "certifications" },
    },
    {
      id: "accounting-cgpa",
      label: "CGPA is shown",
      advice: "Add your CGPA if it is good. Audit firms often screen fresh graduates on it.",
      weight: 2,
      stages: ["entry"],
      check: { type: "field", role: "education", key: "cgpa" },
    },
    {
      id: "accounting-size",
      label: "Roles show the size of the business",
      advice: "Add revenue, number of entities or portfolio size, rounded if it is not public.",
      weight: 2,
      stages: ["mid", "senior"],
      check: { type: "field", role: "experience", key: "size" },
    },
    {
      id: "accounting-numbers",
      label: "Results have numbers",
      advice: "Add volumes, values or days saved to more of your points.",
      weight: 3,
      check: { type: "numbers", share: 0.4 },
    },
    {
      id: "accounting-skills",
      label: "Accounting software and skills are listed",
      advice: "List the accounting areas and software you have used.",
      weight: 2,
      check: { type: "skills", min: 6 },
    },
    {
      id: "accounting-confidential",
      label: "Protects clients",
      advice:
        "Describe clients instead of naming them, unless the engagement is public: \"a listed manufacturing client\".",
      weight: 3,
      check: { type: "confidential", about: "clients" },
    },
  ],
  designs: ["classic", "professional", "minimal", "executive"],
  aiGuidance:
    "The reader is a finance manager or audit partner who values accuracy over flair. Keep figures exactly as given, with their currency. Never name a client the candidate has not named, and never imply a qualification is complete when it is in progress.",
};
