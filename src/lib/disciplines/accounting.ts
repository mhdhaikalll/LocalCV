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
  tracks: [
    {
      id: "audit",
      label: "Audit",
      recipes: {
        mid: [
          section("summary", "Summary"),
          section("certifications", "Professional Qualifications"),
          section("experience", "Experience"),
          section("engagements", "Audit Engagements"),
          section("skills", "Accounting Skills & Systems"),
          section("education", "Education"),
          optional("languages", "Languages"),
        ],
        senior: [
          section("summary", "Summary"),
          section("certifications", "Professional Qualifications & Memberships"),
          section("experience", "Experience"),
          section("engagements", "Audit Engagements"),
          section("skills", "Skills & Systems"),
          section("education", "Education"),
        ],
      },
      entryFields: {
        experience: [
          { key: "industry", label: "Client industries", placeholder: "Manufacturing, property, trading" },
          { key: "size", label: "Largest client", placeholder: "RM250 million revenue" },
          { key: "standard", label: "Reporting standard", placeholder: "MFRS, MPERS" },
          { key: "erp", label: "Audit software", placeholder: "CaseWare" },
        ],
      },
      strongVerbs: ["Audited", "Tested", "Identified", "Reviewed", "Planned", "Verified"],
      metricPrompts: [
        { question: "How many audits did you work on, and how large were the clients?", about: ["Audit planning", "Working papers", "Substantive testing", "Tests of controls", "Stock take"] },
        { question: "How many people did you lead on the engagement?", about: ["Audit planning", "Audit reports", "Management letters"] },
      ],
      rubric: {
        add: [
          {
            id: "accounting-audit-industry",
            label: "Roles show who you audited",
            advice: "Add the industries of your clients, without their names.",
            weight: 2,
            check: { type: "field", role: "experience", key: "industry" },
          },
        ],
      },
      aiGuidance: "This candidate audits. Prefer the type and size of clients, the areas tested and what was found. Describe clients instead of naming them.",
    },
    {
      id: "tax",
      label: "Tax",
      entryFields: {
        experience: [
          { key: "entities", label: "Entities or clients", placeholder: "35 companies" },
          { key: "taxes", label: "Taxes covered", placeholder: "Corporate tax, SST, transfer pricing" },
          { key: "size", label: "Revenue or portfolio size", placeholder: "RM80 million revenue" },
          { key: "erp", label: "Tax software", placeholder: "e-Filing, SAP" },
        ],
      },
      strongVerbs: ["Filed", "Computed", "Advised", "Reviewed", "Recovered", "Prepared"],
      metricPrompts: [
        { question: "How many entities or clients did you file for? Any penalties?", about: ["Form C", "CP204", "LHDN", "Transfer pricing", "Withholding tax", "e-Invoicing"] },
        { question: "How much tax was saved or recovered, that can be shared?", about: ["Tax planning", "Tax audit", "Capital allowance", "R&D tax credits"] },
      ],
      pointPatterns: [
        {
          pattern: "Filed {type of return} for {number} entities, {accuracy or timing}",
          example: "Filed corporate tax returns for 35 companies, all before the deadline and with no penalties",
        },
      ],
      rubric: {
        drop: ["accounting-size"],
        add: [
          {
            id: "accounting-tax-entities",
            label: "Roles show how many you filed for",
            advice: "Add the number of companies or clients whose tax you handled.",
            weight: 2,
            check: { type: "field", role: "experience", key: "entities" },
          },
        ],
      },
      aiGuidance: "This candidate works in tax. Prefer the taxes covered, number of filings and deadlines met. Never suggest that tax was avoided improperly.",
    },
    {
      id: "management",
      label: "Management Accounting",
      entryFields: {
        experience: [
          { key: "industry", label: "Industry", placeholder: "Manufacturing" },
          { key: "size", label: "Revenue or portfolio size", placeholder: "RM80 million revenue" },
          { key: "entities", label: "Entities", placeholder: "4 companies" },
          { key: "erp", label: "ERP or software", placeholder: "SAP, Power BI" },
        ],
      },
      strongVerbs: ["Analysed", "Forecast", "Budgeted", "Closed", "Reported", "Reduced"],
      metricPrompts: [
        { question: "How close was the forecast to the actual figure?", about: ["Management accounts", "Cash flow management", "P&L management"] },
        { question: "What did the business change because of your analysis?", about: ["Financial analysis", "Profitability analysis", "Cost analysis", "Business partnering", "Pricing analysis"] },
      ],
      pointPatterns: [
        {
          pattern: "Analysed {cost or margin} for {business}, leading to {decision and amount}",
          example: "Analysed packaging costs for 3 plants, leading to a supplier change that saved RM180,000 a year",
        },
      ],
      rubric: { drop: ["accounting-confidential"] },
      aiGuidance: "This candidate informs decisions inside a company. Prefer the decision and its effect over the report itself.",
    },
  ],
};
