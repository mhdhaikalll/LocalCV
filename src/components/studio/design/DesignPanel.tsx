"use client";

import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { IconArrowDown, IconArrowUp, IconCircleCheckFilled } from "@tabler/icons-react";
import { setLanguage } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type {
  ContactKey,
  Design,
  EntryStyle,
  Language,
  PointStyle,
  Section,
  SectionStyle,
} from "@/lib/model";
import {
  chooseTemplate,
  entryStyle,
  headerStyle,
  headerTemplateStyle,
  inheritedSectionStyle,
  pointStyle,
  regionOf,
  sectionStyle,
  specOf,
  TEMPLATE_LIST,
  type EntryTokens,
  type SectionTokens,
} from "@/lib/render";
import { FONT_STACKS } from "@/lib/render/fonts";
import { setUi, showPane, useStudioUi, type DesignScope } from "../studio-ui";
import { act, usePlacement, useProfile, useResume, useSection, useSectionTitle } from "../workspace";
import { Amount, Choice, Colour, Toggle } from "./controls";

const percent = (value: number) => `${Math.round(value * 100)}%`;
const points = (value: number) => `${value} pt`;

const BULLETS = [
  ["disc", "Round"],
  ["dash", "Dash"],
  ["square", "Square"],
  ["number", "Numbered"],
  ["none", "No bullet"],
] as const;

// ---- Whole resume ----

function setDesign(patch: Partial<Design>, merge?: string) {
  act((ws, resumeId) => model.updateDesign(ws, resumeId, patch), merge && `design:${merge}`);
}

function TemplatePicker({ current }: { current: string }) {
  return (
    <SimpleGrid cols={2} spacing="xs" role="group" aria-label="Template">
      {TEMPLATE_LIST.map((spec) => (
        <UnstyledButton
          key={spec.id}
          className="choice-card"
          data-active={spec.id === current || undefined}
          aria-pressed={spec.id === current}
          onClick={() => act((ws, resumeId) => chooseTemplate(ws, resumeId, spec.id))}
        >
          <Group justify="space-between" gap={4} wrap="nowrap" align="flex-start">
            <Text className="choice-card-name">{spec.name}</Text>
            {spec.id === current ? (
              <IconCircleCheckFilled
                size={16}
                aria-hidden
                style={{ color: "var(--color-primary)", flexShrink: 0 }}
              />
            ) : null}
          </Group>
          <Text size="xs" c="dimmed" mt={2}>
            {spec.description}
          </Text>
          <Group gap={4} mt={8}>
            {spec.side ? (
              <Badge size="xs" variant="light" color="gray">
                2 columns
              </Badge>
            ) : null}
            {spec.header.photo ? (
              <Badge size="xs" variant="light" color="brand">
                Photo
              </Badge>
            ) : null}
          </Group>
        </UnstyledButton>
      ))}
    </SimpleGrid>
  );
}

function ResumeControls() {
  const design = useResume((resume) => resume.design);
  const language = useResume((resume) => resume.language);
  const spec = specOf(design);
  const fonts = Object.keys(FONT_STACKS);
  return (
    <Stack gap="md">
      <TemplatePicker current={design.templateId} />
      <Text size="xs" c="dimmed">
        {spec.parseSafety === "high"
          ? "One column of plain text, which application systems read reliably."
          : "Two columns. Some application systems mix up the order, so use a one-column template when you apply through a portal."}
      </Text>
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
        <Select
          label="Text font"
          allowDeselect={false}
          data={fonts}
          value={design.fontFamily}
          onChange={(value) => value && setDesign({ fontFamily: value })}
        />
        <Select
          label="Name and heading font"
          allowDeselect={false}
          data={[{ value: "", label: "Same as text" }, ...fonts.map((font) => ({ value: font, label: font }))]}
          value={design.headingFont ?? ""}
          onChange={(value) => setDesign({ headingFont: value || undefined })}
        />
        <Amount
          label="Text size"
          own={undefined}
          inherited={design.fontSize}
          min={8}
          max={14}
          step={0.5}
          format={points}
          onChange={(fontSize) => setDesign({ fontSize }, "size")}
        />
        <Amount
          label="Line height"
          own={undefined}
          inherited={design.lineHeight}
          min={1}
          max={1.8}
          step={0.05}
          format={(value) => value.toFixed(2)}
          onChange={(lineHeight) => setDesign({ lineHeight }, "line-height")}
        />
        <Amount
          label="Side margins"
          own={undefined}
          inherited={design.margins}
          min={12}
          max={72}
          step={1}
          format={points}
          onChange={(margins) =>
            // Only the sides, so top and bottom keep what they had.
            setDesign({ margins, marginY: design.marginY ?? design.margins }, "margins")
          }
        />
        <Amount
          label="Top and bottom margins"
          own={undefined}
          inherited={design.marginY ?? design.margins}
          min={12}
          max={72}
          step={1}
          format={points}
          onChange={(marginY) => setDesign({ marginY }, "margin-y")}
        />
        <Colour
          label="Heading colour"
          value={design.primaryColor}
          onChange={(primaryColor) => setDesign({ primaryColor }, "primary")}
        />
        <Colour
          label="Accent colour"
          value={design.accentColor}
          onChange={(accentColor) => setDesign({ accentColor }, "accent")}
        />
        <Select
          label="Spacing"
          allowDeselect={false}
          data={[
            { value: "compact", label: "Compact" },
            { value: "normal", label: "Normal" },
            { value: "spacious", label: "Spacious" },
          ]}
          value={design.spacing}
          onChange={(value) => value && setDesign({ spacing: value as Design["spacing"] })}
        />
        <Select
          label="Paper"
          allowDeselect={false}
          data={["A4", "Letter"]}
          value={design.pageSize}
          onChange={(value) => value && setDesign({ pageSize: value as Design["pageSize"] })}
        />
        <Select
          label="Dates"
          allowDeselect={false}
          data={[
            { value: "as-typed", label: "As typed" },
            { value: "month-year", label: language === "ms" ? "Mac 2021" : "Mar 2021" },
            { value: "numeric", label: "03/2021" },
            { value: "year", label: "2021" },
          ]}
          value={design.dateFormat}
          onChange={(value) => value && setDesign({ dateFormat: value as Design["dateFormat"] })}
        />
        <Select
          label="Language of headings"
          allowDeselect={false}
          data={[
            { value: "en", label: "English" },
            { value: "ms", label: "Bahasa Malaysia" },
          ]}
          value={language}
          onChange={(value) =>
            value && act((ws, resumeId) => setLanguage(ws, resumeId, value as Language))
          }
        />
      </SimpleGrid>
      {language === "ms" ? (
        <Text size="xs" c="dimmed">
          Changes the headings and labels ResumeLah prints, not what you wrote. For Malay month
          names, set Dates to “Mac 2021”.
        </Text>
      ) : null}
    </Stack>
  );
}

// ---- Header ----

const CONTACT_LABELS: Record<ContactKey, string> = {
  location: "Location",
  phone: "Phone",
  email: "Email",
  website: "Website",
  linkedin: "LinkedIn",
  github: "GitHub",
};

function HeaderControls() {
  const design = useResume((resume) => resume.design);
  const own = design.header;
  const inherited = headerTemplateStyle(design);
  const { contact } = headerStyle(design);
  const set = (patch: Partial<model.HeaderStyle>) =>
    act((ws, resumeId) => model.updateHeaderStyle(ws, resumeId, patch));
  const all = [...contact, ...model.CONTACT_KEYS.filter((key) => !contact.includes(key))];

  const move = (key: ContactKey, direction: 1 | -1) => {
    const next = [...contact];
    const index = next.indexOf(key);
    next.splice(index, 1);
    next.splice(index + direction, 0, key);
    set({ contact: next });
  };

  return (
    <Stack gap="md">
      <Choice
        label="Alignment"
        own={own.align}
        inherited={inherited.align}
        options={[
          ["left", "Left"],
          ["center", "Centre"],
          ["right", "Right"],
        ]}
        onChange={(align) => set({ align })}
      />
      <div className="rl-control">
        <div className="rl-control-head">
          <Text component="span" size="sm" fw={600} id="rl-contact-order">
            Contact details
          </Text>
          {own.contact ? (
            <button
              type="button"
              className="rl-text-button"
              aria-label="Reset contact details to inherited"
              onClick={() => set({ contact: undefined })}
            >
              Reset to inherited
            </button>
          ) : null}
        </div>
        <ul className="rl-contact-order" aria-labelledby="rl-contact-order">
          {all.map((key) => {
            const index = contact.indexOf(key);
            const label = CONTACT_LABELS[key];
            return (
              <li key={key}>
                <Checkbox
                  label={label}
                  checked={index !== -1}
                  onChange={(event) =>
                    set({
                      contact: event.currentTarget.checked
                        ? [...contact, key]
                        : contact.filter((other) => other !== key),
                    })
                  }
                />
                <Group gap={0} wrap="nowrap">
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    className="rl-touch"
                    aria-label={`Move ${label} earlier`}
                    disabled={index < 1}
                    onClick={() => move(key, -1)}
                  >
                    <IconArrowUp size={15} />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    className="rl-touch"
                    aria-label={`Move ${label} later`}
                    disabled={index === -1 || index === contact.length - 1}
                    onClick={() => move(key, 1)}
                  >
                    <IconArrowDown size={15} />
                  </ActionIcon>
                </Group>
              </li>
            );
          })}
        </ul>
      </div>
      <Choice
        label="Between details"
        own={own.separator}
        inherited={inherited.separator}
        options={[
          ["bar", "Bar  |"],
          ["dot", "Dot  ·"],
          ["comma", "Comma  ,"],
          ["space", "Space"],
        ]}
        onChange={(separator) => set({ separator })}
      />
      <Toggle label="Icons" own={own.icons} inherited={inherited.icons} onChange={(icons) => set({ icons })} />
      <Toggle
        label="Headline under the name"
        own={own.headline}
        inherited={inherited.headline}
        onChange={(headline) => set({ headline })}
      />
      {specOf(design).header.photo ? (
        <Toggle label="Photo" own={own.photo} inherited={inherited.photo} onChange={(photo) => set({ photo })} />
      ) : null}
    </Stack>
  );
}

// ---- Sections, entries and points ----

interface LayerProps<Style, Tokens> {
  own: Style;
  inherited: Tokens;
  onChange: (patch: Style, merge?: string) => void;
}

function EntryLayoutControls({ own, inherited, onChange }: LayerProps<EntryStyle, EntryTokens>) {
  return (
    <>
      <Choice
        label="First line"
        own={own.order}
        inherited={inherited.order}
        options={[
          ["organisation", "Organisation first"],
          ["role", "Role first"],
        ]}
        onChange={(order) => onChange({ order })}
      />
      <Choice
        label="Dates"
        own={own.dates}
        inherited={inherited.dates}
        options={[
          ["right", "On the right"],
          ["inline", "After the first line"],
          ["below", "On their own line"],
        ]}
        onChange={(dates) => onChange({ dates })}
      />
      <Choice
        label="Details such as CGPA"
        own={own.fields}
        inherited={inherited.fields}
        options={[
          ["inline", "On one line"],
          ["lines", "One per line"],
        ]}
        onChange={(fields) => onChange({ fields })}
      />
      <Toggle
        label="Show location"
        own={own.location}
        inherited={inherited.location}
        onChange={(location) => onChange({ location })}
      />
    </>
  );
}

function TextControls({ own, inherited, onChange }: LayerProps<EntryStyle, EntryTokens>) {
  return (
    <>
      <Amount
        label="Text size"
        own={own.textSize}
        inherited={inherited.textSize}
        min={0.8}
        max={1.3}
        step={0.05}
        format={percent}
        onChange={(textSize) => onChange({ textSize }, "text-size")}
      />
      <Amount
        label="Spacing"
        own={own.spacing}
        inherited={inherited.spacing}
        min={0.4}
        max={2}
        step={0.1}
        format={percent}
        onChange={(spacing) => onChange({ spacing }, "spacing")}
      />
      <Choice
        label="Text alignment"
        own={own.align}
        inherited={inherited.align}
        options={[
          ["left", "Left"],
          ["justify", "Justified"],
        ]}
        onChange={(align) => onChange({ align })}
      />
    </>
  );
}

function PageControls({
  own,
  inherited,
  what,
  onChange,
}: LayerProps<EntryStyle, EntryTokens> & { what: string }) {
  return (
    <>
      <Toggle
        label="Start on a new page"
        own={own.startOnNewPage}
        inherited={inherited.startOnNewPage}
        onChange={(startOnNewPage) => onChange({ startOnNewPage })}
      />
      <Toggle
        label={`Keep the ${what} on one page`}
        own={own.keepTogether}
        inherited={inherited.keepTogether}
        onChange={(keepTogether) => onChange({ keepTogether })}
      />
    </>
  );
}

function SectionControls({
  own,
  inherited,
  section,
  onChange,
}: LayerProps<SectionStyle, SectionTokens> & {
  /** Absent when styling every section at once. */
  section?: Section;
}) {
  const kind = section?.kind;
  return (
    <Stack gap="md">
      <Text className="rl-panel-label">Heading</Text>
      <Toggle
        label="Show heading"
        own={own.heading}
        inherited={inherited.heading}
        onChange={(heading) => onChange({ heading })}
      />
      <Amount
        label="Heading size"
        own={own.headingSize}
        inherited={inherited.headingSize}
        min={0.8}
        max={1.8}
        step={0.05}
        format={percent}
        onChange={(headingSize) => onChange({ headingSize }, "heading-size")}
      />
      <Choice
        label="Heading letters"
        own={own.headingCase}
        inherited={inherited.headingCase}
        options={[
          ["as-typed", "As typed"],
          ["upper", "Capitals"],
        ]}
        onChange={(headingCase) => onChange({ headingCase })}
      />
      <Choice
        label="Line under heading"
        own={own.headingRule}
        inherited={inherited.headingRule}
        options={[
          ["none", "None"],
          ["thin", "Thin"],
          ["accent", "Accent colour"],
        ]}
        onChange={(headingRule) => onChange({ headingRule })}
      />
      <Text className="rl-panel-label">Text</Text>
      <TextControls own={own} inherited={inherited} onChange={onChange} />
      {!kind || kind === "entries" ? (
        <>
          <Choice
            label="Bullets"
            own={own.bullet}
            inherited={inherited.bullet}
            options={BULLETS}
            onChange={(bullet) => onChange({ bullet })}
          />
          <Text className="rl-panel-label">Entries</Text>
          <EntryLayoutControls own={own} inherited={inherited} onChange={onChange} />
        </>
      ) : null}
      {!kind || kind === "skills" ? (
        <Choice
          label="Skills layout"
          own={own.skillsLayout}
          inherited={inherited.skillsLayout}
          options={[
            ["lines", "One line per group"],
            ["inline", "One list, no groups"],
            ["columns-2", "Two columns"],
            ["columns-3", "Three columns"],
          ]}
          onChange={(skillsLayout) => onChange({ skillsLayout })}
        />
      ) : null}
      {section ? (
        <>
          <Text className="rl-panel-label">Page</Text>
          <PageControls own={own} inherited={inherited} what="section" onChange={onChange} />
        </>
      ) : null}
    </Stack>
  );
}

function PointControls({
  own,
  entry,
  onChange,
}: {
  own: PointStyle;
  entry: EntryTokens;
  onChange: (patch: PointStyle) => void;
}) {
  const inherited = pointStyle(entry, undefined);
  return (
    <Stack gap="md">
      <Choice
        label="Bullet"
        own={own.bullet}
        inherited={inherited.bullet}
        options={BULLETS}
        onChange={(bullet) => onChange({ bullet })}
      />
      <Toggle
        label="Emphasise"
        own={own.strong}
        inherited={inherited.strong}
        onChange={(strong) => onChange({ strong })}
      />
      <Toggle
        label="Keep with the next point"
        own={own.keepWithNext}
        inherited={inherited.keepWithNext}
        onChange={(keepWithNext) => onChange({ keepWithNext })}
      />
    </Stack>
  );
}

function ColumnControl({ sectionId }: { sectionId: string }) {
  const region = usePlacement(sectionId)?.region ?? "main";
  return (
    <Select
      label="Column"
      allowDeselect={false}
      data={[
        { value: "main", label: "Main" },
        { value: "side", label: "Side" },
      ]}
      value={region}
      onChange={(value) =>
        value &&
        act((ws, resumeId) =>
          model.updatePlacement(ws, resumeId, sectionId, { region: value as "main" | "side" }),
        )
      }
    />
  );
}

function AllSectionsControls() {
  const design = useResume((resume) => resume.design);
  return (
    <SectionControls
      own={design.allSections}
      inherited={inheritedSectionStyle({ ...design, allSections: {} })}
      onChange={(patch, merge) =>
        act(
          (ws, resumeId) => model.updateSectionStyle(ws, resumeId, null, patch),
          merge && `all:${merge}`,
        )
      }
    />
  );
}

function TargetControls({ section }: { section: Section }) {
  const target = useStudioUi((state) => state.target);
  const design = useResume((resume) => resume.design);
  const region = regionOf(design, usePlacement(section.id)?.region ?? "main");
  const style = sectionStyle(design, section.id, region);
  const entry =
    section.kind === "entries"
      ? section.items.find((item) => item.id === target.itemId)
      : undefined;
  const point = entry?.points.find((item) => item.id === target.pointId);

  if (entry && point) {
    return (
      <PointControls
        own={design.points[point.id] ?? {}}
        entry={entryStyle(style, design.entries[entry.id])}
        onChange={(patch) =>
          act((ws, resumeId) => model.updatePointStyle(ws, resumeId, point.id, patch))
        }
      />
    );
  }
  if (entry) {
    const props = {
      own: design.entries[entry.id] ?? {},
      inherited: entryStyle(style, undefined),
      onChange: (patch: EntryStyle, merge?: string) =>
        act(
          (ws, resumeId) => model.updateEntryStyle(ws, resumeId, entry.id, patch),
          merge && `${entry.id}:${merge}`,
        ),
    };
    return (
      <Stack gap="md">
        <EntryLayoutControls {...props} />
        <Choice
          label="Bullets"
          own={props.own.bullet}
          inherited={props.inherited.bullet}
          options={BULLETS}
          onChange={(bullet) => props.onChange({ bullet })}
        />
        <TextControls {...props} />
        <PageControls {...props} what="entry" />
      </Stack>
    );
  }
  return (
    <Stack gap="md">
      {specOf(design).side ? <ColumnControl sectionId={section.id} /> : null}
      <SectionControls
        section={section}
        own={design.sections[section.id] ?? {}}
        inherited={inheritedSectionStyle(design, region)}
        onChange={(patch, merge) =>
          act(
            (ws, resumeId) => model.updateSectionStyle(ws, resumeId, section.id, patch),
            merge && `${section.id}:${merge}`,
          )
        }
      />
    </Stack>
  );
}

/** Where the controls apply: everything, or one section, entry or point. */
function ScopePicker({ scope, section }: { scope: DesignScope; section?: Section }) {
  const target = useStudioUi((state) => state.target);
  const profile = useProfile((current) => current);
  const layout = useResume((resume) => resume.layout);
  const title = useSectionTitle(section?.id ?? "");
  const titles = new Map(profile.sections.map((item) => [item.id, item.title]));
  const entry =
    section?.kind === "entries"
      ? section.items.find((item) => item.id === target.itemId)
      : undefined;
  const point = entry?.points.find((item) => item.id === target.pointId);
  const entryName = entry
    ? entry.organisation.trim() || model.toPlain(entry.title).trim() || "Entry"
    : "";

  return (
    <Stack gap={6}>
      <Select
        label="Style"
        allowDeselect={false}
        data={[
          {
            group: "Everything",
            items: [
              { value: "resume", label: "Whole resume" },
              { value: "header", label: "Header and contact" },
              { value: "all", label: "All sections" },
            ],
          },
          {
            group: "One section",
            items: layout.map((placement) => ({
              value: placement.sectionId,
              label:
                (placement.title ?? titles.get(placement.sectionId) ?? "").trim() || "Untitled section",
            })),
          },
        ]}
        value={scope === "target" ? (section?.id ?? "resume") : scope}
        onChange={(value) => {
          if (!value) return;
          if (value === "resume" || value === "header" || value === "all") setUi({ scope: value });
          else setUi({ scope: "target", target: { sectionId: value } });
        }}
      />
      {scope === "target" && section && entry ? (
        <Text size="xs" c="dimmed">
          <button
            type="button"
            className="rl-text-button"
            onClick={() => setUi({ target: { sectionId: section.id } })}
          >
            {title}
          </button>
          {" › "}
          {point ? (
            <>
              <button
                type="button"
                className="rl-text-button"
                onClick={() => setUi({ target: { sectionId: section.id, itemId: entry.id } })}
              >
                {entryName}
              </button>
              {" › this point only"}
            </>
          ) : (
            `${entryName} only`
          )}
        </Text>
      ) : null}
    </Stack>
  );
}

export function DesignPanel() {
  const chosen = useStudioUi((state) => state.scope);
  const sectionId = useStudioUi((state) => state.target.sectionId);
  const section = useSection(sectionId);
  const scope: DesignScope = chosen === "target" && !section ? "resume" : chosen;

  return (
    <>
      <div className="rl-section-bar rl-scope-bar">
        <ScopePicker scope={scope} section={section} />
      </div>
      <div className="rl-section-body">
        {scope === "resume" ? <ResumeControls /> : null}
        {scope === "header" ? <HeaderControls /> : null}
        {scope === "all" ? <AllSectionsControls /> : null}
        {scope === "target" && section ? (
          <>
            <TargetControls key={section.id} section={section} />
            <Button
              variant="subtle"
              size="compact-sm"
              mt="md"
              className="rl-touch-row"
              onClick={() => showPane("write")}
            >
              Edit the text
            </Button>
          </>
        ) : null}
      </div>
    </>
  );
}
