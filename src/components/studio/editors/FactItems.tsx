"use client";

import { memo } from "react";
import { SimpleGrid, Stack } from "@mantine/core";
import * as model from "@/lib/model";
import type { Credential, Reference, SkillGroup } from "@/lib/model";
import { itemFocusKey } from "../items";
import { act } from "../workspace";
import { ChipList } from "./ChipList";
import { DateField, Field } from "./fields";
import { ItemCard } from "./ItemCard";

/** Items made of facts only, so every edit reaches every resume. */
const set = <T extends Exclude<model.SectionItem, model.Entry>>(
  id: string,
  field: string,
  patch: Partial<Omit<T, "id">>,
) => act((ws) => model.updateItem<T>(ws, id, patch), `item:${id}:${field}`);

interface Props<T> {
  item: T;
  sectionId: string;
  defaultOpen: boolean;
}

export const SkillGroupEditor = memo(function SkillGroupEditor({
  item,
  sectionId,
  defaultOpen,
}: Props<SkillGroup>) {
  return (
    <ItemCard
      id={item.id}
      sectionId={sectionId}
      title={item.title || item.skills.slice(0, 3).map((skill) => skill.text).join(", ")}
      subtitle={`${item.skills.length} ${item.skills.length === 1 ? "skill" : "skills"}`}
      noun="group"
      defaultOpen={defaultOpen}
    >
      <Stack gap="sm">
        <Field
          label="Group name"
          placeholder="Systems"
          focusKey={itemFocusKey(item.id)}
          value={item.title}
          onText={(title) => set<SkillGroup>(item.id, "title", { title })}
        />
        <ChipList
          parentId={item.id}
          items={item.skills}
          label={item.title || "Skills"}
          placeholder="SAP, Excel, Power BI"
          onAdd={(chips) =>
            act((ws, resumeId) => {
              const group = model.findItem(ws, item.id) as SkillGroup | undefined;
              if (!group) return;
              group.skills.push(...chips);
              model.hideInOtherResumes(ws, resumeId, chips.map((chip) => chip.id));
            })
          }
          onRename={(id, text) =>
            act((ws) => {
              const group = model.findItem(ws, item.id) as SkillGroup | undefined;
              const skill = group?.skills.find((candidate) => candidate.id === id);
              if (skill) skill.text = text;
            })
          }
        />
      </Stack>
    </ItemCard>
  );
});

export const CredentialEditor = memo(function CredentialEditor({
  item,
  sectionId,
  defaultOpen,
}: Props<Credential>) {
  return (
    <ItemCard
      id={item.id}
      sectionId={sectionId}
      title={item.name}
      subtitle={[item.issuer, item.date?.text].filter(Boolean).join(" · ")}
      noun="certification"
      defaultOpen={defaultOpen}
    >
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        <Field
          label="Name"
          placeholder="ACCA"
          focusKey={itemFocusKey(item.id)}
          value={item.name}
          onText={(name) => set<Credential>(item.id, "name", { name })}
        />
        <Field
          label="Issued by"
          value={item.issuer}
          onText={(issuer) => set<Credential>(item.id, "issuer", { issuer })}
        />
        <DateField
          label="Date"
          placeholder="2024"
          value={item.date}
          onDate={(date) => set<Credential>(item.id, "date", { date })}
        />
        <Field
          label="Note"
          placeholder="9 of 13 papers passed"
          value={item.note}
          onText={(note) => set<Credential>(item.id, "note", { note })}
        />
        <Field
          label="Link"
          inputMode="url"
          placeholder="Verification address"
          value={item.link?.url ?? ""}
          onText={(url) =>
            set<Credential>(item.id, "link", {
              link: url ? { url, label: item.link?.label ?? "" } : undefined,
            })
          }
        />
      </SimpleGrid>
    </ItemCard>
  );
});

export const ReferenceEditor = memo(function ReferenceEditor({
  item,
  sectionId,
  defaultOpen,
}: Props<Reference>) {
  const field = (key: Exclude<keyof Reference, "id">, label: string, type?: string) => (
    <Field
      label={label}
      type={type}
      focusKey={key === "name" ? itemFocusKey(item.id) : undefined}
      value={item[key]}
      onText={(text) => set<Reference>(item.id, key, { [key]: text })}
    />
  );
  return (
    <ItemCard
      id={item.id}
      sectionId={sectionId}
      title={item.name}
      subtitle={[item.role, item.company].filter(Boolean).join(" · ")}
      noun="reference"
      defaultOpen={defaultOpen}
    >
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        {field("name", "Name")}
        {field("role", "Position")}
        {field("company", "Company")}
        {field("email", "Email", "email")}
        {field("phone", "Phone", "tel")}
      </SimpleGrid>
    </ItemCard>
  );
});
