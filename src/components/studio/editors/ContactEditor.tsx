"use client";

import { useRef, useState } from "react";
import { Button, Group, SimpleGrid, Slider, Stack, Text } from "@mantine/core";
import { IconPhoto, IconTrash } from "@tabler/icons-react";
import { fileToPhotoDataUrl } from "@/lib/image";
import * as model from "@/lib/model";
import type { Contact } from "@/lib/model";
import { headerStyle, specOf } from "@/lib/render";
import { act, useProfile, useResume } from "../workspace";
import { Field } from "./fields";

const set = (patch: Partial<Contact>, field: string) =>
  act((ws) => model.updateContact(ws, patch), `contact:${field}`);

const FIELDS: {
  key: Exclude<keyof Contact, "photo">;
  label: string;
  placeholder?: string;
  type?: string;
  autoComplete: string;
}[] = [
  { key: "name", label: "Full name", autoComplete: "name" },
  {
    key: "headline",
    label: "Headline",
    placeholder: "Senior Accountant",
    autoComplete: "organization-title",
  },
  { key: "email", label: "Email", type: "email", autoComplete: "email" },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
  { key: "location", label: "Location", placeholder: "City, Country", autoComplete: "off" },
  { key: "website", label: "Website", placeholder: "yourname.com", autoComplete: "url" },
  {
    key: "linkedin",
    label: "LinkedIn",
    placeholder: "linkedin.com/in/yourname",
    autoComplete: "off",
  },
  { key: "github", label: "GitHub", placeholder: "github.com/yourname", autoComplete: "off" },
];

function PhotoEditor({ photo }: { photo: Contact["photo"] }) {
  const design = useResume((resume) => resume.design);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const slot = specOf(design).header.photo;
  const printed = slot !== undefined && headerStyle(design).photo;

  const load = async (file: File) => {
    setError(null);
    try {
      const src = await fileToPhotoDataUrl(file);
      act((ws) => model.updateContact(ws, { photo: { src, zoom: 1, offsetX: 0, offsetY: 0 } }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load that image.");
    }
  };
  const adjust = (patch: Partial<NonNullable<Contact["photo"]>>, field: string) =>
    photo && set({ photo: { ...photo, ...patch } }, `photo-${field}`);

  return (
    <Stack gap="xs">
      <Text size="sm" fw={600}>
        Photo
      </Text>
      <Group gap="sm" align="center" wrap="nowrap">
        {photo ? (
          <div className="rl-photo" data-shape={slot?.shape ?? "rounded"}>
            {/* eslint-disable-next-line @next/next/no-img-element -- data-URL preview */}
            <img
              src={photo.src}
              alt="Your photo"
              style={{
                transform: `translate(${photo.offsetX}%, ${photo.offsetY}%) scale(${photo.zoom})`,
              }}
            />
          </div>
        ) : null}
        <Group gap="xs">
          <Button
            variant="default"
            size="compact-md"
            leftSection={<IconPhoto size={15} />}
            onClick={() => fileRef.current?.click()}
          >
            {photo ? "Change photo" : "Add photo"}
          </Button>
          {photo ? (
            <Button
              variant="subtle"
              color="gray"
              size="compact-md"
              leftSection={<IconTrash size={15} />}
              onClick={() => act((ws) => model.updateContact(ws, { photo: undefined }))}
            >
              Remove
            </Button>
          ) : null}
        </Group>
      </Group>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        aria-label="Photo file"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void load(file);
        }}
      />
      {error ? (
        <Text size="xs" c="red" role="alert">
          {error}
        </Text>
      ) : null}
      <Text size="xs" c="dimmed">
        {photo && !printed
          ? "Saved, but this template does not print a photo. Choose Photo Sidebar or Photo Header in Design."
          : "Processed and kept in this browser, never uploaded."}
      </Text>
      {photo && printed ? (
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="md">
          {(
            [
              ["zoom", "Zoom", 1, 3, 0.05],
              ["offsetX", "Left and right", -100, 100, 1],
              ["offsetY", "Up and down", -100, 100, 1],
            ] as const
          ).map(([key, label, min, max, step]) => (
            <div key={key}>
              <Text size="xs" fw={600} mb={4}>
                {label}
              </Text>
              <Slider
                thumbLabel={`Photo ${label.toLowerCase()}`}
                min={min}
                max={max}
                step={step}
                label={null}
                value={photo[key]}
                onChange={(value) => adjust({ [key]: value }, key)}
              />
            </div>
          ))}
        </SimpleGrid>
      ) : null}
    </Stack>
  );
}

export function ContactEditor() {
  const contact = useProfile((profile) => profile.contact);
  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        {FIELDS.map(({ key, ...field }) => (
          <Field
            key={key}
            {...field}
            focusKey={key === "name" ? "contact" : undefined}
            value={contact[key]}
            onText={(text) => set({ [key]: text }, key)}
          />
        ))}
      </SimpleGrid>
      <PhotoEditor photo={contact.photo} />
    </Stack>
  );
}
