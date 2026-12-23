"use client";

import { useState } from "react";
import Link from "next/link";
import { Accordion, Drawer } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconArrowDown, IconArrowRight, IconBrandGithub, IconMenu2 } from "@tabler/icons-react";
import { LogoMark } from "@/components/brand/Logo";
import type { Layer } from "@/components/brand/layers";
import { ColorSchemeToggle } from "@/components/studio/ColorSchemeToggle";
import type { DisciplineId, Stage } from "@/lib/model";
import { FAQS, SITE } from "@/lib/seo/site";
import { leaveStartChoice } from "@/lib/start-choice";
import { Hero } from "./Hero";
import { JobMatch } from "./JobMatch";
import { KekLapis } from "./KekLapis";
import { LineCheck } from "./LineCheck";
import { Templates } from "./Templates";

const NAV_LINKS = [
  { href: "#job-match", label: "Job match" },
  { href: "#points", label: "Better points" },
  { href: "#templates", label: "Templates" },
  { href: "#faq", label: "Questions" },
];

/** What stays put, what moves and what it costs, one plain answer each. */
const PROMISES = [
  ["Your resume", "Saved in this browser, on your device. There is no copy on a server."],
  ["Files you bring in", "Read here in the browser. They are never uploaded."],
  [
    "Working offline",
    "Once the editor is open, you can write, check and save a PDF without a connection.",
  ],
  [
    "AI help",
    "Off unless you ask for it. You see the exact text before it is sent, without your contact details.",
  ],
  ["Your exit", "Save as PDF or Word, and download a backup of everything whenever you like."],
  ["The price", "RM0. No paywall at the end and no watermark on the page."],
] as const;

const LAST_LAYERS: Layer[] = ["jingga", "selasih", "corn", "ubi", "pandan"];

export function LandingPage() {
  // One field for the whole page: choosing it anywhere re-lays everything.
  const [chosen, setChosen] = useState<{ field?: DisciplineId; stage?: Stage; name?: string }>({});
  const { field = "it", stage = "mid", name = "" } = chosen;
  const setField = (next: DisciplineId) => setChosen((now) => ({ ...now, field: next }));
  const [menuOpened, menu] = useDisclosure(false);

  /** Every way into the editor takes along what was picked here, if anything was. */
  const carry = () => {
    if (Object.keys(chosen).length) {
      leaveStartChoice({ name: name.trim(), discipline: field, stage, how: "ask" });
    }
  };

  return (
    <div className="lp" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="lp-header">
        <a href="#top" className="rl-brand" aria-label="ResumeLah, back to top">
          <LogoMark size={34} />
          <span className="rl-wordmark">ResumeLah</span>
        </a>
        <nav aria-label="Sections">
          {NAV_LINKS.map(({ href, label }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="lp-header-end">
          <ColorSchemeToggle />
          <Link href="/resume" onClick={carry} className="lp-button lp-button-small lapis-press">
            Open editor
          </Link>
          <button type="button" className="lp-menu-button" aria-label="Open menu" onClick={menu.open}>
            <IconMenu2 size={24} aria-hidden />
          </button>
        </div>
      </header>

      <Drawer opened={menuOpened} onClose={menu.close} position="right" size="xs" title="Menu">
        <nav className="lp-menu" aria-label="Menu">
          {NAV_LINKS.map(({ href, label }) => (
            <a key={href} href={href} onClick={menu.close}>
              {label}
            </a>
          ))}
          <Link
            href="/resume"
            onClick={() => {
              carry();
              menu.close();
            }}
          >
            Open editor
          </Link>
          <a href={SITE.github} target="_blank" rel="noopener noreferrer">
            Source on GitHub
          </a>
          <div className="lp-menu-scheme">
            Light or dark
            <ColorSchemeToggle />
          </div>
        </nav>
      </Drawer>

      <main id="main">
        <Hero
          field={field}
          stage={stage}
          name={name}
          onField={setField}
          onStage={(next) => setChosen((now) => ({ ...now, stage: next }))}
          onName={(next) => setChosen((now) => ({ ...now, name: next }))}
        />
        {/* The next layer, showing at the foot of the first screen. */}
        <a href="#how" className="lp-next">
          <span className="lp-next-layers" aria-hidden>
            <i data-layer="pandan" />
            <i data-layer="corn" />
            <i data-layer="rose" />
          </span>
          See how it stacks up
          <IconArrowDown size={20} aria-hidden />
        </a>
        <KekLapis />
        <JobMatch field={field} onField={setField} />
        <LineCheck field={field} />
        <Templates field={field} />

        <section id="privacy" className="lp-band lp-promises" data-layer="ubi">
          <div className="lp-wrap">
            <h2>It stays with you.</h2>
            <dl>
              {PROMISES.map(([term, answer]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="faq" className="lp-band lp-faq" data-layer="santan">
          <div className="lp-wrap">
            <div className="lp-faq-copy">
              <h2>Questions</h2>
              {/* Kept in plain words for search and answer engines. */}
              <p id="about">
                ResumeLah is a free resume builder for job seekers in Malaysia and elsewhere. It runs
                in your browser, orders your resume for your field, compares it with a job post, suggests what to fix, and saves a PDF
                with selectable text or a Word file. There is no account and no
                subscription, and your resume is saved on your own device.
              </p>
            </div>
            {/* Closed answers are in the page too, so whoever reads it without pressing finds them. */}
            <Accordion chevronPosition="right" keepMounted keepMountedMode="display-none">
              {FAQS.map(({ question, answer }) => (
                <Accordion.Item key={question} value={question}>
                  <Accordion.Control>{question}</Accordion.Control>
                  <Accordion.Panel>{answer}</Accordion.Panel>
                </Accordion.Item>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="lp-band lp-last" data-layer="rose" aria-labelledby="last-title">
          <div className="lp-wrap">
            <h2 id="last-title">Your next application starts with one layer.</h2>
            <p>Start blank, look around a finished example, or bring in the resume you have.</p>
            <Link href="/resume" onClick={carry} className="lp-button lapis-press">
              Open the editor
              <IconArrowRight size={20} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <div className="lp-last-layers" aria-hidden>
        {LAST_LAYERS.map((layer) => (
          <span key={layer} data-layer={layer} />
        ))}
      </div>
      <footer className="lp-footer">
        <span className="rl-brand">
          <LogoMark size={28} />
          <span className="rl-wordmark">ResumeLah</span>
        </span>
        <p>Free and open source. Visits are counted without cookies.</p>
        <nav aria-label="Footer">
          <Link href="/resume" onClick={carry}>
            Resume editor
          </Link>
          <a href={SITE.github} target="_blank" rel="noopener noreferrer">
            <IconBrandGithub size={18} aria-hidden />
            GitHub
          </a>
          <a href="/llms.txt" target="_blank" rel="noopener noreferrer">
            llms.txt
          </a>
        </nav>
      </footer>
    </div>
  );
}
