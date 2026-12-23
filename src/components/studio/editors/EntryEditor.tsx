"use client";

import { memo, useState } from "react";
import { Button, Checkbox, SimpleGrid, Stack } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import * as model from "@/lib/model";
import type { Entry, SectionRole } from "@/lib/model";
import { entryLabels, itemFocusKey } from "../items";
import { EntryQuestions } from "../ai/AiHelp";
import { Advice } from "../suggest/Advice";
import { act, useResume } from "../workspace";
import { DateField, EntryText, Field } from "./fields";
import { ItemCard } from "./ItemCard";
import { LineList, useWording } from "./LineRow";

const patch = (id: string, field: string, facts: model.EntryFacts) =>
  act((ws) => model.updateEntryFacts(ws, id, facts), `entry:${id}:${field}`);

function setField(entry: Entry, key: string, label: string, value: string) {
  const exists = entry.fields.some((field) => field.key === key);
  const fields = exists
    ? entry.fields.map((field) => (field.key === key ? { ...field, value } : field))
    : [...entry.fields, { key, label, value }];
  patch(entry.id, key, { fields });
}

/** Facts a field of work cares about, plus any the entry already has. */
function EntryFields({ entry, role }: { entry: Entry; role: SectionRole }) {
  const discipline = useResume((resume) => resume.discipline);
  const suggested = DISCIPLINE_PACKS[discipline].entryFields[role] ?? [];
  const known = new Set(suggested.map((field) => field.key));
  const fields = [
    ...suggested,
    ...entry.fields
      .filter((field) => !known.has(field.key))
      .map((field) => ({ key: field.key, label: field.label, placeholder: "" })),
  ];
  if (!fields.length) return null;
  return (
    <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
      {fields.map(({ key, label, placeholder }) => (
        <Field
          key={key}
          label={label}
          placeholder={placeholder}
          value={entry.fields.find((field) => field.key === key)?.value ?? ""}
          onText={(value) => setField(entry, key, label, value)}
        />
      ))}
    </SimpleGrid>
  );
}

export const EntryEditor = memo(function EntryEditor({
  entry,
  sectionId,
  role,
  defaultOpen,
}: {
  entry: Entry;
  sectionId: string;
  role: SectionRole;
  defaultOpen: boolean;
}) {
  const labels = entryLabels(role);
  const { text: title } = useWording(entry.id, entry.title, "title");
  const filled =
    !model.isBlank(entry.summary) ||
    Boolean(entry.link?.url) ||
    entry.fields.some((field) => field.value.trim());
  const [details, setDetails] = useState(false);
  const showDetails = details || filled || role === "education" || role === "projects";

  const dates = [entry.start?.text, entry.current ? "Present" : entry.end?.text]
    .filter(Boolean)
    .join(" – ");

  return (
    <ItemCard
      id={entry.id}
      sectionId={sectionId}
      title={model.toPlain(title) || entry.organisation}
      subtitle={[model.isBlank(title) ? "" : entry.organisation, dates].filter(Boolean).join(" · ")}
      noun={labels.noun}
      styled
      defaultOpen={defaultOpen}
    >
      <Stack gap="sm">
        <Advice id={entry.id} fallback={itemFocusKey(entry.id)} />
        <EntryText
          entryId={entry.id}
          part="title"
          text={entry.title}
          label={labels.title}
          placeholder={labels.titlePlaceholder}
          focusKey={`text:${model.textKey(entry.id, "title")}`}
        />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <Field
            label={labels.organisation}
            focusKey={itemFocusKey(entry.id)}
            value={entry.organisation}
            onText={(organisation) => patch(entry.id, "organisation", { organisation })}
          />
          <Field
            label="Location"
            value={entry.location}
            onText={(location) => patch(entry.id, "location", { location })}
          />
          <DateField
            label="Start"
            placeholder="Mar 2021"
            value={entry.start}
            onDate={(start) => patch(entry.id, "start", { start })}
          />
          <DateField
            label="End"
            placeholder={entry.current ? "Present" : "Jun 2024"}
            disabled={entry.current}
            value={entry.current ? undefined : entry.end}
            onDate={(end) => patch(entry.id, "end", { end })}
          />
        </SimpleGrid>
        <Checkbox
          label={role === "education" ? "Still studying here" : "Current"}
          checked={entry.current}
          onChange={(event) =>
            act((ws) =>
              model.updateEntryFacts(ws, entry.id, { current: event.currentTarget.checked }),
            )
          }
        />

        {showDetails ? (
          <>
            <EntryFields entry={entry} role={role} />
            <EntryText
              entryId={entry.id}
              part="summary"
              text={entry.summary}
              label="Description"
              placeholder="One or two sentences, before the points"
            />
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
              <Field
                label="Link"
                inputMode="url"
                placeholder="github.com/name/project"
                value={entry.link?.url ?? ""}
                onText={(url) =>
                  patch(entry.id, "link", {
                    link: url || entry.link?.label ? { url, label: entry.link?.label ?? "" } : undefined,
                  })
                }
              />
              <Field
                label="Link text"
                placeholder="Same as the address"
                value={entry.link?.label ?? ""}
                onText={(label) =>
                  patch(entry.id, "link-label", {
                    link: label || entry.link?.url ? { url: entry.link?.url ?? "", label } : undefined,
                  })
                }
              />
            </SimpleGrid>
          </>
        ) : (
          <div>
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              className="rl-touch-row"
              leftSection={<IconPlus size={15} />}
              onClick={() => setDetails(true)}
            >
              Add details, a description or a link
            </Button>
          </div>
        )}

        <LineList parentId={entry.id} sectionId={sectionId} lines={entry.points} noun="Point" />
        {entry.points.length ? <EntryQuestions entryId={entry.id} /> : null}
      </Stack>
    </ItemCard>
  );
});
