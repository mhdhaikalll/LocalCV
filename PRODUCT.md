# Product

<!-- impeccable:product-schema 1 -->

Written from the code, README and `.md/rework-plan.md`. Lines marked (inferred) have not been confirmed by the owner.

## Platform

web

## Users

Job seekers, Malaysia first: students and fresh graduates, people a few years in, and seniors, in IT, HR, accounting, marketing, engineering and general office work. They apply to several posts at a time, often in the evening, on a laptop at home or on a phone (inferred), and they have a resume already or are starting from nothing. Their job is to send a resume that fits one specific post, soon.

## Product Purpose

ResumeLah lets someone write their experience once, then make a fitting resume for each job from it. Success is a finished PDF or Word file that the person trusts, made without an account.

## Positioning

One main resume, ordered the way the person's field expects, with a separate version for each job. The job post is compared with what the resume actually shows, hides or leaves out, by fixed rules, in the browser.

## Operating Context

- Job posts are pasted in from boards, messages and company pages.
- Work happens in short sessions and is interrupted. It saves itself in the browser and nowhere else.
- The page preview is the real page: what it shows is what prints.
- Files come in as PDF, Word or a backup, and go out as PDF, Word, a cover letter or a backup.

## Capabilities and Constraints

- Fields: IT, HR, Accounting, Marketing, Engineering, General. IT, HR and Accounting have specialities. Section orders are called "suggested"; nobody in those fields has reviewed them.
- Modes in the editor: Write, Tailor, Design, Check, Letter. Preview beside them, or in its own view on a phone.
- 12 templates, adjustable for the whole resume, one section, one entry or one point. Section headings in English or Malay.
- AI help is optional and off by default. Everything else works without it.
- No account, no server storage of resumes. The resume sheet is always white paper, in both colour schemes.
- Stack: Next.js, React, Mantine, Tailwind, Zustand.

## Brand Commitments

- The name ResumeLah. Plain, short, friendly English. No hype.
- Free and open source, with no paywall and no watermark.

## Evidence on Hand

- Working demonstrations: the real renderer, the real job comparison and six invented example people ("Contoh" means example).
- There are no testimonials, customers, user counts, success rates or press. Never invent any.

## Product Principles

1. The user's own words and facts come first. Never invent a claim about them.
2. Show the page as it will print, always.
3. Every change can be undone, and a change for one job never touches the main resume.
4. Say plainly what a score or a suggestion can and cannot tell.
5. Each step should be doable with one thumb or with a keyboard.

## Accessibility & Inclusion

WCAG 2.2 AA. Full keyboard use, screen reader announcements, 44 px touch targets, reduced motion respected. Readers may be using English as a second language.
