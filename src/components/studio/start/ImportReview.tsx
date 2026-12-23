"use client";

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Alert, Button, Group, Modal, Select, Stack, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconAlertTriangle } from "@tabler/icons-react";
import { readEntries, type ReadEntry } from "@/lib/import/entries";
import { workspaceFromFound } from "@/lib/import/import-file";
import { KIND_OF_ROLE, readSection, type FoundSection } from "@/lib/import/recognise";
import { formatDate, toPlain, type DateValue, type Entry, type SectionRole } from "@/lib/model";
import { announce, setUi, useStudioUi, type Review } from "../studio-ui";
import { openImported } from "./begin";

const ROLE_LABELS: Record<SectionRole, string> = {
  summary: "Summary",
  achievements: "Key achievements",
  experience: "Work experience",
  engagements: "Client engagements",
  education: "Education",
  projects: "Projects",
  skills: "Skills",
  systems: "Systems",
  certifications: "Certifications",
  activities: "Activities",
  awards: "Awards",
  languages: "Languages",
  interests: "Interests",
  references: "References",
  custom: "Something else",
};
const ROLES = [
  ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
  { value: "skip", label: "Leave out" },
];

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const dateText = (date: DateValue | undefined) => (date ? formatDate(date, "as-typed") : "");

function datesOf(entry: Entry): string {
  return [dateText(entry.start), entry.current ? "Present" : dateText(entry.end)].filter(Boolean).join(" – ");
}

/** What is worth a second look in a job or course. */
function missing(entry: Entry, role: FoundSection["role"]): string {
  if (role !== "experience" && role !== "education") return "";
  const [title, holder] = role === "education" ? ["course", "school"] : ["job title", "employer"];
  const list = [
    ...(toPlain(entry.title).trim() ? [] : [title]),
    ...(entry.organisation.trim() ? [] : [holder]),
    ...(entry.start || entry.end || entry.current ? [] : ["dates"]),
  ];
  return list.length ? `No ${list.join(" or ")} found` : "";
}

const rowId = (section: FoundSection, from: number) => `rl-found-${section.id}-${from}`;

function EntryRow({
  section,
  read,
  first,
  onStarts,
  onSwap,
}: {
  section: FoundSection;
  read: ReadEntry;
  first: boolean;
  onStarts: (change: (starts: Set<number>) => void, focus: number, said: string) => void;
  onSwap: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { entry, from, to } = read;
  const title = toPlain(entry.title).trim();
  const name = title || entry.organisation || "Entry without a name";
  const note = missing(entry, section.role);
  const facts = [entry.organisation, datesOf(entry), entry.location, ...entry.fields.map(({ label, value }) => `${label}: ${value}`)];
  const lines = section.blocks.slice(from, to);
  const swap =
    section.role === "experience" ? "Swap job and employer" : section.role === "education" ? "Swap course and school" : "Swap the two names";
  return (
    <li id={rowId(section, from)} tabIndex={-1} className="rl-found-entry">
      <Text size="sm" fw={600}>
        {name}
      </Text>
      <Text size="sm" c="dimmed">
        {[...(title ? facts : facts.slice(1)).filter(Boolean), ...(entry.points.length ? [plural(entry.points.length, "point")] : [])].join(" · ")}
      </Text>
      {note ? (
        <Text size="sm" className="rl-found-note">
          <IconAlertTriangle size={14} aria-hidden /> {note}
        </Text>
      ) : null}
      <Group gap={6} mt={4}>
        {title || entry.organisation ? (
          <Button size="xs" variant="default" className="rl-found-action" aria-label={`${swap}: ${name}`} onClick={onSwap}>
            {swap}
          </Button>
        ) : null}
        {first ? null : (
          <Button
            size="xs"
            variant="default"
            className="rl-found-action"
            aria-label={`Join to the one above: ${name}`}
            onClick={() => onStarts((starts) => starts.delete(from), from, "Joined to the one above")}
          >
            Join to the one above
          </Button>
        )}
        {lines.length > 1 ? (
          <Button size="xs" variant="subtle" className="rl-found-action" aria-expanded={open} aria-label={`Lines of ${name}`} onClick={() => setOpen(!open)}>
            {open ? "Hide lines" : plural(lines.length, "line")}
          </Button>
        ) : null}
      </Group>
      {open ? (
        <ol className="rl-found-lines">
          {lines.map((block, i) => (
            <li key={i}>
              <Text size="sm" component="span">
                {block.text.replace(/\t/g, "  ")}
              </Text>
              {i > 0 ? (
                <Button
                  size="xs"
                  variant="subtle"
                  className="rl-found-action"
                  aria-label={`Start a new entry at: ${block.text.slice(0, 60)}`}
                  onClick={() => onStarts((starts) => starts.add(from + i), from + i, "New entry started")}
                >
                  New entry from here
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** What a section without entries will hold, in a few lines. */
function Plain({ section }: { section: FoundSection }) {
  const lines = useMemo(() => {
    const read = readSection(section);
    switch (read?.kind) {
      case "text":
        return read.items.map(({ text }) => toPlain(text));
      case "skills":
        return read.items.map(({ title, skills }) => [title, skills.map(({ text }) => text).join(", ")].filter(Boolean).join(": "));
      case "credentials":
        return read.items.map(({ name, issuer, date, note }) => [name, issuer, dateText(date), note].filter(Boolean).join(" · "));
      case "list":
        return [read.items.map(({ text }) => text).join(", ")];
      case "references":
        return read.items.map(({ name, role, company, email, phone }) => [name, role, company, email, phone].filter(Boolean).join(" · "));
      default:
        return [];
    }
  }, [section]);
  return (
    <ul className="rl-found-plain">
      {lines.map((line, i) => (
        <Text key={i} component="li" size="sm">
          {line}
        </Text>
      ))}
    </ul>
  );
}

function Section({ section, onChange }: { section: FoundSection; onChange: (next: FoundSection) => void }) {
  const entries = useMemo(
    () =>
      section.role !== "skip" && section.role !== "contact" && KIND_OF_ROLE[section.role] === "entries"
        ? readEntries(section.blocks, section.role, section)
        : null,
    [section],
  );
  const changeStarts = (change: (starts: Set<number>) => void, focus: number, said: string) => {
    const starts = new Set(entries!.map(({ from }) => from));
    change(starts);
    const list = [...starts].sort((a, b) => a - b);
    flushSync(() => onChange({ ...section, starts: list }));
    // The button that was pressed may be gone, so keep the place in the list.
    document.getElementById(rowId(section, list.findLast((from) => from <= focus) ?? 0))?.focus();
    announce(said);
  };
  return (
    <section className="rl-found" aria-label={section.title}>
      <div className="rl-found-head">
        <div>
          <Title order={3} size="h5">
            {section.title}
          </Title>
          <Text size="xs" c="dimmed">
            {entries ? plural(entries.length, "entry", "entries") : section.role === "skip" ? "Will not be imported" : plural(section.blocks.length, "line")}
          </Text>
        </div>
        <Select
          aria-label={`What ${section.title} is`}
          data={ROLES}
          value={section.role}
          allowDeselect={false}
          w={190}
          onChange={(role) => role && onChange({ id: section.id, title: section.title, blocks: section.blocks, role: role as FoundSection["role"] })}
        />
      </div>
      {entries ? (
        <ul className="rl-found-entries">
          {entries.map((read, i) => (
            <EntryRow
              key={read.from}
              section={section}
              read={read}
              first={i === 0}
              onStarts={changeStarts}
              onSwap={() => {
                const swapped = new Set(section.swapped);
                if (!swapped.delete(read.from)) swapped.add(read.from);
                onChange({ ...section, swapped: [...swapped] });
                announce("Swapped");
              }}
            />
          ))}
        </ul>
      ) : section.role === "skip" ? null : (
        <Plain section={section} />
      )}
    </section>
  );
}

function Found({ review, onClose }: { review: Review; onClose: () => void }) {
  const { found, fileName, warnings, settings, replaces } = review;
  const [sections, setSections] = useState(found.sections);
  const [busy, setBusy] = useState(false);
  const { contact, leftover } = found;
  const details = [contact.headline, contact.email, contact.phone, contact.location, contact.linkedin, contact.github, contact.website].filter(Boolean);

  const use = async () => {
    setBusy(true);
    await openImported(workspaceFromFound({ ...found, sections }, settings), fileName, [
      "Read through each section once. Small things, such as a place in the wrong box, are easy to miss.",
      ...(leftover.length ? ["Text that fitted nowhere is in a hidden section at the end, called Other text from the file."] : []),
    ]);
  };
  return (
    <Stack gap="md">
      <Text size="sm" style={{ overflowWrap: "anywhere" }}>
        This is how {fileName} was read. Check that each job and course is one entry. Wording can wait: you can edit
        everything afterwards.
      </Text>
      {warnings.length ? (
        <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={18} />}>
          {warnings.map((line) => (
            <Text key={line} size="sm">
              {line}
            </Text>
          ))}
        </Alert>
      ) : null}
      <section className="rl-found" aria-label="Contact">
        <Title order={3} size="h5">
          {contact.name || "No name found"}
        </Title>
        <Text size="sm" c="dimmed" style={{ overflowWrap: "anywhere" }}>
          {details.join(" · ")}
        </Text>
      </section>
      {sections.map((section) => (
        <Section
          key={section.id}
          section={section}
          onChange={(next) => setSections((list) => list.map((other) => (other.id === next.id ? next : other)))}
        />
      ))}
      {leftover.length ? (
        <section className="rl-found" aria-label="Not placed">
          <Title order={3} size="h5">
            Not placed
          </Title>
          <Text size="xs" c="dimmed">
            Kept in a hidden section, so it is not printed.
          </Text>
          <ul className="rl-found-plain">
            {leftover.map((line, i) => (
              <Text key={i} component="li" size="sm">
                {line}
              </Text>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="rl-found-actions">
        {replaces ? (
          <Text size="sm">
            It will replace{" "}
            {replaces === 1 ? "your resume" : `everything here: your main resume and ${replaces - 1} tailored`}. A copy of
            what you have now goes to Earlier versions, and you can undo it.
          </Text>
        ) : null}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => void use()}>
            {replaces ? "Replace" : "Use this resume"}
          </Button>
        </Group>
      </div>
    </Stack>
  );
}

/** Shown after a PDF or Word file is read and before anything is replaced. */
export function ImportReview() {
  const review = useStudioUi((state) => state.review);
  const phone = useMediaQuery("(max-width: 48em)");
  const close = () => setUi({ review: null });
  return (
    <Modal opened={review !== null} onClose={close} title="Check what was found" size="lg" fullScreen={phone} closeOnClickOutside={false} closeButtonProps={{ "aria-label": "Close", size: 40, iconSize: 20 }}>
      {review ? <Found review={review} onClose={close} /> : null}
    </Modal>
  );
}
