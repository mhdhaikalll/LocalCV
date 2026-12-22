import type { DisciplineId } from "@/lib/model";

/**
 * Invented posts in the style of Malaysian and international job boards. The
 * labels were written by hand, before the vocabulary, from what a recruiter in
 * the field would search for.
 */
export interface JobPostFixture {
  id: string;
  discipline: Exclude<DisciplineId, "general">;
  /** Skill terms exactly as the post words them. */
  skills: string[];
  /** Words that look important but are not skills of this job. */
  filler: string[];
  text: string;
}

export const JOB_POSTS: JobPostFixture[] = [
  {
    id: "it-frontend",
    discipline: "it",
    skills: [
      "React", "TypeScript", "Next.js", "REST APIs", "GraphQL", "Tailwind CSS", "Jest",
      "Playwright", "CI/CD", "GitHub Actions", "accessibility", "Figma", "Git", "code reviews",
      "Core Web Vitals", "Vue",
    ],
    filler: ["fast-paced", "passionate", "medical", "team player", "free snacks"],
    text: `Senior Frontend Engineer
Kuala Lumpur (Hybrid)

About us
We are a passionate, fast-paced fintech building payments for Southeast Asia.

What you'll do
- Build customer-facing features in React and TypeScript using Next.js
- Work with backend engineers on REST APIs and GraphQL
- Improve accessibility and Core Web Vitals across our web apps
- Take part in code reviews and mentor junior engineers

What we're looking for
- 5+ years of professional frontend experience
- Strong grasp of Tailwind CSS and modern styling
- Experience testing with Jest and Playwright
- Comfortable with Git and CI/CD, ideally GitHub Actions
- Able to work closely with designers in Figma
- A real team player

Nice to have
- Exposure to Vue

Benefits
- Medical and dental, EPF, SOCSO and EIS
- Free snacks and Java coffee every day`,
  },
  {
    id: "it-support",
    discipline: "it",
    skills: [
      "Active Directory", "Microsoft 365", "Windows Server", "help desk", "ticketing system",
      "ServiceNow", "LAN/WAN", "VPN", "TCP/IP", "DNS", "DHCP", "hardware troubleshooting", "ITIL",
      "CCNA", "CompTIA A+", "SLA", "asset management", "firewall",
    ],
    filler: ["own transport", "shift", "allowance", "positive attitude"],
    text: `IT SUPPORT EXECUTIVE

Responsibilities:
• Provide first level help desk support to 400 users across three sites
• Log and close cases in the ticketing system (ServiceNow) within SLA
• Administer Active Directory, Microsoft 365 and Windows Server
• Hardware troubleshooting for laptops, printers and meeting rooms
• Maintain LAN/WAN, VPN and firewall rules together with the vendor
• Keep the IT asset management register up to date

Requirements:
• Diploma or Degree in Computer Science, Information Technology or equivalent
• Minimum 2 years of working experience in a similar role
• Good knowledge of TCP/IP, DNS and DHCP
• CompTIA A+ or CCNA is an added advantage
• Familiar with ITIL processes
• Possess own transport and willing to work on shift
• Positive attitude

Shift allowance provided.`,
  },
  {
    id: "it-data",
    discipline: "it",
    skills: [
      "SQL", "Python", "Airflow", "dbt", "BigQuery", "Snowflake", "data modelling", "ETL",
      "data warehouse", "Kafka", "Spark", "Terraform", "GCP", "Looker", "data quality", "Docker",
    ],
    filler: ["curious", "stock options", "unlimited leave", "great salary"],
    text: `Data Engineer

The role
You will own the pipelines that feed our data warehouse, and make sure analysts can trust what they see.

You will:
Design and run ETL jobs with Airflow and dbt
Own data modelling in BigQuery (we are moving from Snowflake)
Build streaming ingestion on Kafka and Spark
Add data quality checks and alerting

You have:
At least 3 years as a data engineer or similar
Excellent SQL and solid Python
Worked in GCP, with infrastructure in Terraform and Docker
A curious mind

Bonus points for Looker.

We offer a great salary, stock options and unlimited leave.`,
  },
  {
    id: "it-devops",
    discipline: "it",
    skills: [
      "Kubernetes", "AWS", "Terraform", "Ansible", "Jenkins", "GitLab CI", "Linux", "Bash", "Go",
      "Prometheus", "Grafana", "incident management", "on-call", "Helm", "infrastructure as code",
      "monitoring", "networking", "DevOps", "PostgreSQL",
    ],
    filler: ["go the extra mile", "rest", "equal opportunity", "competitive"],
    text: `DevOps / Site Reliability Engineer (m/f/d)

We need someone who will go the extra mile to keep our platform up while the rest of us sleep.

Your tasks
* Run our Kubernetes clusters on AWS, including Helm charts
* Write infrastructure as code with Terraform and Ansible
* Maintain pipelines in Jenkins and GitLab CI
* Improve monitoring with Prometheus and Grafana
* Join the on-call rota and lead incident management

Your profile
* 4-6 years in a DevOps role
* Deep Linux and networking knowledge
* Scripting in Bash, plus Go or Python
* Experience operating PostgreSQL is desirable

We are an equal opportunity employer and pay competitive salaries.`,
  },
  {
    id: "it-qa-java",
    discipline: "it",
    skills: [
      "Java", "Spring Boot", "microservices", "Oracle", "Selenium", "test cases", "UAT", "JIRA",
      "Agile", "Scrum", "SDLC", "ISTQB", "Postman", "regression testing", "unit testing", "SQL",
      "OWASP", "Bahasa Malaysia",
    ],
    filler: ["fresh graduates", "walking distance", "annual leave", "5-day work week"],
    text: `Job Title: Software Engineer (Quality)
Company: Kumpulan Digital Sdn Bhd

Job Description
1. Develop and maintain Java services using Spring Boot and microservices architecture.
2. Prepare test cases, carry out regression testing and support UAT with business users.
3. Automate web testing in Selenium and API testing in Postman.
4. Work in an Agile team using Scrum and JIRA.
5. Fix vulnerabilities in line with OWASP.

Job Requirements
1. Bachelor's Degree in Computer Science / Software Engineering.
2. Good understanding of the SDLC and unit testing.
3. Hands-on with SQL and Oracle databases.
4. ISTQB certification preferred.
5. Able to communicate in Bahasa Malaysia and English.
6. Fresh graduates are encouraged to apply.

Perks: walking distance to LRT, annual leave, 5-day work week.`,
  },
  {
    id: "hr-generalist",
    discipline: "hr",
    skills: [
      "recruitment", "onboarding", "payroll", "EPF", "SOCSO", "EIS", "PCB", "Employment Act 1955",
      "employee relations", "performance management", "HRIS", "training and development",
      "leave management", "HRD Corp", "Microsoft Excel", "Mandarin", "disciplinary", "domestic inquiry",
    ],
    filler: ["dynamic", "panel clinic", "birthday leave", "walk-in"],
    text: `HR Executive (Generalist)

A dynamic manufacturer in Shah Alam is growing. Join us!

Key Responsibilities
- Handle end-to-end recruitment and onboarding for office and production staff
- Process monthly payroll for 350 employees including EPF, SOCSO, EIS and PCB submissions
- Manage leave management and attendance records in the HRIS
- Support employee relations matters, including disciplinary cases and domestic inquiry
- Coordinate training and development and HRD Corp claims
- Assist in the yearly performance management cycle

Requirements
- Degree in Human Resource Management, Psychology or a related field
- At least 3 years of relevant experience
- Sound knowledge of the Employment Act 1955
- Proficient in Microsoft Excel
- Able to speak Mandarin to deal with Mandarin-speaking candidates

What we offer
- Medical coverage and panel clinic
- Birthday leave
- EPF 13%
Walk-in interviews are welcome.`,
  },
  {
    id: "hr-ta",
    discipline: "hr",
    skills: [
      "talent acquisition", "sourcing", "LinkedIn Recruiter", "employer branding", "Greenhouse",
      "applicant tracking system", "time to hire", "stakeholder management", "structured interviews",
      "Boolean search", "offer negotiation", "diversity", "headcount planning", "campus recruitment",
    ],
    filler: ["rocket ship", "ping pong", "self-starter", "humble"],
    text: `Talent Acquisition Partner

We're a rocket ship looking for a humble self-starter to join our people team.

What you will do
Own full-cycle talent acquisition for engineering and product
Lead sourcing through LinkedIn Recruiter and Boolean search
Coach hiring managers on structured interviews
Run offer negotiation and close candidates
Improve time to hire and report on it every month
Help shape our employer branding and campus recruitment

What you bring
4+ years in talent acquisition, agency or in-house
Working knowledge of an applicant tracking system such as Greenhouse
Strong stakeholder management
A commitment to diversity in hiring

Preferred qualifications
Experience with headcount planning

Perks
Ping pong, free lunch`,
  },
  {
    id: "hr-cnb",
    discipline: "hr",
    skills: [
      "compensation and benefits", "C&B", "job evaluation", "salary benchmarking", "Mercer",
      "incentive schemes", "payroll", "SAP SuccessFactors", "Workday", "pay equity", "VLOOKUP",
      "HR analytics", "expatriate", "Excel", "budgeting",
    ],
    filler: ["analytical mind", "tight deadlines", "travel", "confidential manner"],
    text: `Assistant Manager, Compensation and Benefits (C&B)

Job purpose
To design and run fair, competitive reward programmes for the ASEAN region.

Duties
• Lead job evaluation and salary benchmarking using Mercer survey data
• Review incentive schemes and annual salary budgeting
• Analyse pay equity and present HR analytics to leadership
• Oversee payroll vendor and expatriate packages
• Handle data in a confidential manner

Qualifications & Experience
• Bachelor's degree in Human Resources, Business or Finance
• 5 to 8 years of experience in C&B
• Hands-on experience in SAP SuccessFactors or Workday
• Advanced Excel (pivot tables, VLOOKUP)
• Analytical mind and able to work with tight deadlines
• Some travel is required`,
  },
  {
    id: "hr-hrbp",
    discipline: "hr",
    skills: [
      "HR business partner", "change management", "organisational design", "succession planning",
      "workforce planning", "employee engagement", "coaching", "industrial relations", "restructuring",
      "talent management", "SHRM-SCP", "CIPD", "collective agreement", "union", "performance improvement plans",
    ],
    filler: ["seasoned", "world-class", "integrity", "head office"],
    text: `Senior HR Business Partner

Our client, a world-class logistics group, seeks a seasoned HR business partner based at its head office.

The successful candidate will
- Advise leaders on organisational design, restructuring and change management
- Drive workforce planning, succession planning and talent management
- Raise employee engagement through practical action plans
- Provide coaching to line managers, including on performance improvement plans
- Lead industrial relations, including union negotiation and the collective agreement

Who we are looking for
- Minimum 10 years of progressive HR experience, 5 of them as an HRBP
- CIPD or SHRM-SCP certification is highly desirable
- High integrity`,
  },
  {
    id: "hr-intern-admin",
    discipline: "hr",
    skills: [
      "job postings", "screening", "interview scheduling", "onboarding", "personnel files",
      "Google Sheets", "JobStreet", "employee records", "Canva", "PDPA", "orientation", "HR",
    ],
    filler: ["allowance", "cheerful", "MRT", "final semester"],
    text: `HR Intern / Internship for HR Students

We are looking for a cheerful student in the final semester.

Job Scope:
1) Post job postings on JobStreet and LinkedIn
2) CV screening and interview scheduling
3) Prepare onboarding kits and help run orientation for new joiners
4) File and update employee records and personnel files, following PDPA
5) Design internal posters using Canva

Requirements:
1) Currently pursuing a Diploma/Degree in HR or Business Administration
2) Comfortable using Google Sheets
3) Can commit for at least 4 months

Allowance: RM800 - RM1,000. Near MRT.`,
  },
  {
    id: "acc-ap",
    discipline: "accounting",
    skills: [
      "accounts payable", "invoices", "three-way matching", "vendor reconciliation", "SAP",
      "month-end closing", "payment runs", "GL", "SST", "withholding tax", "Excel", "e-Invoicing",
      "petty cash", "AP ageing",
    ],
    filler: ["meticulous", "Subang Jaya", "parking", "immediate"],
    text: `Accounts Payable Executive

Location: Subang Jaya. Immediate hiring!

Role
The accounts payable team handles 2,000 invoices a month for five entities.

Responsibilities
• Verify and post vendor invoices, performing three-way matching
• Prepare weekly payment runs and manage petty cash
• Perform vendor reconciliation and follow up on AP ageing
• Support month-end closing and GL posting
• Compute withholding tax and assist with SST filing
• Support the move to e-Invoicing (LHDN MyInvois)

Requirements
• Diploma in Accounting or LCCI
• 1-2 years' experience, SAP users preferred
• Good Excel skills
• Meticulous

Free parking`,
  },
  {
    id: "acc-audit",
    discipline: "accounting",
    skills: [
      "audit", "statutory audit", "MFRS", "MPERS", "internal controls", "working papers",
      "audit planning", "financial statements", "ACCA", "MICPA", "risk assessment", "ISA",
      "substantive testing", "consolidation", "Companies Act 2016",
    ],
    filler: ["exam leave", "peak period", "young team", "career growth"],
    text: `AUDIT SENIOR - Mid-tier Firm

We are a young team offering real career growth and generous exam leave.

Scope of work
- Lead statutory audit engagements from audit planning to completion
- Conduct risk assessment and substantive testing in line with ISA
- Prepare working papers and draft financial statements under MFRS and MPERS
- Review internal controls and write management letters
- Assist in group consolidation audits

What you need
- ACCA, MICPA or equivalent (completed or finalist)
- At least 3 years of audit experience in a professional firm
- Familiar with the Companies Act 2016
- Willing to work long hours during peak period`,
  },
  {
    id: "acc-fpna",
    discipline: "accounting",
    skills: [
      "FP&A", "budgeting", "forecasting", "variance analysis", "financial modelling", "Power BI",
      "board reporting", "CPA", "CIMA", "Oracle NetSuite", "cost analysis", "P&L", "cash flow",
      "business partnering", "KPIs", "SQL",
    ],
    filler: ["hands-on", "global brand", "remote", "bright"],
    text: `Finance Manager – FP&A (Remote)

Join a global brand as our next hands-on finance leader. We hire bright people.

In this role, you will:
Lead the annual budgeting and quarterly forecasting process
Deliver monthly variance analysis on P&L and cash flow
Build financial modelling to support investment decisions
Own board reporting and define KPIs with department heads
Carry out cost analysis and business partnering with operations

Minimum qualifications:
Qualified accountant (CPA, CIMA or ACCA)
7+ years of relevant experience
Experience with Oracle NetSuite

Preferred qualifications:
Power BI and SQL`,
  },
  {
    id: "acc-tax",
    discipline: "accounting",
    skills: [
      "tax compliance", "corporate tax", "Form C", "CP204", "transfer pricing", "tax audit", "LHDN",
      "deferred tax", "tax planning", "SST", "tax computations", "capital allowance", "CTIM",
      "RPGT", "stamp duty",
    ],
    filler: ["boutique", "good listener", "Bangsar", "attractive"],
    text: `Tax Senior Associate
A boutique tax firm in Bangsar

Duties and Responsibilities
* Manage a portfolio of corporate tax clients from start to finish
* Prepare tax computations, Form C and CP204 estimates
* Review deferred tax and capital allowance schedules
* Reply to LHDN queries and support clients through a tax audit
* Advise on SST, RPGT and stamp duty
* Assist with transfer pricing documentation and tax planning

Requirements
* Degree in Accounting or Taxation
* Minimum three years of experience in tax compliance
* CTIM membership would be an advantage
* Good listener

Attractive package and 5-day week.`,
  },
  {
    id: "acc-gl-full-set",
    discipline: "accounting",
    skills: [
      "full set of accounts", "accounts receivable", "bank reconciliation", "AutoCount", "SQL Account",
      "trial balance", "journal entries", "fixed assets", "stock take", "credit control",
      "management accounts", "audit", "GST", "Mandarin", "payroll", "cost accounting",
    ],
    filler: ["welcoming", "Klang", "own transport", "bonus"],
    text: `Account Executive cum Admin (Klang)

A trading company with a welcoming team is hiring.

Tasks
- Handle full set of accounts up to trial balance and management accounts
- Accounts receivable, credit control and customer statements
- Do bank reconciliation, journal entries and fixed assets register
- Join the half-yearly stock take
- Prepare staff payroll
- Liaise with auditors on the yearly audit, and with tax agents on GST history

Requirements
- LCCI / Diploma / Degree in Accountancy
- Knows AutoCount or SQL Account software
- Exposure to cost accounting is a plus
- Can speak Mandarin
- Own transport

Bonus based on performance.`,
  },
];
