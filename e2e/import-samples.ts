/**
 * Made-up people, and the ways other tools lay a resume out. The importer is
 * scored against the person, so a new layout needs no expectations of its own.
 */
export interface SampleEntry {
  title: string;
  organisation?: string;
  location?: string;
  start?: string;
  end?: string;
  /** Printed under the heading as "CGPA: 3.72 / 4.00". */
  facts?: [label: string, value: string][];
  points?: string[];
}

export interface SamplePerson {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin?: string;
  headings: { summary: string; experience: string; education: string; projects: string; skills: string; certifications: string; languages: string };
  summary: string;
  experience: SampleEntry[];
  education: SampleEntry[];
  projects?: SampleEntry[];
  skills: [group: string, items: string[]][];
  certifications?: { name: string; issuer: string; date: string }[];
  languages: string[];
}

const ENGLISH = {
  summary: "Professional Summary",
  experience: "Work Experience",
  education: "Education",
  projects: "Projects",
  skills: "Technical Skills",
  certifications: "Certifications",
  languages: "Languages",
};

export const PEOPLE = {
  accountant: {
    name: "Farah Contoh",
    headline: "Senior Accountant",
    email: "farah@example.com",
    phone: "+60 12-345 6789",
    location: "Shah Alam, Selangor",
    linkedin: "linkedin.com/in/farah-contoh",
    headings: ENGLISH,
    summary:
      "Chartered accountant with nine years in audit and manufacturing. Closes on time, explains the numbers to people outside finance and leaves files that the next person can follow.",
    experience: [
      {
        title: "Senior Accountant",
        organisation: "Melati Manufacturing Sdn Bhd",
        location: "Shah Alam, Selangor",
        start: "Mar 2021",
        end: "Present",
        points: [
          "Shortened the month-end close from nine working days to five across four entities.",
          "Led the move from spreadsheets to SAP, training twelve colleagues across finance and procurement so that reporting no longer depended on one person.",
          "Cleared RM210,000 of old supplier differences",
        ],
      },
      {
        title: "Audit Associate",
        organisation: "Bakti & Partners PLT",
        location: "Kuala Lumpur",
        start: "Jan 2018",
        end: "Feb 2021",
        points: [
          "Audited 16 companies in trading and property, with revenue of up to RM250 million in 2019.",
          "Found RM1.2 million in stock errors at a manufacturing client before its accounts were signed",
        ],
      },
      {
        title: "Accounts Intern",
        organisation: "Kedai Buku Seri",
        location: "Ipoh, Perak",
        start: "Jun 2017",
        end: "Sep 2017",
        points: ["Matched daily sales with bank deposits for three outlets."],
      },
    ],
    education: [
      {
        title: "Bachelor of Accounting (Hons)",
        organisation: "Universiti Contoh Malaysia",
        start: "2013",
        end: "2017",
        facts: [["CGPA", "3.72 / 4.00"]],
      },
      { title: "STPM", organisation: "SMK Seri Contoh", start: "2011", end: "2012" },
    ],
    skills: [
      ["Accounting", ["Month-end close", "Consolidation", "Bank reconciliation", "Cash flow forecasting"]],
      ["Standards", ["MFRS", "SST", "Corporate tax"]],
      ["Systems", ["SAP", "SQL Accounting", "Microsoft Excel (pivot tables, Power Query)"]],
    ],
    certifications: [
      { name: "Chartered Accountant", issuer: "Malaysian Institute of Accountants", date: "2021" },
      { name: "ACCA", issuer: "Association of Chartered Certified Accountants", date: "2020" },
    ],
    languages: ["Malay (native)", "English (professional)", "Mandarin (basic)"],
  },
  graduate: {
    name: "Daniel Lim Contoh",
    headline: "Software Engineer",
    email: "daniel.lim@example.com",
    phone: "012-999 0000",
    location: "Penang, Malaysia",
    linkedin: "linkedin.com/in/daniel-contoh",
    headings: { ...ENGLISH, summary: "Profile", experience: "Experience", projects: "Personal Projects" },
    summary: "Computer science graduate who likes small, well-tested services and clear documentation.",
    experience: [
      {
        title: "Software Engineer",
        organisation: "Grab",
        location: "Petaling Jaya, Selangor",
        start: "Jul 2023",
        end: "Present",
        points: [
          "Built a report exporter with Node.js and Redis, cutting the wait from 40 seconds to 6",
          "Migrated 14 services from virtual machines to Kubernetes with no customer downtime, and wrote the runbook that two other teams now follow",
        ],
      },
      {
        title: "Web Developer Intern",
        organisation: "Intel",
        location: "Bayan Lepas, Penang",
        start: "Feb 2022",
        end: "Aug 2022",
        points: ["Fixed 35 accessibility problems on the internal training site", "Wrote end-to-end tests in Playwright"],
      },
    ],
    education: [
      {
        title: "BSc Computer Science",
        organisation: "Universiti Sains Contoh",
        start: "Sep 2019",
        end: "Jun 2023",
        facts: [["CGPA", "3.65 / 4.00"]],
      },
    ],
    projects: [
      { title: "Bus Tracker", points: ["Shows live bus positions for 40 routes, used by 1,200 students a week"] },
      { title: "Recipe Box", points: ["Offline-first recipe app in Flutter with sync between devices", "Open source, with 230 stars on GitHub"] },
    ],
    skills: [
      ["Languages", ["TypeScript", "Go", "Python", "SQL"]],
      ["Tools", ["Docker", "Kubernetes", "PostgreSQL", "GitHub Actions"]],
    ],
    languages: ["English", "Malay", "Hokkien"],
  },
  malay: {
    name: "Siti Contoh binti Ahmad",
    headline: "Eksekutif Sumber Manusia",
    email: "siti@example.com",
    phone: "+6013 222 3333",
    location: "Johor Bahru, Johor",
    headings: {
      summary: "Ringkasan",
      experience: "Pengalaman Kerja",
      education: "Pendidikan",
      projects: "Projek",
      skills: "Kemahiran",
      certifications: "Sijil Profesional",
      languages: "Bahasa",
    },
    summary: "Eksekutif sumber manusia dengan lima tahun pengalaman dalam pengambilan pekerja dan gaji.",
    experience: [
      {
        title: "Eksekutif Sumber Manusia",
        organisation: "Kilang Contoh Selatan Sdn Bhd",
        location: "Johor Bahru, Johor",
        start: "Mac 2021",
        end: "Kini",
        points: ["Menguruskan gaji untuk 350 pekerja tanpa kelewatan", "Mengurangkan masa pengambilan daripada 45 hari kepada 28 hari"],
      },
      {
        title: "Pembantu Tadbir",
        organisation: "Majlis Daerah Contoh",
        location: "Kluang, Johor",
        start: "Jan 2019",
        end: "Feb 2021",
        points: ["Menyusun fail 900 kakitangan"],
      },
    ],
    education: [{ title: "Diploma Pengurusan Sumber Manusia", organisation: "Politeknik Contoh", start: "2016", end: "2018" }],
    skills: [["Sistem", ["Workday", "SQL Payroll", "Microsoft Excel"]]],
    languages: ["Bahasa Melayu", "Bahasa Inggeris"],
  },
} satisfies Record<string, SamplePerson>;

type Layout = (person: SamplePerson) => string;

const page = (css: string, body: string) => `<!doctype html><meta charset="utf-8"><style>
@page { size: A4; margin: 18mm; } * { box-sizing: border-box; } body { margin: 0; font: 10.5pt/1.35 Arial; color: #222; }
h1,h2,h3,p,ul { margin: 0; padding: 0; } ul { padding-left: 14pt; } .row { display: flex; justify-content: space-between; gap: 12pt; }
h2 { margin: 12pt 0 4pt; } .entry { margin-bottom: 8pt; } ${css}</style><body>${body}`;

const range = (e: SampleEntry, dash = " – ") => (e.start ? `${e.start}${e.end ? dash + e.end : ""}` : "");
const bullets = (e: SampleEntry) => (e.points?.length ? `<ul>${e.points.map((p) => `<li>${p}</li>`).join("")}</ul>` : "");
const facts = (e: SampleEntry) => (e.facts ?? []).map(([label, value]) => `<p>${label}: ${value}</p>`).join("");
const skillLines = (p: SamplePerson) =>
  p.skills.map(([group, items]) => `<p><b>${group}:</b> ${items.join(", ")}</p>`).join("");

/** Everything but the look of an entry, which is where tools differ most. */
function sections(p: SamplePerson, entry: (e: SampleEntry) => string, skills = skillLines(p), order = ["summary", "experience", "projects", "education", "skills", "certifications", "languages"]) {
  const blocks: Record<string, string | undefined> = {
    summary: `<p>${p.summary}</p>`,
    experience: p.experience.map(entry).join(""),
    education: p.education.map(entry).join(""),
    projects: p.projects?.map(entry).join(""),
    skills,
    certifications: p.certifications?.map((c) => `<p>${c.name}, ${c.issuer}, ${c.date}</p>`).join(""),
    languages: `<p>${p.languages.join(", ")}</p>`,
  };
  return order
    .filter((key) => blocks[key])
    .map((key) => `<h2>${p.headings[key as keyof SamplePerson["headings"]]}</h2>${blocks[key]}`)
    .join("");
}

const contactLine = (p: SamplePerson, separator = " | ") =>
  [p.location, p.phone, p.email, p.linkedin].filter(Boolean).join(separator);

export const LAYOUTS: Record<string, Layout> = {
  /** Role in bold, dates at the right edge, company and place below. */
  "role first": (p) =>
    page(
      "body{font-family:'Times New Roman'} h2{border-bottom:1px solid;font-size:12pt;text-transform:uppercase}",
      `<h1>${p.name}</h1><p>${p.headline}</p><p>${contactLine(p)}</p>` +
        sections(p, (e) => `<div class="entry"><div class="row"><b>${e.title}</b><span>${range(e)}</span></div>${e.organisation ? `<p>${[e.organisation, e.location].filter(Boolean).join(", ")}</p>` : ""}${facts(e)}${bullets(e)}</div>`),
    ),

  /** The common LaTeX layout: company and dates, then role and place in italics. */
  "company first": (p) =>
    page(
      "body{font-family:Georgia;font-size:10pt} h1,.c{text-align:center} h2{font-variant:small-caps;font-weight:400;border-bottom:1px solid;font-size:13pt}",
      `<h1>${p.name}</h1><p class="c">${contactLine(p, " • ")}</p><p class="c">${p.headline}</p>` +
        sections(p, (e) => `<div class="entry"><div class="row"><b>${e.organisation ?? e.title}</b><span>${range(e)}</span></div>${e.organisation ? `<div class="row"><i>${e.title}</i><i>${e.location ?? ""}</i></div>` : ""}${facts(e)}${bullets(e)}</div>`, undefined, ["education", "experience", "projects", "skills", "certifications", "languages", "summary"]),
    ),

  /** Everything about a job on one line. */
  "one line": (p) =>
    page(
      "h2{font-size:13pt;color:#245}",
      `<h1>${p.name}</h1><p>${p.headline}</p><p>Email: ${p.email}</p><p>Phone: ${p.phone}</p><p>Address: ${p.location}</p>${p.linkedin ? `<p>https://www.${p.linkedin}</p>` : ""}` +
        sections(p, (e) => `<div class="entry"><p><b>${[e.title, e.organisation, e.location].filter(Boolean).join(" | ")}${e.start ? ` (${range(e, " - ")})` : ""}</b></p>${facts(e)}${bullets(e)}</div>`),
    ),

  /** Dates on a line of their own, numeric months, dashes for bullets. */
  "dates below": (p) =>
    page(
      "body{font-family:Calibri,Arial;font-size:11pt} h2{letter-spacing:3pt;text-transform:uppercase;font-size:11pt} .d{color:#777} ul{list-style:none;padding:0}",
      `<h1 style="letter-spacing:4pt">${p.name}</h1><p>${p.headline}</p><p>${contactLine(p, " · ")}</p>` +
        sections(p, (e) => `<div class="entry"><p><b>${e.title}</b></p>${e.organisation ? `<p>${[e.organisation, e.location].filter(Boolean).join(" · ")}</p>` : ""}<p class="d">${range(e, " to ")}</p>${facts(e)}${bullets(e).replace(/<li>/g, "<li>- ")}</div>`),
    ),

  /** Contact, skills and languages in a coloured column at the left. */
  "left sidebar": (p) =>
    page(
      "@page{margin:0} body{display:grid;grid-template-columns:62mm 1fr;min-height:297mm;font-size:9.5pt} aside{background:#234;color:#fff;padding:12mm 7mm} main{padding:12mm 9mm} h2{font-size:12pt}",
      `<aside><h2>Contact</h2><p>${p.phone}</p><p>${p.email}</p><p>${p.location}</p>${p.linkedin ? `<p>${p.linkedin}</p>` : ""}<h2>${p.headings.skills}</h2>${p.skills.map(([g, items]) => `<p><b>${g}</b></p><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`).join("")}<h2>${p.headings.languages}</h2><ul>${p.languages.map((l) => `<li>${l}</li>`).join("")}</ul></aside><main><h1>${p.name}</h1><p>${p.headline}</p>` +
        sections(p, (e) => `<div class="entry"><p><b>${e.title}</b></p><div class="row"><span>${e.organisation ?? ""}</span><span>${range(e)}</span></div>${e.location ? `<p><i>${e.location}</i></p>` : ""}${facts(e)}${bullets(e)}</div>`, undefined, ["summary", "experience", "projects", "education", "certifications"]) +
        "</main>",
    ),

  /** A narrow column at the right, under a full-width header. */
  "right sidebar": (p) =>
    page(
      "h2{font-size:11pt;text-transform:uppercase;color:#a33} .g{display:grid;grid-template-columns:1fr 50mm;gap:9mm} header{border-bottom:2px solid #a33}",
      `<header><h1>${p.name}</h1><p>${p.headline}</p><p>${contactLine(p)}</p></header><div class="g"><main>` +
        sections(p, (e) => `<div class="entry"><p><b>${e.title}</b>${e.organisation ? `, ${e.organisation}` : ""}</p><p><small>${[range(e), e.location].filter(Boolean).join(" | ")}</small></p>${facts(e)}${bullets(e)}</div>`, undefined, ["summary", "experience", "projects"]) +
        "</main><aside>" +
        sections(p, (e) => `<div class="entry"><p><b>${e.title}</b></p><p>${e.organisation ?? ""}</p><p>${range(e)}</p>${facts(e)}</div>`, p.skills.map(([g, items]) => `<p><b>${g}</b></p><p>${items.join(", ")}</p>`).join(""), ["education", "skills", "certifications", "languages"]) +
        "</aside></div>",
    ),

  /** Headings and dates in a left margin, the text beside them. */
  "dates in the margin": (p) =>
    page(
      "body{font-family:Verdana;font-size:9pt} .t{display:grid;grid-template-columns:36mm 1fr;margin-bottom:7pt} h2{font-size:11pt} .d{color:#666}",
      `<h1>${p.name}</h1><p>${p.headline}</p><p>${contactLine(p)}</p>` +
        sections(p, (e) => `<div class="t"><span class="d">${range(e)}</span><div><p><b>${e.title}</b></p>${e.organisation ? `<p>${[e.organisation, e.location].filter(Boolean).join(", ")}</p>` : ""}${facts(e)}${bullets(e)}</div></div>`),
    ),

  /** Bullets that are drawn, not typed, and company names in capitals. */
  "drawn bullets": (p) =>
    page(
      "ul{list-style:none;padding-left:12pt} li::before{content:'';float:left;margin:4pt 0 0 -9pt;width:4pt;height:4pt;background:#c60} h2{background:#eee;padding:3pt 6pt;font-size:12pt} .o{text-transform:uppercase}",
      `<h1>${p.name}</h1><p>${p.headline}</p><p>${contactLine(p)}</p>` +
        sections(p, (e) => `<div class="entry"><div class="row"><b class="o">${e.organisation ?? e.title}</b><b>${range(e)}</b></div>${e.organisation ? `<p>${e.title}${e.location ? `, ${e.location}` : ""}</p>` : ""}${facts(e)}${bullets(e)}</div>`),
    ),
};

/** The same person twice as long, with the name and page number on each page. */
export function running(person: SamplePerson): SamplePerson {
  const experience = person.experience.flatMap((job, i) =>
    [0, 1, 2].map((n) => ({
      ...job,
      organisation: `${job.organisation} ${["North", "East", "West"][n]}`,
      start: `Jan ${2024 - i * 3 - n}`,
      end: `Dec ${2024 - i * 3 - n}`,
      points: [...(job.points ?? []), ...(job.points ?? []).map((point) => `Also ${point}`)],
    })),
  );
  return { ...person, experience };
}
