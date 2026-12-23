# ResumeLah

A **free resume builder for Malaysian job seekers** that runs in the browser. It suggests an order for your field, helps you tailor a copy to each job post, and saves it as PDF or Word. There is no account and no paywall, and nothing you type leaves the browser unless you use the optional AI help.

**Try it: [resume.mhdhaikalll.com](https://resume.mhdhaikalll.com)**

![The landing page: choose a field and career stage, and the sections of an example resume restack in the suggested order](.github/images/landing.webp)

> **This is a side project.** The section orders and writing rules come from published career advice and my own judgement. Recruiters have not reviewed them, and nothing has been tested against a real HR or applicant tracking system. The score is a guide, not a prediction.

## Contents

- [Features](#features): [order](#an-order-for-your-field) · [writing](#write-with-suggestions) · [tailoring](#tailor-to-a-job-post) · [design](#make-it-look-like-yours) · [check](#check-it) · [cover letter](#cover-letter) · [Malay headings](#headings-in-english-or-malay) · [import](#import-what-you-have) · [export](#save-as-pdf-or-word) · [earlier versions](#undo-and-earlier-versions) · [tour](#guided-tour) · [phones](#phones-and-dark-mode)
- [AI help](#ai-help-optional)
- [Getting started](#getting-started) · [Commands](#commands) · [Environment variables](#environment-variables)
- [Where the data lives](#where-the-data-lives) · [Security and privacy](#security-and-privacy) · [Project structure](#project-structure)

## Features

The people and companies in the screenshots are invented.

### An order for your field

IT, HR, accounting, marketing, engineering and general each have a suggested section order, headings and fields. They change with career stage: starting out, a few years in, or senior. IT, HR and accounting also have specialities, such as data, payroll or audit. You can change all of it.

| IT: skills near the top | Accounting: qualifications near the top |
|---|---|
| ![IT order: summary, technical skills, experience, projects, certifications, education, languages](.github/images/order-it.webp) | ![Accounting order: summary, professional qualifications, experience, accounting skills and systems, education, languages](.github/images/order-accounting.webp) |

Start blank, from an example, or from a file you already have.

![The first screen of the editor: field, speciality, career stage and how to begin, beside the order they give](.github/images/start.webp)

### Write, with suggestions

Sections, form and page sit side by side. Drag sections and points to reorder them, or use the keyboard. Click a line on the page to edit it. Each suggestion appears under the line it is about. They come from fixed rules, not AI, and you can dismiss them.

![The Write view, with a suggestion under a point that begins with "Responsible for"](.github/images/write.webp)

### Tailor to a job post

Keep one main resume and make a copy for each job. Paste the post to see what it asks for that your resume shows, hides or leaves out. In the copy you can reword, hide, reorder and restyle without changing the main resume. It knows terms from Malaysian posts, such as EPF, SOCSO, SST, e-Invoicing and MIA.

![The Tailor view, listing what a job post needs and whether the resume shows it](.github/images/tailor.webp)

### Make it look like yours

There are 12 templates. Fonts, colours, spacing and headings can be set for the whole resume, one section, one entry or one point. Two-column templates are marked, because some older application systems read them out of order.

![The Design view, with the templates beside the resume](.github/images/design.webp)

### Check it

The score covers contact details, writing, length, dates, what the field looks for and, in a tailored copy, the job post. Every result has a reason, and a button takes you to what needs fixing. The same resume always gets the same score.

![The Check view, with a score and the reasons behind it](.github/images/check.webp)

### Cover letter

The letter is drafted from your resume's own points and printed on matching paper. Quoted points link back to the resume, so you can see where each claim came from. Each tailored copy has its own letter.

![The Letter view, with each paragraph linked to the resume points it uses](.github/images/letter.webp)

### Headings in English or Malay

Switch the headings, labels and dates to Bahasa Malaysia. What you wrote yourself is not translated.

![A resume with Malay section headings such as Ringkasan, Pengalaman Kerja and Pendidikan](.github/images/malay.webp)

### Import what you have

Bring in a PDF, a Word file (.docx) or a backup. The file is read in the browser, and you see what was found before anything is saved, so jobs can be joined, split or swapped. Scanned pages have no text to read and cannot be imported.

![Checking what was found in an imported PDF](.github/images/import.webp)

### Save as PDF or Word

<img src=".github/images/export.webp" alt="The Export menu: PDF, Word, about these files, and a backup of everything" width="460">

- **PDF** has selectable text and matches the preview.
- **Word (.docx)** has real headings and lists. Word sets its own page breaks. Contact icons and the Timeline template's line are left out.
- Both work for the resume and the cover letter.

### Undo and earlier versions

<img src=".github/images/versions.webp" alt="The list of earlier versions, with one kept from before an import" width="480">

Everything saves by itself, and edits can be undone. A copy is also kept before every import and other big change, up to 20.

### Guided tour

New users are offered a five-step tour, and it stays in the menu at the top left.

![The guided tour, explaining the Write, Tailor, Design, Check and Letter views](.github/images/tour.webp)

### Phones and dark mode

On a phone, the views become tabs at the bottom, and you can save a PDF from the preview.

| Write | Check | Preview |
|---|---|---|
| ![Writing on a phone](.github/images/phone-write.webp) | ![The check on a phone](.github/images/phone-check.webp) | ![The preview on a phone, with a Save PDF button](.github/images/phone-preview.webp) |

In dark mode the paper stays white, as it will print.

![The editor in dark mode](.github/images/dark.webp)

## AI help (optional)

Everything above works without AI. It stays off until you set `AI_ENABLED=true` and a key for any OpenAI-compatible service. The editor then also offers to:

- reword a point in up to three ways,
- ask what is missing from a job, and work your answers into its points,
- draft or tighten the summary,
- suggest what to reword, move up or leave out for a job post,
- review the resume as a hiring manager in the field would,
- polish the cover letter.

![Two suggested wordings under a point. The second is marked because it mentions Xero, which the user never wrote](.github/images/ai.webp)

*The AI answer in this screenshot is a sample, written to show how a made-up claim is marked.*

How it is kept honest and private:

- **It suggests, and the user decides.** Each change is shown next to the original and can be undone.
- **Claims are checked in the browser.** Numbers, skills, names, qualifications and leadership that the user never wrote are marked, and take a second confirmation. This cannot prove that a reworded claim is true.
- **Contact details, photo and references are never sent.** Where they were typed into a sentence, a stand-in is sent instead. Other names in the text, such as clients, are sent as written.
- **Asked first.** Before the first request of a visit, the user sees exactly what will be sent and agrees or not.
- The server keeps and logs none of it. What the AI service does with it depends on its terms.

<img src=".github/images/ai-consent.webp" alt="The question asked before anything is sent: what is sent, what is not, and what to check" width="620">

Whoever runs the site pays for the requests. There is a limit of 20 a minute and 40 a day for each visitor, and 1,000 a day for the site; the daily ones can be changed. Set a spending limit with the provider too.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Mantine · Tailwind v4 · Zustand · Immer · zod · TipTap · driver.js · IndexedDB (idb) · pdfjs-dist · mammoth · jszip

## Getting started

You need Node.js 22.13 or newer in the 22 series, or 24. The browser tests also need Chrome installed.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The editor is at `/resume`.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (copies the pdf.js worker first) |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests |
| `npm run test:e2e` | Builds the app and tests it in the installed Chrome |
| `npm run eval:ai` | Sends 90 sample points to your AI service and scores the answers. Costs money; `AI_EVAL_LIMIT=5` sends fewer. |
| `npx tsc --noEmit` | Typecheck (run a build once first) |

## Environment variables

All optional. Copy `.env.example` to `.env.local` and never commit real keys.

| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address used for canonical URLs, sitemap, robots and structured data (no trailing slash). Set it in production. Without it, a build on Vercel uses the project's production domain. |
| `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` | Cloudflare Web Analytics token. Loaded in production only, and never on `/resume`. |
| `AI_ENABLED`, `OPENAI_API_KEY` | Switch on AI help. Both are needed. |
| `OPENAI_BASE_URL`, `OPENAI_MODEL` | Another OpenAI-compatible service or model. |
| `OPENAI_TOKEN_PARAMETER`, `OPENAI_TEMPERATURE` | For services and models that need other settings. |
| `AI_DAILY_LIMIT`, `AI_DAILY_TOTAL` | Requests a day for one visitor (40) and for the site (1000). |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Shares the counts between servers. Without it the limits are approximate. |

## Where the data lives

- Resumes are saved in IndexedDB, database `resumelah`, in the browser that made them. Clearing the browser deletes them, so keep a backup.
- The first version kept its data in `localStorage` under `rm.resume.v1`. It is read once and never changed or deleted, so an older build can still open it. If it changes later, the editor offers that copy.
- Up to 20 earlier versions are kept, and data that cannot be opened is never overwritten without a copy.

**Export → Backup of everything** downloads all of it as JSON (`version: 2`). Backups from the first version (`"format": "resume-maker", "version": 1`) can still be imported.

## Project structure

```
src/app/                    Pages, error and loading pages, metadata files
src/app/styles/             Colours and tokens, shared rules, landing page, editor
src/components/brand/       Logo, and the colour each kind of section keeps
src/components/studio/      The editor: write, tailor, design, check, letter
src/components/studio/ai/   AI help: asking first, answers, marked claims
src/components/studio/tour/ Guided tour
src/components/studio/start First screen, import, earlier versions, recovery
src/components/resume/      Draws resumes and letters as real pages
src/components/landing/     Landing page, using the same renderer
src/lib/model/              Profile and resumes, edits, migration, backups
src/lib/store/              Saving, undo, conflicts between tabs
src/lib/disciplines/        Order, fields and vocabulary of each field
src/lib/matching/           Reads job posts and finds evidence in a resume
src/lib/suggestions/        Writing rules, and the check for made-up claims
src/lib/check/              The score
src/lib/cover-letter/       Letter draft and its checks
src/lib/render/             Templates, style cascade, page breaks
src/lib/import/             PDF, Word and backup import
src/lib/export/             Printing, downloads and the Word file
src/lib/examples/           Example resumes, about invented people
src/lib/schema/             The first version's format, for old data
src/lib/seo/                Titles, questions and structured data for search
src/lib/ai/                 AI help: what is sent, prompts, provider, limits, evaluation
src/app/api/ai/suggest/     The only API route, for AI help
e2e/                        Browser tests
.github/images/             Screenshots in this file
```

## Security and privacy

- With AI help off, nothing a user types is sent to a server.
- With it on, `POST /api/ai/suggest` is the only route that takes user text, and only after the user agreed. It accepts requests from this site's own pages, with size, rate and daily limits. The key stays on the server.
- Text from resumes and job posts is fenced as data in the prompt, and an answer can only become one of a few known operations.
- Security headers and a Content-Security-Policy are set in `next.config.ts`. It allows only this site and the Cloudflare analytics script.
- `.env*` is git-ignored, except `.env.example`.

## Deploy on Vercel

Import the repo at [vercel.com/new](https://vercel.com/new) and set `NEXT_PUBLIC_SITE_URL` to your domain. For AI help, add its variables too, and a KV store so that the limits hold across servers.

## Contributing

Issues and pull requests are welcome. Run `npm run lint`, `npx tsc --noEmit` and `npm test` first. Reviews of the section orders by people who hire in these fields would help most: they are in `src/lib/disciplines/`. So would a check of the Malay headings in `src/lib/model/language.ts`.
