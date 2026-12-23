"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import {
  Accordion,
  ActionIcon,
  Badge,
  Box,
  Burger,
  Button,
  ColorSwatch,
  Container,
  Divider,
  Drawer,
  Group,
  RingProgress,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
  VisuallyHidden,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconArrowRight,
  IconBrandGithub,
  IconCheck,
  IconFileTypePdf,
  IconLock,
  IconListDetails,
  IconTargetArrow,
  IconTemplate,
  IconWifiOff,
  IconX,
} from "@tabler/icons-react";
import { ResumeFrame } from "./ResumeFrame";
import { LogoMark } from "@/components/brand/Logo";
import { examplePage, exampleCheck, PALETTES } from "./example-page";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import { EXAMPLES } from "@/lib/examples";
import type { TermStatus } from "@/lib/matching";
import type { DisciplineId } from "@/lib/model";
import { TEMPLATE_LIST, TEMPLATE_SPECS } from "@/lib/render";
import type { TemplateId } from "@/lib/schema/settings";
import { FAQS, SITE } from "@/lib/seo/site";

const FIELDS: { value: DisciplineId; label: string }[] = [
  { value: "it", label: "IT" },
  { value: "hr", label: "HR" },
  { value: "accounting", label: "Accounting" },
  { value: "general", label: "General" },
];

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#templates", label: "Templates" },
  { href: "#job-match", label: "Job match" },
  { href: "#faq", label: "FAQ" },
];

const STEPS = [
  {
    icon: IconListDetails,
    title: "Start in your field's order",
    body: "IT, HR and accounting resumes put different things first. Pick yours and the sections are set out for it. Move, rename or hide any of them.",
  },
  {
    icon: IconTargetArrow,
    title: "Tailor a copy for each job",
    body: "Paste the job post and see what it asks for that your resume shows, hides or leaves out. Reword one point for one job, and your main resume stays as it was.",
  },
  {
    icon: IconFileTypePdf,
    title: "Save the PDF",
    body: "The text can be selected and searched, so software can read it too. Draft a cover letter from the same points, with no watermark on either.",
  },
];

const PRIVACY_POINTS = [
  {
    icon: IconLock,
    title: "Nothing is uploaded",
    body: "Editing, checking, importing and exporting all happen in your browser, and your resume is saved there. Only the optional AI help sends text, after you have seen it and agreed.",
  },
  {
    icon: IconWifiOff,
    title: "Works without a connection",
    body: "Once the editor is open you can keep writing, checking and saving PDFs offline.",
  },
  {
    icon: IconFileTypePdf,
    title: "You keep the file",
    body: "Download a backup of everything whenever you like. Do it before you clear your browser or change computers.",
  },
];

const STATS = [
  { value: "3", label: "Fields with their own order: IT, HR and accounting" },
  { value: String(TEMPLATE_LIST.length), label: "Templates, all adjustable" },
  { value: "0", label: "Files uploaded to a server" },
  { value: "RM0", label: "No paywall, no watermark" },
];

const TERM_LABELS: Record<TermStatus, string> = {
  shown: "Shown",
  alternative: "Covered by something similar",
  hidden: "Hidden on this resume",
  missing: "Not found",
};

function scoreColor(score: number): string {
  if (score >= 75) return "green";
  if (score >= 50) return "yellow";
  return "red";
}

export function LandingPage() {
  const [field, setField] = useState<DisciplineId>("it");
  const [palette, setPalette] = useState(0);
  const [template, setTemplate] = useState<TemplateId>("modern");
  const [demoField, setDemoField] = useState<DisciplineId>("accounting");
  /** Null while it is still the example's own post. */
  const [editedPost, setEditedPost] = useState<string | null>(null);
  const [menuOpened, menu] = useDisclosure(false);

  const hero = useMemo(() => examplePage(field, "classic", palette), [field, palette]);
  const sheet = useMemo(() => examplePage(field, template), [field, template]);
  const spec = TEMPLATE_SPECS[template];

  const { jobPost } = EXAMPLES[demoField];
  const post = editedPost ?? jobPost.description;
  const shownPost = useDeferredValue(post);
  const { score, terms } = useMemo(() => exampleCheck(demoField, shownPost), [demoField, shownPost]);
  const covered = terms.filter(({ status }) => status === "shown" || status === "alternative").length;

  return (
    <Box className="landing-root" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="landing-header">
        <Container size="lg" h="100%">
          <Group justify="space-between" h="100%" wrap="nowrap">
            <a href="#top" className="rl-brand" aria-label="ResumeLah, back to top">
              <LogoMark />
              <Text component="span" fw={700} size="lg" className="rl-wordmark">
                ResumeLah
              </Text>
            </a>

            <Group gap={4} component="nav" aria-label="Sections" visibleFrom="md">
              {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="landing-nav-link">
                  {link.label}
                </a>
              ))}
            </Group>

            <Group gap="sm" wrap="nowrap">
              <Tooltip label="View source on GitHub" withArrow>
                <ActionIcon
                  component="a"
                  href={SITE.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="subtle"
                  color="gray"
                  size="lg"
                  aria-label="GitHub repository"
                  visibleFrom="sm"
                >
                  <IconBrandGithub size={19} />
                </ActionIcon>
              </Tooltip>
              <Button
                component={Link}
                href="/resume"
                size="sm"
                visibleFrom="sm"
                rightSection={<IconArrowRight size={15} />}
              >
                Open editor
              </Button>
              <Burger
                opened={menuOpened}
                onClick={menu.toggle}
                hiddenFrom="md"
                size="sm"
                aria-label="Open menu"
              />
            </Group>
          </Group>
        </Container>
      </header>

      <Drawer
        opened={menuOpened}
        onClose={menu.close}
        position="right"
        size="xs"
        title="Menu"
      >
        <Stack gap="lg">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="landing-nav-link landing-nav-link-mobile"
              onClick={menu.close}
            >
              {link.label}
            </a>
          ))}
          <Divider />
          <Button component={Link} href="/resume" onClick={menu.close} fullWidth>
            Open editor
          </Button>
          <Button
            component="a"
            href={SITE.github}
            target="_blank"
            rel="noopener noreferrer"
            variant="subtle"
            color="gray"
            leftSection={<IconBrandGithub size={17} />}
            fullWidth
          >
            Source on GitHub
          </Button>
        </Stack>
      </Drawer>

      <main id="main">
        {/* Hero */}
        <Box component="section" className="landing-hero">
          <Container size="lg" py={{ base: 56, md: 96 }}>
            <SimpleGrid
              cols={{ base: 1, md: 2 }}
              spacing={{ base: 48, md: 64 }}
              style={{ alignItems: "center" }}
            >
              <Stack gap="xl">
                <span className="landing-pill">
                  <span className="landing-pill-tag">Free</span>
                  Open source resume builder
                </span>
                <Title order={1} className="landing-title">
                  A resume built for{" "}
                  <span className="landing-highlight">your field and this job.</span>
                </Title>
                <Text className="landing-lede">
                  Start in the order your field expects, tailor a copy to each job post, and
                  save a clean PDF. It runs in your browser, with no account.
                </Text>
                <Group gap="sm">
                  <Button
                    component={Link}
                    href="/resume"
                    size="lg"
                    rightSection={<IconArrowRight size={18} />}
                  >
                    Start your resume
                  </Button>
                  <Button component="a" href="#templates" size="lg" variant="default">
                    Browse templates
                  </Button>
                </Group>
                <Group gap={20} className="landing-assurances">
                  {["No account needed", "Saves in your browser", "PDF export"].map((item) => (
                    <Group key={item} gap={6} wrap="nowrap">
                      <IconCheck size={15} className="landing-check" />
                      <Text size="sm" c="dimmed">
                        {item}
                      </Text>
                    </Group>
                  ))}
                </Group>
              </Stack>

              <Box>
                <Box className="preview-card">
                  <Group justify="space-between" className="preview-toolbar" wrap="nowrap">
                    <Group gap={10} wrap="nowrap">
                      <span className="preview-toolbar-dots" aria-hidden>
                        <span />
                        <span />
                        <span />
                      </span>
                      <Text size="xs" fw={600} className="preview-toolbar-label">
                        {DISCIPLINE_PACKS[field].label}
                      </Text>
                    </Group>
                    <Group gap={6} wrap="nowrap">
                      {PALETTES.map((item, index) => (
                        <UnstyledButton
                          key={item.name}
                          onClick={() => setPalette(index)}
                          aria-label={`${item.name} colour`}
                          aria-pressed={palette === index}
                          className="palette-button"
                          data-active={palette === index || undefined}
                        >
                          <ColorSwatch color={item.accent} size={18} />
                        </UnstyledButton>
                      ))}
                    </Group>
                  </Group>

                  <Box className="preview-stage">
                    <ResumeFrame
                      page={hero}
                      ariaLabel={`Example ${DISCIPLINE_PACKS[field].label} resume`}
                    />
                  </Box>

                  <Box className="preview-controls">
                    <Box className="preview-segmented">
                      <SegmentedControl
                        size="xs"
                        fullWidth
                        value={field}
                        onChange={(value) => setField(value as DisciplineId)}
                        data={FIELDS}
                        aria-label="Field"
                      />
                    </Box>
                  </Box>
                </Box>
                <Text size="xs" c="dimmed" ta="center" mt={10} className="hero-caption">
                  {hero.resolved.sections.map(({ title }) => title).join(", ")}
                </Text>
              </Box>
            </SimpleGrid>
          </Container>
        </Box>

        {/* At a glance */}
        <Box component="section" className="landing-stats" aria-label="At a glance">
          <Container size="lg" py={{ base: 32, md: 40 }}>
            <SimpleGrid cols={{ base: 2, md: 4 }} spacing={{ base: 24, md: 32 }}>
              {STATS.map((stat) => (
                <div key={stat.label} className="landing-stat">
                  <Text className="landing-stat-value">{stat.value}</Text>
                  <Text className="landing-stat-label">{stat.label}</Text>
                </div>
              ))}
            </SimpleGrid>
          </Container>
        </Box>

        {/* How it works */}
        <Box component="section" id="how-it-works" className="landing-section">
          <Container size="lg" py={{ base: 64, md: 96 }}>
            <Stack gap={12} maw={560}>
              <Text className="landing-eyebrow">How it works</Text>
              <Title order={2} className="landing-h2">
                Write it once. Fit it to each job. Send it.
              </Title>
              <Text c="dimmed">
                Sending the same resume everywhere is easy to spot. Rewriting it every time is
                slow. Keep one main resume and change only what each job needs.
              </Text>
            </Stack>

            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={{ base: 16, md: 24 }} mt={40}>
              {STEPS.map((step, index) => (
                <Box key={step.title} className="feature-card">
                  <Group justify="space-between" align="flex-start">
                    <span className="feature-icon" aria-hidden>
                      <step.icon size={22} />
                    </span>
                    <Text className="step-number">
                      Step {String(index + 1).padStart(2, "0")}
                    </Text>
                  </Group>
                  <Text fw={700} size="lg" mt={18} c="var(--color-heading)">
                    {step.title}
                  </Text>
                  <Text size="sm" className="landing-body" mt={6}>
                    {step.body}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          </Container>
        </Box>

        {/* Plain-language summary, kept for search and answer engines */}
        <Box component="section" id="about" className="landing-section">
          <Container size="lg" py={{ base: 40, md: 56 }}>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 24, md: 64 }}>
              <Title order={2} className="landing-h3">
                What is ResumeLah?
              </Title>
              <Stack gap="md">
                <Text size="sm" c="dimmed">
                  ResumeLah is a free resume builder that runs in your browser. It orders your
                  resume for your field, compares it with a job post, suggests what to fix, and
                  saves a PDF with selectable text. There is no account, no subscription and no
                  upload. Your resume is stored in the browser you write it in.
                </Text>
                <Group gap={24} wrap="wrap">
                  {[
                    "Costs nothing",
                    "No account required",
                    "Works offline once open",
                  ].map((fact) => (
                    <Group key={fact} gap={6} wrap="nowrap">
                      <IconCheck size={14} className="landing-check" />
                      <Text size="sm">{fact}</Text>
                    </Group>
                  ))}
                </Group>
              </Stack>
            </SimpleGrid>
          </Container>
        </Box>

        {/* Templates */}
        <Box component="section" id="templates" className="landing-section landing-section-muted">
          <Container size="lg" py={{ base: 64, md: 96 }}>
            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={{ base: 40, md: 56 }}>
              <Stack gap="lg">
                <Stack gap={12}>
                  <Text className="landing-eyebrow">Templates</Text>
                  <Title order={2} className="landing-h2">
                    Twelve templates, and none of them locked.
                  </Title>
                  <Text c="dimmed">
                    Change the font, colours, spacing and headings, for everything or for one
                    section. One column is the safest for software to read, so the two-column
                    ones are marked. Two templates have room for a photo.
                  </Text>
                </Stack>

                <SimpleGrid cols={{ base: 2, sm: 2 }} spacing={10}>
                  {TEMPLATE_LIST.map((item) => (
                    <UnstyledButton
                      key={item.id}
                      onClick={() => setTemplate(item.id)}
                      aria-pressed={template === item.id}
                      data-active={template === item.id || undefined}
                      className="template-option"
                    >
                      <Group justify="space-between" gap={6} wrap="nowrap" align="flex-start">
                        <Text size="sm" fw={template === item.id ? 600 : 500} className="template-option-name">
                          {item.name}
                        </Text>
                        {template === item.id ? (
                          <IconCheck size={15} className="landing-check" />
                        ) : (
                          <Text size="xs" c="dimmed" className="template-columns">
                            {item.side ? "2 columns" : null}
                          </Text>
                        )}
                      </Group>
                      <Text
                        size="xs"
                        c="dimmed"
                        mt={2}
                        lineClamp={2}
                        className="template-option-description"
                      >
                        {item.description}
                      </Text>
                    </UnstyledButton>
                  ))}
                </SimpleGrid>

                <Group gap="sm">
                  <Button
                    component={Link}
                    href="/resume"
                    variant="default"
                    rightSection={<IconArrowRight size={16} />}
                  >
                    Open the editor
                  </Button>
                  <Text size="xs" c="dimmed">
                    You can switch template at any time.
                  </Text>
                </Group>
              </Stack>

              <Box className="template-preview">
                <Box className="preview-card">
                  <Group justify="space-between" className="preview-toolbar" wrap="nowrap">
                    <Group gap={6} wrap="nowrap">
                      <IconTemplate size={15} />
                      <Text size="xs" fw={600} className="preview-toolbar-label">
                        {spec.name}
                      </Text>
                    </Group>
                    <Badge
                      size="sm"
                      variant="light"
                      color={spec.parseSafety === "high" ? "brand" : "gray"}
                      radius="sm"
                      tt="none"
                    >
                      {spec.parseSafety === "high" ? "Easy for software to read" : "Two columns"}
                    </Badge>
                  </Group>
                  <Box className="preview-stage">
                    <ResumeFrame page={sheet} ariaLabel={`Preview of the ${spec.name} template`} />
                  </Box>
                  <Box className="template-preview-caption">
                    <Text size="xs" c="dimmed">
                      {spec.description}
                      {spec.side
                        ? " Some older application systems read two columns out of order."
                        : null}
                    </Text>
                  </Box>
                </Box>
              </Box>
            </SimpleGrid>
          </Container>
        </Box>

        {/* Job match, on an example */}
        <Box component="section" id="job-match" className="landing-section">
          <Container size="lg" py={{ base: 64, md: 96 }}>
            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={{ base: 40, md: 56 }}>
              <Stack gap="lg" style={{ alignSelf: "center" }}>
                <Stack gap={12}>
                  <Text className="landing-eyebrow">Job match</Text>
                  <Title order={2} className="landing-h2">
                    See what the job asks for, and what you left out.
                  </Title>
                  <Text c="dimmed">
                    ResumeLah picks the requirements out of a job post and looks for each one in
                    your resume. It knows that “MFRS” and “IFRS” are related and that “React” is
                    not “reacted”.
                  </Text>
                  <Text c="dimmed">
                    The score comes from fixed rules, so the same resume always gets the same
                    number. It is a checklist. It does not copy any employer&apos;s software and
                    it cannot promise an interview.
                  </Text>
                </Stack>

                <Box className="ats-note">
                  <span className="feature-icon" aria-hidden>
                    <IconTargetArrow size={22} />
                  </span>
                  <Box>
                    <Text size="sm" fw={600}>
                      Try it here
                    </Text>
                    <Text size="sm" c="dimmed">
                      Pick a field, then edit the job post. The people and companies are
                      invented.
                    </Text>
                  </Box>
                </Box>
              </Stack>

              <Box className="ats-card">
                <SegmentedControl
                  size="xs"
                  fullWidth
                  value={demoField}
                  onChange={(value) => {
                    setDemoField(value as DisciplineId);
                    setEditedPost(null);
                  }}
                  data={FIELDS}
                  aria-label="Example field"
                />
                <Group gap="md" wrap="nowrap" mt="md">
                  <RingProgress
                    size={92}
                    thickness={8}
                    roundCaps
                    sections={[{ value: score, color: scoreColor(score) }]}
                    label={
                      <Text ta="center" fw={700} size="lg">
                        {score}
                      </Text>
                    }
                    aria-label={`Resume check: ${score} of 100`}
                  />
                  <Box>
                    <Text fw={600} size="sm">
                      {EXAMPLES[demoField].name}, {EXAMPLES[demoField].headline}
                    </Text>
                    <Text size="xs" c="dimmed" mt={4}>
                      {terms.length
                        ? `Shows ${covered} of ${terms.length} things in the job post`
                        : "Nothing to compare in this text yet"}
                    </Text>
                  </Box>
                </Group>

                <Text size="xs" fw={600} mt="md" mb={6} component="label" htmlFor="demo-post" display="block">
                  Job post
                </Text>
                <textarea
                  id="demo-post"
                  value={post}
                  onChange={(event) => setEditedPost(event.target.value)}
                  className="ats-textarea"
                  rows={7}
                  maxLength={6000}
                  spellCheck={false}
                />
                <Text size="xs" c="dimmed" mt={6}>
                  Stays in this page. Nothing is sent to a server.
                </Text>

                {terms.length ? (
                  <ul className="landing-terms" aria-label="What the job post asks for">
                    {terms.slice(0, 14).map(({ termId, label, status }) => {
                      const ok = status === "shown" || status === "alternative";
                      return (
                        <li key={termId} data-ok={ok || undefined}>
                          {ok ? <IconCheck size={14} aria-hidden /> : <IconX size={14} aria-hidden />}
                          {label}
                          <VisuallyHidden>: {TERM_LABELS[status]}</VisuallyHidden>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </Box>
            </SimpleGrid>
          </Container>
        </Box>

        {/* Privacy */}
        <Box component="section" id="privacy" className="landing-section landing-section-muted">
          <Container size="lg" py={{ base: 64, md: 96 }}>
            <Stack gap={12} maw={600}>
              <Text className="landing-eyebrow">Privacy</Text>
              <Title order={2} className="landing-h2">
                Your resume stays where you wrote it.
              </Title>
              <Text c="dimmed">
                There is no account and no database of resumes, so there is nothing of yours on
                a server to leak.
              </Text>
            </Stack>

            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={{ base: 16, md: 24 }} mt={40}>
              {PRIVACY_POINTS.map((point) => (
                <Box key={point.title} className="feature-card">
                  <span className="feature-icon" aria-hidden>
                    <point.icon size={22} />
                  </span>
                  <Text fw={700} size="lg" mt={18} c="var(--color-heading)">
                    {point.title}
                  </Text>
                  <Text size="sm" className="landing-body" mt={6}>
                    {point.body}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          </Container>
        </Box>

        {/* FAQ */}
        <Box component="section" id="faq" className="landing-section">
          <Container size="md" py={{ base: 64, md: 96 }}>
            <Stack gap="xl">
              <Stack gap={12}>
                <Text className="landing-eyebrow">Questions</Text>
                <Title order={2} className="landing-h2">
                  Answers before you start
                </Title>
                <Text c="dimmed">
                  If something is still unclear, the source code is public.
                </Text>
              </Stack>
              <Accordion variant="separated" radius="md" className="landing-accordion">
                {FAQS.map((faq) => (
                  <Accordion.Item key={faq.question} value={faq.question}>
                    <Accordion.Control>
                      <Text fw={600} size="sm">
                        {faq.question}
                      </Text>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <Text size="sm" c="dimmed">
                        {faq.answer}
                      </Text>
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion>
            </Stack>
          </Container>
        </Box>

        {/* Closing CTA */}
        <Box component="section" className="landing-cta-wrap" aria-labelledby="cta-title">
          <Container size="lg" py={{ base: 48, md: 80 }}>
            <Box className="landing-cta" px={{ base: 24, md: 56 }} py={{ base: 36, md: 56 }}>
              <Group justify="space-between" gap="xl" wrap="wrap" align="center">
                <Stack gap={10} maw={540}>
                  <Title order={2} id="cta-title" className="landing-h2 landing-cta-title">
                    Start blank, or bring the resume you have.
                  </Title>
                  <Text className="landing-cta-body">
                    Import a PDF or Word file, see a finished example for your field, or type
                    your name and go.
                  </Text>
                </Stack>
                <Group gap="sm">
                  <Button
                    component={Link}
                    href="/resume"
                    size="lg"
                    color="white"
                    c="var(--color-cta-band)"
                    rightSection={<IconArrowRight size={18} />}
                  >
                    Open the editor
                  </Button>
                  <Button
                    component="a"
                    href={SITE.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="lg"
                    variant="outline"
                    color="white"
                    leftSection={<IconBrandGithub size={18} />}
                    style={{ borderColor: "rgb(255 255 255 / 0.4)" }}
                  >
                    View source
                  </Button>
                </Group>
              </Group>
            </Box>
          </Container>
        </Box>
      </main>

      <Box component="footer" className="landing-footer">
        <Container size="lg" py="xl">
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={32}>
            <Stack gap={8}>
              <Group gap={10}>
                <LogoMark size={26} />
                <Text fw={700} className="rl-wordmark">
                  ResumeLah
                </Text>
              </Group>
              <Text size="sm" c="dimmed" maw={280}>
                A free, open source resume builder. No account, no paywall.
              </Text>
            </Stack>

            <Stack gap={8}>
              <Text className="landing-footer-heading">
                Product
              </Text>
              <a href="#templates" className="landing-footer-link">
                Templates
              </a>
              <a href="#job-match" className="landing-footer-link">
                Job match
              </a>
              <Link href="/resume" className="landing-footer-link">
                Resume editor
              </Link>
            </Stack>

            <Stack gap={8}>
              <Text className="landing-footer-heading">
                Elsewhere
              </Text>
              <a
                href={SITE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="landing-footer-link"
              >
                GitHub
              </a>
              <a
                href="/llms.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="landing-footer-link"
              >
                llms.txt
              </a>
            </Stack>
          </SimpleGrid>
          <Divider my="lg" />
          <Group justify="space-between" gap="sm">
            <Text size="xs" c="dimmed">
              Your work history is yours.
            </Text>
            <Text size="xs" c="dimmed">
              Analytics are cookieless.
            </Text>
          </Group>
        </Container>
      </Box>
    </Box>
  );
}
