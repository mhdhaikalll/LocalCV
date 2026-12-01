"use client";

import { useCallback, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import Link from "next/link";
import {
  Accordion,
  ActionIcon,
  Alert,
  AppShell,
  Badge,
  Box,
  Button,
  Drawer,
  Group,
  Menu,
  Modal,
  Progress,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconChevronDown,
  IconCircleCheck,
  IconDotsVertical,
  IconDownload,
  IconEye,
  IconFileTypePdf,
  IconFileUpload,
  IconGauge,
  IconInfoCircle,
  IconMail,
  IconPalette,
  IconSparkles,
  type Icon,
} from "@tabler/icons-react";
import { useResumeStore } from "@/lib/store/resume-store";
import { useAiEnabled } from "@/lib/ai/use-ai-enabled";
import { EditorTour } from "./EditorTour";
import { PageFitBadge } from "./PageFitBadge";
import { PreviewMeasurementProvider, usePreviewMeasurement } from "./preview-measurement";
import { ScaledPage } from "@/components/preview/ScaledPage";
import { useUndoRedoShortcuts } from "@/lib/store/use-undo-redo";
import { computeAtsScore } from "@/lib/ats/scoring";
import { measurePageUnits } from "@/lib/layout/measure";
import { PAGE_HEIGHT_PX } from "@/lib/layout/page-fit";
import { usePrintPageStyle } from "@/lib/export/print-page-style";
import { ColorSchemeMenuItem, ColorSchemeToggle } from "./ColorSchemeToggle";
import { PanelTitle } from "./PanelTitle";
import { SECTION_ICONS, sectionStatus, type EditorSectionId } from "./section-meta";
import { LogoMark } from "@/components/brand/Logo";
import { TEMPLATE_REGISTRY } from "@/lib/templates/registry";
import { exportJson } from "@/lib/export/json";
import { ResumePreview } from "@/components/templates";
import { TemplatePanel } from "@/components/templates/TemplatePanel";
import { AtsPanel } from "@/components/ats/AtsPanel";
import { AiPanel } from "@/components/ai/AiPanel";
import { ImportPanel } from "@/components/import/ImportPanel";
import { CoverLetterPanel } from "@/components/cover/CoverLetterPanel";
import { ContactForm } from "@/components/forms/ContactForm";
import { SummaryForm } from "@/components/forms/SummaryForm";
import { ExperienceForm } from "@/components/forms/ExperienceForm";
import { EducationForm } from "@/components/forms/EducationForm";
import { ProjectsForm } from "@/components/forms/ProjectsForm";
import { SkillsForm } from "@/components/forms/SkillsForm";
import { CertificationsForm } from "@/components/forms/CertificationsForm";
import { ReferencesForm } from "@/components/forms/ReferencesForm";
import { LanguagesForm, InterestsForm } from "@/components/forms/ListForms";
import { ExtracurricularsForm } from "@/components/forms/ExtracurricularsForm";
import { AdditionalForm } from "@/components/forms/AdditionalForm";
import type { SectionId } from "@/lib/schema";
import { useTranslations } from "next-intl";

type Panel = "none" | "template" | "ats" | "ai" | "import" | "cover";
type MobileTab = "form" | "preview";

const SECTION_TABS: { id: SectionId; labelKey: string }[] = [
  { id: "summary", labelKey: "sections.summary" },
  { id: "experience", labelKey: "sections.experience" },
  { id: "education", labelKey: "sections.education" },
  { id: "projects", labelKey: "sections.projects" },
  { id: "skills", labelKey: "sections.skills" },
  { id: "certifications", labelKey: "sections.certifications" },
  { id: "extracurriculars", labelKey: "sections.extracurriculars" },
  { id: "additional", labelKey: "sections.additional" },
  { id: "references", labelKey: "sections.references" },
  { id: "languages", labelKey: "sections.languages" },
  { id: "interests", labelKey: "sections.interests" },
];

function SectionForms({ section }: { section: SectionId }) {
  switch (section) {
    case "summary":
      return <SummaryForm />;
    case "experience":
      return <ExperienceForm />;
    case "education":
      return <EducationForm />;
    case "projects":
      return <ProjectsForm />;
    case "skills":
      return <SkillsForm />;
    case "certifications":
      return <CertificationsForm />;
    case "extracurriculars":
      return <ExtracurricularsForm />;
    case "additional":
      return <AdditionalForm />;
    case "references":
      return <ReferencesForm />;
    case "languages":
      return <LanguagesForm />;
    case "interests":
      return <InterestsForm />;
    default:
      return <ContactForm />;
  }
}

function ScorePill({ onClick }: { onClick: () => void }) {
  const document = useResumeStore((s) => s.document);
  const settings = useResumeStore((s) => s.settings);
  const jobDescription = useResumeStore((s) => s.jobDescription);
  const score = computeAtsScore(document, settings, jobDescription).total;
  const tone = score >= 75 ? "good" : score >= 50 ? "fair" : "poor";
  const word = tone === "good" ? "Strong" : tone === "fair" ? "Fair" : "Needs work";
  return (
    <Tooltip label="Open ATS details" withArrow>
      <UnstyledButton
        className="rl-score-pill"
        data-tour="ats"
        onClick={onClick}
        aria-label={`ATS score ${score} of 100, ${word}. Open details.`}
      >
        <span className="rl-score-pill-value" data-tone={tone}>
          {score}
        </span>
        <span>ATS</span>
        <Box component="span" visibleFrom="xl" c="dimmed" fw={500}>
          {word}
        </Box>
      </UnstyledButton>
    </Tooltip>
  );
}

/**
 * The preview document, re-rendered with the planner's page decisions so the
 * preview shows real pages and the printed output breaks in the same places.
 * Mounted inside the measurement provider, which is where those decisions live.
 */
function PreviewBreakDocument({
  innerRef,
}: {
  innerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const document = useResumeStore((s) => s.document);
  const settings = useResumeStore((s) => s.settings);
  const { pageStarts } = usePreviewMeasurement();
  const spacers = Object.fromEntries(
    pageStarts.map((start) => [start.sectionId, start.spacerPx]),
  );
  const breaks = pageStarts.map((start) => start.sectionId);
  return (
    <ResumePreview
      document={document}
      settings={settings}
      innerRef={innerRef}
      pageBreaks={breaks}
      pageSpacers={spacers}
    />
  );
}

/**
 * The resume preview: a scaled, page-shaped surface that also feeds the
 * measurement provider, so the page-fit badge and the break planner read the
 * same geometry the user sees.
 */
function PreviewScaler({
  children,
  padding,
}: {
  children: React.ReactNode;
  padding: number;
}) {
  const { setContentHeight, setScale, setUnits, pages } = usePreviewMeasurement();
  const contentElementRef = useRef<HTMLElement | null>(null);
  const settings = useResumeStore((s) => s.settings);
  const pageWidthPx = 816;
  const pageHeightPx = PAGE_HEIGHT_PX[settings.pageSize] ?? PAGE_HEIGHT_PX.Letter;

  return (
    <ScaledPage
      pageWidthPx={pageWidthPx}
      padding={padding}
      background="transparent"
      onContentRef={(element) => {
        if (!element) return;
        contentElementRef.current = element.firstElementChild as HTMLElement | null;
      }}
      onMeasured={({ scale, contentHeight }) => {
        setScale(scale);
        setContentHeight(contentHeight);
        // `contentHeight` is the whole flow including page spacers; the planner
        // needs the natural per-section geometry instead.
        const root = contentElementRef.current;
        if (root) setUnits(measurePageUnits(root, scale));
      }}
      overlay={() => (
        <>
          {/* Draw each sheet edge, so the gap between pages is visible even
              inside one continuous flow. */}
          {Array.from({ length: Math.max(0, pages - 1) }, (_, index) => {
            const top = (index + 1) * pageHeightPx;
            return (
              <div
                key={top}
                className="page-sheet-edge"
                aria-hidden
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top,
                  height: 8,
                  background: "var(--color-stage)",
                  borderTop: "1px solid var(--color-preview-edge)",
                  borderBottom: "1px solid var(--color-preview-edge)",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    right: 8,
                    top: -14,
                    fontSize: 10,
                    fontWeight: 600,
                    lineHeight: "12px",
                    color: "var(--color-preview-label)",
                    letterSpacing: "0.04em",
                  }}
                >
                  PAGE {index + 2}
                </span>
              </div>
            );
          })}
        </>
      )}
    >
      {children}
    </ScaledPage>
  );
}

type ToolId = Exclude<Panel, "none" | "ats">;

const TOOLS: {
  id: ToolId;
  label: string;
  icon: Icon;
  tour?: string;
}[] = [
  { id: "import", label: "Import", icon: IconFileUpload },
  { id: "ai", label: "AI", icon: IconSparkles },
  { id: "cover", label: "Cover letter", icon: IconMail },
  { id: "template", label: "Design", icon: IconPalette, tour: "template" },
];

const PANEL_META: Record<
  Exclude<Panel, "none">,
  { title: string; description: string; icon: Icon }
> = {
  template: {
    title: "Design",
    description: "Template, typography, colours and section order",
    icon: IconPalette,
  },
  ats: {
    title: "ATS score",
    description: "Deterministic checks and job-post keyword match",
    icon: IconGauge,
  },
  ai: {
    title: "AI assistant",
    description: "Optional rewrites, sent only when you ask",
    icon: IconSparkles,
  },
  import: {
    title: "Import resume",
    description: "PDF, DOCX or a ResumeLah JSON backup, parsed locally",
    icon: IconFileUpload,
  },
  cover: {
    title: "Cover letter",
    description: "Generated from your resume, editable before export",
    icon: IconMail,
  },
};

const PANEL_IDS = Object.keys(PANEL_META) as Exclude<Panel, "none">[];

export function Editor() {
  const t = useTranslations();
  const aiEnabled = useAiEnabled();
  const document = useResumeStore((s) => s.document);
  const settings = useResumeStore((s) => s.settings);
  const undo = useResumeStore((s) => s.undo);
  const redo = useResumeStore((s) => s.redo);
  const past = useResumeStore((s) => s.past);
  const future = useResumeStore((s) => s.future);
  const importedAt = useResumeStore((s) => s.importedAt);
  const coverLetter = useResumeStore((s) => s.coverLetter);

  const [panel, setPanel] = useState<Panel>("none");
  const [mobileTab, setMobileTab] = useState<MobileTab>("form");
  const [openSection, setOpenSection] = useState<string | null>("contact");
  const [printHintOpen, setPrintHintOpen] = useState(false);
  const hydrated = useResumeStore((s) => s.hydrated);
  const isMobile = useMediaQuery("(max-width: 48em)");

  useUndoRedoShortcuts();

  // Accordion controls are keyed by section id so a jump can open and focus one.
  const accordionRefs = useRef(new Map<string, HTMLElement>());

  const jumpToSection = useCallback(
    (id: SectionId) => {
      setOpenSection(id);
      setPanel("none");
      if (isMobile) setMobileTab("form");

      // Wait for the drawer to close and the panel to expand before scrolling,
      // otherwise the measured position is wrong and the focus target is hidden.
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const control = accordionRefs.current.get(id);
          if (!control) return;
          control.scrollIntoView({ behavior: "smooth", block: "center" });
          control.focus({ preventScroll: true });
        });
      });
    },
    [isMobile],
  );

  const printRef = useRef<HTMLDivElement>(null);
  // A single owner for `@page`: the margins must describe whichever surface is
  // currently the print root. Two competing hooks would let the loser win.
  usePrintPageStyle(
    // The letter sets its margins as padding on the page element, so `@page`
    // must be zero or the two would stack. The resume relies on `@page`
    // instead, because element padding only applies to the first printed page.
    panel === "cover"
      ? { pageSize: coverLetter.layout.pageSize, margins: 0 }
      : settings,
  );
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle:
      document.contact.name.trim().replace(/\s+/g, "-").toLowerCase() || "resume",
  });

  const openPanel = useCallback((p: Panel) => {
    setPanel((current) => (current === p ? "none" : p));
  }, []);

  /** The additional section's tab uses its user-chosen heading. */
  const tabLabel = (tab: { id: SectionId; labelKey: string }) =>
    tab.id === "additional"
      ? document.additional.heading.trim() || t(tab.labelKey)
      : t(tab.labelKey);

  const isEmpty = !document.contact.name.trim() && !document.summary.trim();

  // The tour itself decides whether this visitor is new (empty resume and no
  // stored tour flag); here we only wait for the store to hydrate.
  const tourEnabled = hydrated;

  const triggerPrint = () => {
    if (isEmpty && !window.confirm("The resume looks empty. Export anyway?")) {
      return;
    }
    handlePrint();
  };

  const exportJsonBackup = () => exportJson(document, settings, coverLetter);

  const sections: { id: EditorSectionId; label: string }[] = [
    { id: "contact", label: "Contact" },
    ...SECTION_TABS.map((tab) => ({ id: tab.id, label: tabLabel(tab) })),
  ];
  const statuses = new Map(sections.map((s) => [s.id, sectionStatus(document, s.id)]));
  const filledCount = sections.filter((s) => statuses.get(s.id)?.filled).length;
  const templateName =
    TEMPLATE_REGISTRY.find((item) => item.id === settings.templateId)?.name ?? "Template";

  const exportItems = (
    <>
      <Menu.Label>Export</Menu.Label>
      <Menu.Item leftSection={<IconFileTypePdf size={16} />} onClick={triggerPrint}>
        Download PDF
      </Menu.Item>
      <Menu.Item leftSection={<IconDownload size={16} />} onClick={exportJsonBackup}>
        JSON backup
      </Menu.Item>
      <Menu.Item
        leftSection={<IconInfoCircle size={16} />}
        onClick={() => setPrintHintOpen(true)}
      >
        Tips for a clean PDF
      </Menu.Item>
    </>
  );

  return (
    <PreviewMeasurementProvider>
      <AppShell
        header={{ height: 60 }}
        padding={0}
        styles={{
          main: { height: "100dvh", display: "flex", flexDirection: "column" },
        }}
      >
        <AppShell.Header data-tour="header" className="rl-app-header">
          <Group
            h="100%"
            px={{ base: "sm", sm: "md" }}
            justify="space-between"
            wrap="nowrap"
            gap="sm"
          >
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <Link href="/" className="rl-brand" aria-label={`${t("common.appName")} home`}>
                <LogoMark />
                <Text component="span" size="md" className="rl-wordmark" visibleFrom="xs">
                  {t("common.appName")}
                </Text>
              </Link>
              <span className="rl-header-divider" aria-hidden />
              <Group gap={2} wrap="nowrap">
                <Tooltip label="Undo (Ctrl/Cmd+Z)" withArrow>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="lg"
                    onClick={undo}
                    disabled={!past.length}
                    aria-label={t("common.undo")}
                  >
                    <IconArrowBackUp size={18} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Redo (Ctrl/Cmd+Shift+Z)" withArrow>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="lg"
                    onClick={redo}
                    disabled={!future.length}
                    aria-label={t("common.redo")}
                  >
                    <IconArrowForwardUp size={18} />
                  </ActionIcon>
                </Tooltip>
              </Group>
              <Box visibleFrom="lg">
                <span className="rl-save-status">
                  <span className="rl-save-status-dot" aria-hidden />
                  Saved in this browser
                </span>
              </Box>
            </Group>

            {isMobile ? (
              <Group gap={6} wrap="nowrap">
                <ScorePill onClick={() => openPanel("ats")} />
                <Menu position="bottom-end" withinPortal width={230}>
                  <Menu.Target>
                    <ActionIcon
                      variant="default"
                      size="lg"
                      aria-label="More actions"
                      data-tour="template"
                    >
                      <IconDotsVertical size={18} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Label>Tools</Menu.Label>
                    {TOOLS.map((tool) => {
                      const disabled = tool.id === "ai" && !aiEnabled;
                      return (
                        <Menu.Item
                          key={tool.id}
                          leftSection={<tool.icon size={16} />}
                          onClick={() => openPanel(tool.id)}
                          disabled={disabled}
                          rightSection={
                            disabled ? (
                              <Text size="xs" c="dimmed">
                                Coming soon
                              </Text>
                            ) : null
                          }
                        >
                          {tool.id === "ai" ? "AI assistant" : tool.label}
                        </Menu.Item>
                      );
                    })}
                    <Menu.Divider />
                    {exportItems}
                    <Menu.Divider />
                    <ColorSchemeMenuItem />
                  </Menu.Dropdown>
                </Menu>
              </Group>
            ) : (
              <Group gap="xs" wrap="nowrap">
                <ScorePill onClick={() => openPanel("ats")} />
                <span className="rl-header-divider" aria-hidden />
                <Group gap={2} wrap="nowrap" component="nav" aria-label="Editor tools">
                  {TOOLS.map((tool) => {
                    const disabled = tool.id === "ai" && !aiEnabled;
                    const active = panel === tool.id;
                    const button = (
                      <Button
                        variant="subtle"
                        color="gray"
                        size="sm"
                        px={10}
                        className="rl-tool-btn"
                        data-active={active || undefined}
                        data-tour={tool.tour}
                        leftSection={<tool.icon size={17} />}
                        disabled={disabled}
                        aria-label={tool.label}
                        aria-pressed={active}
                        onClick={() => openPanel(tool.id)}
                        styles={{ section: { marginInlineEnd: 0 } }}
                      >
                        <Box component="span" visibleFrom="lg" ml={8}>
                          {tool.label}
                        </Box>
                      </Button>
                    );
                    return (
                      <Tooltip
                        key={tool.id}
                        label={disabled ? "AI features are coming soon" : tool.label}
                        withArrow
                        events={{ hover: true, focus: true, touch: true }}
                      >
                        {disabled ? <span>{button}</span> : button}
                      </Tooltip>
                    );
                  })}
                </Group>
                <span className="rl-header-divider" aria-hidden />
                <ColorSchemeToggle />
                <Menu position="bottom-end" withinPortal width={230}>
                  <Menu.Target>
                    <Button
                      size="sm"
                      leftSection={<IconDownload size={16} />}
                      rightSection={<IconChevronDown size={14} />}
                    >
                      Export
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>{exportItems}</Menu.Dropdown>
                </Menu>
              </Group>
            )}
          </Group>
        </AppShell.Header>

        <AppShell.Main>
          {importedAt && (
            <div className="rl-import-banner" role="status">
              <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
                <IconAlertTriangle
                  size={16}
                  color="var(--mantine-color-yellow-7)"
                  aria-hidden
                  style={{ flexShrink: 0 }}
                />
                <Text size="sm">
                  Imported content detected. Review each section before exporting.
                </Text>
              </Group>
              <Button
                variant="subtle"
                size="compact-sm"
                color="gray"
                onClick={() => useResumeStore.setState({ importedAt: null })}
              >
                Dismiss
              </Button>
            </div>
          )}

          {/* Mobile toggle */}
          <Box
            hiddenFrom="md"
            px="sm"
            py={8}
            data-tour="mobile-tabs"
            style={{
              background: "var(--color-surface)",
              borderBottom: "1px solid var(--color-border)",
            }}
          >
            <SegmentedControl
              fullWidth
              size="sm"
              value={mobileTab}
              onChange={(v) => setMobileTab(v as MobileTab)}
              data={[
                { value: "form", label: "Edit" },
                { value: "preview", label: "Preview" },
              ]}
              aria-label="Switch between editing and preview"
            />
          </Box>

          {/* Split pane */}
          <div className="editor-split">
            {/* Left: form */}
            <section
              className={`editor-form-pane${mobileTab === "form" ? "" : " editor-pane-hidden-mobile"}`}
              data-tour="form"
              aria-label="Resume content"
            >
              <div className="rl-pane-header">
                <Stack gap={0}>
                  <Text component="h1" className="rl-pane-title">
                    Resume content
                  </Text>
                  <Text size="xs" c="dimmed">
                    {filledCount} of {sections.length} sections filled
                  </Text>
                </Stack>
                <Progress
                  className="rl-progress-track"
                  value={(filledCount / sections.length) * 100}
                  size="sm"
                  aria-label={`${filledCount} of ${sections.length} sections filled`}
                />
              </div>
              <ScrollArea style={{ flex: 1 }} px={{ base: "sm", sm: "md" }} py="md" type="auto">
                <Accordion
                  value={openSection}
                  onChange={setOpenSection}
                  variant="unstyled"
                  chevronPosition="right"
                  classNames={{
                    item: "rl-section-item",
                    control: "rl-section-control",
                    content: "rl-section-content",
                  }}
                  pb="xl"
                >
                  {sections.map((section) => {
                    const SectionIcon = SECTION_ICONS[section.id];
                    const status = statuses.get(section.id);
                    const hidden =
                      section.id !== "contact" &&
                      document.sectionVisibility[section.id] === false;
                    return (
                      <Accordion.Item key={section.id} value={section.id}>
                        <Accordion.Control
                          aria-label={`${section.label} section`}
                          ref={(element) => {
                            if (element) accordionRefs.current.set(section.id, element);
                            else accordionRefs.current.delete(section.id);
                          }}
                        >
                          <Group gap="sm" wrap="nowrap">
                            <span
                              className="rl-section-icon"
                              data-filled={status?.filled || undefined}
                              aria-hidden
                            >
                              <SectionIcon size={18} />
                            </span>
                            <Stack gap={1} style={{ flex: 1, minWidth: 0 }}>
                              <Group gap={6} wrap="nowrap">
                                <Text component="span" className="rl-section-title" truncate>
                                  {section.label}
                                </Text>
                                {status?.filled && (
                                  <IconCircleCheck
                                    size={15}
                                    className="rl-section-check"
                                    aria-hidden
                                  />
                                )}
                                {hidden && (
                                  <Badge size="xs" variant="light" color="gray">
                                    Hidden
                                  </Badge>
                                )}
                              </Group>
                              <Text component="span" className="rl-section-meta" truncate>
                                {status?.summary}
                              </Text>
                            </Stack>
                          </Group>
                        </Accordion.Control>
                        <Accordion.Panel>
                          {section.id === "contact" ? (
                            <ContactForm />
                          ) : (
                            <SectionForms section={section.id} />
                          )}
                        </Accordion.Panel>
                      </Accordion.Item>
                    );
                  })}
                </Accordion>
              </ScrollArea>
            </section>

            {/* Right: preview */}
            <section
              data-tour="preview"
              className={`editor-preview-pane${mobileTab === "preview" ? "" : " editor-pane-hidden-mobile"}`}
              aria-label="Live resume preview"
            >
              <div className="rl-pane-header">
                <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
                  <IconEye
                    size={16}
                    color="var(--color-text-muted)"
                    aria-hidden
                    style={{ flexShrink: 0 }}
                  />
                  <Text component="h2" className="rl-pane-title">
                    Preview
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {templateName} · {settings.pageSize}
                  </Text>
                </Group>
                <Group gap="xs" wrap="nowrap">
                  <Box visibleFrom="sm">
                    <PageFitBadge />
                  </Box>
                  <Button
                    variant="default"
                    size="compact-sm"
                    leftSection={<IconPalette size={14} />}
                    onClick={() => openPanel("template")}
                  >
                    Design
                  </Button>
                </Group>
              </div>
              <div className="rl-preview-stage">
                <PreviewScaler padding={isMobile ? 12 : 28}>
                  <PreviewBreakDocument innerRef={printRef} />
                </PreviewScaler>
              </div>
            </section>
          </div>

          {/* Drawer panels */}
          {PANEL_IDS.map((id) => {
            const meta = PANEL_META[id];
            return (
              <Drawer
                key={id}
                opened={panel === id}
                onClose={() => setPanel("none")}
                title={
                  <PanelTitle
                    icon={meta.icon}
                    title={meta.title}
                    description={meta.description}
                  />
                }
                position="right"
                size={isMobile ? "100%" : id === "cover" ? "lg" : "md"}
                padding="lg"
              >
                {id === "template" && <TemplatePanel />}
                {id === "ats" && <AtsPanel onJumpToSection={jumpToSection} />}
                {id === "ai" && <AiPanel />}
                {id === "import" && <ImportPanel />}
                {id === "cover" && <CoverLetterPanel onJumpToSection={jumpToSection} />}
              </Drawer>
            );
          })}
          <Modal
            opened={printHintOpen}
            onClose={() => setPrintHintOpen(false)}
            title={
              <PanelTitle
                icon={IconFileTypePdf}
                title="Getting a clean PDF"
                description="One browser setting to change"
              />
            }
            centered
            size="lg"
          >
            <Stack gap="sm">
              <Text size="sm">
                The browser adds its own header and footer when printing: the date,
                the page title, the site URL and the page number. Those lines are
                drawn outside the page, in the margin area, so a stylesheet cannot
                remove them.
              </Text>
              <Text size="sm">
                In the print dialog, open <strong>More settings</strong> and clear{" "}
                <strong>Headers and footers</strong>. Choose <strong>Save as PDF</strong> as
                the destination, and set margins to <strong>None</strong> or{" "}
                <strong>Default</strong>, because the resume supplies its own margins.
              </Text>
              <Alert color="brand" variant="light" icon={<IconInfoCircle size={16} />}>
                Your page breaks, margins and page count are already correct. This
                setting only affects the browser&apos;s extra text around the page.
              </Alert>
              <Group justify="flex-end" mt="xs">
                <Button
                  leftSection={<IconFileTypePdf size={16} />}
                  onClick={() => {
                    setPrintHintOpen(false);
                    triggerPrint();
                  }}
                >
                  Download PDF
                </Button>
              </Group>
            </Stack>
          </Modal>
          <EditorTour
            enabled={tourEnabled}
            isEmpty={isEmpty}
            isMobile={isMobile}
            onBeforeStart={() => setMobileTab("form")}
          />
        </AppShell.Main>
      </AppShell>
    </PreviewMeasurementProvider>
  );
}
