const LOCAL_URL = "http://localhost:3000";

/**
 * Central site configuration for SEO / AEO metadata.
 *
 * Set NEXT_PUBLIC_SITE_URL in production so canonical URLs, sitemap entries,
 * and structured data point at the deployed origin instead of localhost. Without
 * it, a build on Vercel uses the project's own production domain, which Vercel
 * provides: a live site that calls itself localhost is left out of search.
 */
export const SITE_URL = siteUrl(
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL,
);

/**
 * Every page needs this address, so a blank or half-typed setting must not stop
 * the site: a domain on its own gets its `https://`, and anything unusable is
 * treated as not set.
 */
export function siteUrl(setting: string | undefined): string {
  const typed = setting?.trim();
  if (!typed) return LOCAL_URL;
  const local = /^(localhost|127\.0\.0\.1)(?=[:/]|$)/.test(typed);
  const full = /^https?:\/\//i.test(typed) ? typed : `${local ? "http" : "https"}://${typed}`;
  return URL.canParse(full) ? full.replace(/\/+$/, "") : LOCAL_URL;
}

export const SITE = {
  name: "ResumeLah",
  url: SITE_URL,
  title: "ResumeLah: free resume builder for Malaysian job seekers",
  description:
    "Build a resume in the order your field expects, from IT and HR to accounting. Tailor a copy to each job post and save it as PDF or Word. Free, no account.",
  locale: "en_MY",
  language: "en",
  github: "https://github.com/mhdhaikalll/LocalCV",
  author: "ResumeLah",
  keywords: [
    "free resume builder",
    "resume builder Malaysia",
    "tailor resume to job description",
    "IT resume format",
    "HR resume format",
    "accounting resume format",
    "marketing resume format",
    "engineering resume format",
    "resume job description match",
    "ATS-friendly resume",
    "resume builder no account",
    "cover letter from resume",
    "resume PDF",
    "resume Word",
  ],
} as const;

/**
 * What a shared link shows. A page's `openGraph` replaces the layout's whole
 * object, picture included, so every page takes the full set from here.
 */
export function shareCard(path: string, title: string = SITE.title, description: string = SITE.description) {
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: SITE.title }];
  return {
    openGraph: {
      type: "website" as const,
      siteName: SITE.name,
      locale: SITE.locale,
      url: `${SITE_URL}${path}`,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image" as const, title, description, images },
  };
}

/** Core product facts reused by structured data and AI-answer content. */
export const PRODUCT_FACTS = {
  price: "0",
  priceCurrency: "MYR",
  operatingSystem: "Web browser",
  applicationCategory: "BusinessApplication",
  features: [
    "Suggested section order for IT, HR, accounting, marketing and engineering resumes",
    "A tailored copy for each job, based on one main resume",
    "Comparison of a resume with a job post",
    "Rule-based writing suggestions",
    "12 adjustable resume templates",
    "PDF with selectable text",
    "Word (.docx) export",
    "Section headings in English or Malay",
    "Cover letter drafted from the resume",
    "PDF and Word import, read in the browser",
    "Saved in the browser, with no account",
  ],
} as const;

export const FAQS: { question: string; answer: string }[] = [
  {
    question: "Is ResumeLah free to use?",
    answer:
      "Yes. There is no account, subscription, paywall or watermark, and no limit on how many resumes you make.",
  },
  {
    question: "Is ResumeLah made for Malaysia?",
    answer:
      "Yes, Malaysia comes first, though you can use it for a job anywhere. It recognises what Malaysian job posts ask for, such as EPF, SOCSO, SST and e-Invoicing, MIA membership or registration with the Board of Engineers Malaysia. Section headings can be in English or Malay.",
  },
  {
    question: "Does ResumeLah upload my resume?",
    answer:
      "No. Your resume is saved in your browser, on your device. Importing, checking and saving a PDF happen there too. The one exception is the optional AI help, where a site offers it: it sends the text it needs, without your contact details, and only after you agree. Keeping everything here also means nobody else has a copy, so download a backup before you clear your browser or change computers.",
  },
  {
    question: "What order should my resume sections be in?",
    answer:
      "It depends on your field and how far along you are. For someone a few years in, ResumeLah suggests a short summary first. IT then puts technical skills before experience and projects. HR puts core competencies before experience. Accounting puts professional qualifications such as ACCA or MIA before experience. Marketing puts experience before campaigns, and engineering puts registration before experience and projects. These are suggestions based on published career advice, not rules, and you can change them.",
  },
  {
    question: "What order should a fresh graduate's resume be in?",
    answer:
      "Put education right after a short summary. ResumeLah suggests this for fresh graduates in every field. What follows depends on the field: technical skills and projects for IT, final year projects for engineering, progress towards a professional qualification for accounting, marketing skills for marketing, and internships for HR. Choose \"Starting out\" and your sections are arranged this way.",
  },
  {
    question: "Can I make a resume in Malay?",
    answer:
      "Yes. ResumeLah can print the section headings and labels in Bahasa Malaysia, and you write the rest in Malay yourself. It does not translate what you wrote.",
  },
  {
    question: "How do I tailor my resume to a job?",
    answer:
      "Make a tailored copy and paste the job post into it. ResumeLah lists what the post asks for and marks what your resume shows, hides or leaves out. You can reword a point, hide a section or change the order in that copy, and your main resume stays as it was.",
  },
  {
    question: "What does the resume check measure?",
    answer:
      "It looks at your contact details, how your points are written, the length, the dates, what your field looks for and, if you added one, the job post. The rules are fixed, so the same resume always gets the same score. It does not copy any employer's applicant tracking system (ATS), and a high score is not a promise of an interview.",
  },
  {
    question: "Can I save my resume as a Word file?",
    answer:
      "Yes, the resume and the cover letter both save as PDF or Word (.docx). The PDF looks exactly like the preview. The Word file has the same content, order and styling and can be edited, but Word sets its own page breaks, so look through it before you send it.",
  },
  {
    question: "Can applicant tracking systems read these resumes?",
    answer:
      "The PDF contains real, selectable text in reading order, which is what that software needs. One-column templates are the safest choice. Some older systems read two columns out of order, so ResumeLah marks the two-column templates.",
  },
  {
    question: "Does ResumeLah use AI?",
    answer:
      "Only if you ask it to. The suggestions, the job comparison, the check and the cover letter draft come from written rules that run in your browser. Where the site offers AI help, you can also have a point, a summary or a letter reworded. You see what will be sent first, your name and contact details are left out, claims you never made are marked, and nothing changes until you accept it.",
  },
  {
    question: "Can I import a resume I already have?",
    answer:
      "Yes, from a PDF, a Word file (.docx) or a ResumeLah backup. You see how the file was read, and can correct it, before anything is saved. Scanned pages have no text to read and cannot be imported.",
  },
  {
    question: "Does ResumeLah work offline?",
    answer:
      "Once the editor is open, writing, checking and saving a PDF work without a connection. You need one to open the page in the first place, and the first time you save a Word file.",
  },
];
