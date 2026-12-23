# ResumeLah

A **free resume builder for IT, HR, accounting, marketing and engineering** that runs in the browser. No account, no paywall, and nothing leaves the browser unless the optional AI help is on and someone asks for it.

- **Ordered for the field.** IT, HR, accounting, marketing, engineering and general each have a suggested section order, headings and fields, by career stage. IT, HR and accounting also have specialities, such as data, payroll or audit. The orders come from published career advice and have not been reviewed by practitioners, so the app calls them suggestions.
- **Tailored per job.** One main resume, and a copy for each job that can reword, hide, reorder and restyle without changing the original.
- **Job match.** Paste a job post to see what it asks for that the resume shows, hides or leaves out.
- **Suggestions and a check.** Fixed rules, so the same resume always gets the same advice and score.
- **Your own look.** 12 templates, with fonts, colours, spacing and headings adjustable for the whole resume, one section, one entry or one point.
- **Cover letter** drafted from the resume's own points and printed on matching paper.
- **PDF** with selectable text, printed exactly as previewed.
- **Word (.docx)** with real headings and lists, for the resume and the letter. Word sets its own page breaks. Contact icons and the Timeline template's line are left out.
- **Headings in English or Malay**, with dates and labels to match. The user's own text is not translated.
- **Import** from PDF, Word (.docx) or a backup, read in the browser. What was found in a PDF or Word file is shown first, so jobs can be joined, split or swapped.
- Undo, autosave, and earlier versions kept before every big change.
- **Made for phones too.** Tabs at the bottom, a strip to jump between sections, and saving a PDF from the preview.

## AI help (optional, off by default)

Everything above works without AI. With `AI_ENABLED=true` and a key for any OpenAI-compatible service, the editor also offers to:

- reword a point in up to three ways,
- ask what is missing from a job, and work your answers into its points,
- draft or tighten the summary,
- suggest what to reword, move up or leave out for a job post,
- review the resume as a hiring manager in the field would,
- polish the cover letter.

How it is kept honest and private:

- **It suggests, and the user decides.** Each change is shown next to the original and can be undone.
- **Claims are checked in the browser.** Numbers, skills, names, qualifications and leadership that the user never wrote are marked, and take a second confirmation. This cannot prove that a reworded claim is true.
- **Contact details, photo and references are never sent.** Where they were typed into a sentence, a stand-in is sent instead. Other names in the text, such as clients, are sent as written.
- **Asked first.** Before the first request of a visit, the user sees exactly what will be sent and agrees or not.
- The server keeps and logs none of it. What the AI service does with it depends on its terms.

You pay for the requests. There is a limit per minute and per day for each visitor, and a daily limit for the site. Set a spending limit with the provider too.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Mantine · Tailwind v4 · Zustand · Immer · zod · TipTap · IndexedDB (idb) · pdfjs-dist · mammoth · jszip

## Getting Started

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

## Environment Variables

All optional. Copy `.env.example` to `.env.local` and never commit real keys.

| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address used for canonical URLs, sitemap, robots and structured data (no trailing slash). Set it in production. |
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

## Project Structure

```
src/app/                    Pages, error and loading pages, metadata files
src/app/styles/             Colours and tokens, shared rules, landing page, editor
src/components/brand/       Logo, and the colour each kind of section keeps
src/components/studio/      The editor: write, tailor, design, check, letter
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
src/lib/ai/                 AI help: what is sent, prompts, provider, limits, evaluation
src/app/api/ai/suggest/     The only API route, for AI help
e2e/                        Browser tests
```

## Security & Privacy

- With AI help off, nothing a user types is sent to a server.
- With it on, `POST /api/ai/suggest` is the only route that takes user text, and only after the user agreed. It accepts requests from this site's own pages, with size, rate and daily limits. The key stays on the server.
- Text from resumes and job posts is fenced as data in the prompt, and an answer can only become one of a few known operations.
- Security headers and a Content-Security-Policy are set in `next.config.ts`. It allows only this site and the Cloudflare analytics script.
- `.env*` is git-ignored, except `.env.example`.

## Deploy on Vercel

Import the repo at [vercel.com/new](https://vercel.com/new) and set `NEXT_PUBLIC_SITE_URL` to your domain.

## Contributing

Issues and pull requests are welcome. Run `npm run lint`, `npx tsc --noEmit` and `npm test` first. Reviews of the section orders by people who hire in these fields would help most: they are in `src/lib/disciplines/`. So would a check of the Malay headings in `src/lib/model/language.ts`.
