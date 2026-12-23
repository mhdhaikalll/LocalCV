import type { DisciplineId } from "@/lib/model";

export interface ExampleEntry {
  title: string;
  organisation?: string;
  location?: string;
  start?: string;
  /** Absent for something still going on. */
  end?: string;
  fields?: Record<string, string>;
  summary?: string;
  points?: string[];
}

export interface Example {
  name: string;
  headline: string;
  location: string;
  website?: string;
  summary: string;
  jobs: ExampleEntry[];
  projects?: ExampleEntry[];
  activities?: ExampleEntry[];
  skills: Record<string, string[]>;
  systems?: string[];
  certifications: { name: string; issuer: string; date: string; note?: string }[];
  education: ExampleEntry[];
  languages: string[];
  /** A job post this person could answer, for trying out tailoring. */
  jobPost: { jobTitle: string; company: string; description: string };
}

/** Invented people and companies. Nothing here describes anyone real. */
export const EXAMPLES: Record<DisciplineId, Example> = {
  it: {
    name: "Farid Contoh",
    headline: "Backend Engineer",
    location: "Petaling Jaya, Selangor",
    website: "https://example.com/farid",
    summary:
      "Backend engineer with five years building payment and booking systems. I keep services small, measured and easy to hand over.",
    jobs: [
      {
        title: "Backend Engineer",
        organisation: "Bayar Pantas",
        location: "Kuala Lumpur",
        start: "Mar 2022",
        fields: { stack: "TypeScript, Node.js, PostgreSQL, Redis", team: "6 engineers" },
        points: [
          "Rebuilt the settlement service with Node.js and Redis, cutting failed payouts by 38%.",
          "Reduced the slowest PostgreSQL report from 40 seconds to 3 by redesigning its indexes.",
          "Introduced contract tests to the CI/CD pipeline, which caught 21 breaking changes before release.",
          "Mentored two junior engineers through their first production releases.",
        ],
      },
      {
        title: "Software Developer",
        organisation: "Tiket Laju",
        location: "Shah Alam",
        start: "Jan 2020",
        end: "Feb 2022",
        fields: { stack: "PHP, Laravel, MySQL" },
        points: [
          "Built the seat booking API used by 14 bus operators and 60,000 monthly users.",
          "Moved nightly jobs to a queue, so reports were ready before 7 am instead of noon.",
        ],
      },
    ],
    projects: [
      {
        title: "Solat Times API",
        fields: { stack: "Go, SQLite, Docker" },
        summary: "An open-source prayer times service with 900 daily requests.",
        points: ["Documented every endpoint with OpenAPI and kept test coverage above 90%."],
      },
    ],
    skills: {
      Languages: ["TypeScript", "PHP", "Go", "SQL"],
      "Back end": ["Node.js", "Laravel", "PostgreSQL", "Redis"],
      "Cloud and tools": ["AWS", "Docker", "GitHub Actions"],
    },
    certifications: [
      { name: "AWS Certified Developer – Associate", issuer: "Amazon Web Services", date: "Aug 2023" },
    ],
    education: [
      {
        title: "Bachelor of Computer Science (Hons)",
        organisation: "Universiti Contoh",
        start: "2015",
        end: "2019",
        fields: { cgpa: "3.61 / 4.00" },
      },
    ],
    languages: ["Malay (native)", "English (professional)"],
    jobPost: {
      jobTitle: "Senior Backend Engineer",
      company: "Contoh Digital",
      description: `Senior Backend Engineer

You will build and run the services behind our payments platform.

Requirements
- At least 4 years of back-end development with Node.js and TypeScript
- Strong SQL, preferably PostgreSQL
- Experience with Docker and Kubernetes
- Able to write automated tests and work with CI/CD

Nice to have
- AWS
- Kafka or another message queue`,
    },
  },
  hr: {
    name: "Aisyah Contoh",
    headline: "HR Executive",
    location: "Klang, Selangor",
    summary:
      "HR executive with six years in manufacturing, covering recruitment, payroll and employee relations for up to 450 employees.",
    jobs: [
      {
        title: "Senior HR Executive",
        organisation: "Kilang Maju",
        location: "Klang",
        start: "Jun 2021",
        fields: { headcount: "450 employees", hris: "SQL Payroll" },
        points: [
          "Filled 62 production roles in 2024 and cut average time to hire from 41 to 26 days.",
          "Processed monthly payroll for 450 employees, with no late EPF or SOCSO submissions in three years.",
          "Redesigned onboarding with line leaders, lowering first-year turnover from 24% to 15%.",
          "Advised 11 supervisors on attendance and disciplinary cases under the Employment Act.",
        ],
      },
      {
        title: "HR Assistant",
        organisation: "Hotel Contoh",
        location: "Port Dickson",
        start: "Feb 2019",
        end: "May 2021",
        fields: { headcount: "120 employees" },
        points: [
          "Coordinated orientation for 85 new joiners and kept every employee record audit-ready.",
          "Organised 14 training sessions claimed through HRD Corp.",
        ],
      },
    ],
    activities: [
      {
        title: "Volunteer Career Coach",
        organisation: "Kelab Kerjaya Contoh",
        start: "2022",
        points: ["Reviewed resumes for 40 school leavers before their first interviews."],
      },
    ],
    skills: {
      "Core areas": ["Recruitment", "Payroll", "Onboarding", "Employee relations", "Training and development"],
      Compliance: ["Employment Act 1955", "EPF, SOCSO and EIS", "HRD Corp claims"],
    },
    systems: ["SQL Payroll", "Microsoft Excel", "JobStreet"],
    certifications: [
      { name: "Certificate in Human Resource Management", issuer: "Institut Contoh", date: "2022" },
    ],
    education: [
      {
        title: "Bachelor of Human Resource Management (Hons)",
        organisation: "Universiti Contoh",
        start: "2014",
        end: "2018",
        fields: { cgpa: "3.48 / 4.00" },
      },
    ],
    languages: ["Malay (native)", "English (professional)", "Mandarin (basic)"],
    jobPost: {
      jobTitle: "Assistant HR Manager",
      company: "Contoh Plastics",
      description: `Assistant HR Manager

You will lead recruitment and payroll for our plant in Shah Alam.

Requirements
- Degree in Human Resource Management
- At least 5 years of experience in manufacturing
- Recruitment and payroll for more than 300 employees
- Good knowledge of the Employment Act and domestic inquiry

Nice to have
- Experience with HRD Corp claims
- Performance management`,
    },
  },
  accounting: {
    name: "Wei Ling Contoh",
    headline: "Senior Accountant",
    location: "Subang Jaya, Selangor",
    summary:
      "Accountant with seven years in audit and manufacturing groups. I close on time, explain the numbers and leave clean files behind.",
    jobs: [
      {
        title: "Senior Accountant",
        organisation: "Teratai Holdings",
        location: "Subang Jaya",
        start: "Apr 2021",
        fields: { industry: "Manufacturing", size: "RM80 million revenue", erp: "SAP" },
        points: [
          "Shortened the month-end close from nine working days to five across four entities.",
          "Prepared group consolidation under MFRS, with no audit adjustments for two years.",
          "Reconciled 45 vendor accounts a month and cleared RM210,000 in old differences.",
          "Built a cash flow forecast that stayed within 4% of actual for six quarters.",
        ],
      },
      {
        title: "Audit Associate",
        organisation: "Bakti & Partners",
        location: "Kuala Lumpur",
        start: "Jan 2018",
        end: "Mar 2021",
        points: [
          "Audited 16 companies in trading and property, with revenue of up to RM250 million.",
          "Found RM1.2 million in stock errors at a manufacturing client before its accounts were signed.",
        ],
      },
    ],
    skills: {
      Accounting: ["Month-end close", "Consolidation", "Bank reconciliation", "Cash flow forecasting"],
      Standards: ["MFRS", "SST", "Corporate tax"],
      Systems: ["SAP", "SQL Accounting", "Microsoft Excel"],
    },
    certifications: [
      { name: "ACCA", issuer: "Association of Chartered Certified Accountants", date: "2020", note: "Member" },
    ],
    education: [
      {
        title: "Bachelor of Accounting (Hons)",
        organisation: "Universiti Contoh",
        start: "2013",
        end: "2017",
        fields: { cgpa: "3.72 / 4.00" },
      },
    ],
    languages: ["Mandarin (native)", "English (professional)", "Malay (professional)"],
    jobPost: {
      jobTitle: "Assistant Finance Manager",
      company: "Contoh Foods",
      description: `Assistant Finance Manager

You will own monthly reporting for a group of five companies.

Requirements
- ACCA, CPA or MIA member
- At least 5 years of experience, including audit
- Month-end close, consolidation and MFRS reporting
- Budgeting and forecasting

Nice to have
- SAP
- Transfer pricing`,
    },
  },
  general: {
    name: "Kavitha Contoh",
    headline: "Operations Coordinator",
    location: "Johor Bahru, Johor",
    summary:
      "Operations coordinator with four years keeping deliveries, suppliers and schedules on track for a regional distributor.",
    jobs: [
      {
        title: "Operations Coordinator",
        organisation: "Selatan Logistik",
        location: "Johor Bahru",
        start: "Aug 2021",
        points: [
          "Scheduled 120 deliveries a week across Johor and Melaka, with 97% arriving on time.",
          "Negotiated new terms with three transport suppliers, saving RM48,000 a year.",
          "Created a shared tracker that cut daily status calls from 30 to 8.",
        ],
      },
      {
        title: "Customer Service Assistant",
        organisation: "Kedai Contoh",
        location: "Batu Pahat",
        start: "Jan 2020",
        end: "Jul 2021",
        points: [
          "Answered 60 customer enquiries a day by phone and chat.",
          "Resolved 9 in 10 complaints without passing them on.",
        ],
      },
    ],
    skills: {
      Operations: ["Scheduling", "Supplier management", "Inventory control"],
      Tools: ["Microsoft Excel", "Google Sheets", "Microsoft Office"],
    },
    certifications: [{ name: "Occupational First Aid", issuer: "Pusat Latihan Contoh", date: "2023" }],
    education: [
      {
        title: "Diploma in Business Studies",
        organisation: "Politeknik Contoh",
        start: "2017",
        end: "2019",
      },
    ],
    languages: ["Tamil (native)", "Malay (fluent)", "English (fluent)"],
    jobPost: {
      jobTitle: "Operations Executive",
      company: "Contoh Freight",
      description: `Operations Executive

You will plan deliveries and look after our transport suppliers.

Requirements
- Diploma or degree in any field
- At least 3 years of experience in logistics
- Strong Microsoft Excel
- Good communication in English and Malay

Nice to have
- Inventory control`,
    },
  },
};
