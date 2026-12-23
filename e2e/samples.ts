/**
 * Resumes as the current editor stores them. The studio picks them up through
 * the real migration on its first visit, so these tests cover that as well.
 */
export type SampleSize = "short" | "two-page" | "long";

const POINTS = [
  "Prepared monthly accounts for four entities with RM60 million revenue, three days faster than before.",
  "Reconciled 45 vendor accounts a month and cleared RM210,000 in old differences.",
  "Led the move from spreadsheets to SAP, training twelve colleagues across finance and procurement so that month-end reporting no longer depended on one person.",
  "Answered audit queries within two days, with no adjustments raised for the year.",
  "Built a cash forecast that stayed within 4% of actual for six quarters.",
];

function job(index: number, points: number) {
  return {
    id: `job-${index}`,
    role: `Accountant ${index}`,
    company: `Teratai Holdings ${index}`,
    location: "Kuala Lumpur",
    startDate: `Jan ${2024 - index}`,
    endDate: `Dec ${2024 - index}`,
    isCurrent: false,
    bullets: Array.from({ length: points }, (_, i) => `J${index}P${i + 1} ${POINTS[i % POINTS.length]}`),
  };
}

const SIZES: Record<SampleSize, [jobs: number, points: number]> = {
  short: [2, 3],
  "two-page": [5, 6],
  long: [10, 6],
};

export function v1State(size: SampleSize, settings: Record<string, unknown> = {}, contact: Record<string, unknown> = {}) {
  const [jobs, points] = SIZES[size];
  const document = {
    contact: {
      name: "Nur Contoh",
      headline: "Senior Accountant",
      email: "nur@example.com",
      phone: "+60 12-345 6789",
      location: "Kuala Lumpur",
      linkedin: "https://linkedin.com/in/nur-contoh",
      ...contact,
    },
    summary:
      "Accountant with eight years in manufacturing and property groups. Closes on time, explains the numbers and leaves clean files behind.",
    experience: Array.from({ length: jobs }, (_, i) => job(i + 1, points)),
    education: [
      {
        id: "edu-1",
        school: "Universiti Contoh",
        degree: "Bachelor of Accounting (Hons)",
        field: "Accounting",
        cgpa: "3.72",
        startDate: "2011",
        endDate: "2015",
        isCurrent: false,
        bullets: [],
      },
    ],
    projects: [
      { id: "prj-1", name: "Close Tracker", description: "A shared month-end checklist.", bullets: ["Used by nine people."] },
    ],
    skills: [
      { id: "sk-1", category: "Systems", items: ["SAP", "Excel", "Power BI"] },
      { id: "sk-2", category: "Reporting", items: ["MFRS", "Consolidation"] },
    ],
    certifications: [{ id: "cert-1", name: "ACCA", issuer: "ACCA Global", date: "2018" }],
    languages: ["Malay", "English"],
    interests: ["Badminton"],
    references: [],
    extracurriculars: [],
    additional: { heading: "Additional Information", entries: [] },
    sectionOrder: [
      "summary", "experience", "education", "projects", "skills", "certifications",
      "extracurriculars", "additional", "references", "languages", "interests",
    ],
    sectionVisibility: {},
  };
  return {
    state: { document, settings: { templateId: "classic", pageSize: "A4", margins: 36, ...settings } },
    version: 1,
  };
}

/** Two pixels, as the previous editor stored a photo. */
export const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==";
