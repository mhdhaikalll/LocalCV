"use client";

import {
  ActionIcon,
  Badge,
  ColorInput,
  Divider,
  Group,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
  VisuallyHidden,
} from "@mantine/core";
import {
  IconArrowDown,
  IconArrowUp,
  IconCircleCheckFilled,
  IconGripVertical,
} from "@tabler/icons-react";
import { useResumeStore } from "@/lib/store/resume-store";
import { TEMPLATE_REGISTRY } from "@/lib/templates/registry";
import { FONT_STACKS } from "@/lib/templates/style-context";
import { ResumeSettingsSchema, getSectionLabel } from "@/lib/schema";
import { usePointerSort } from "./use-pointer-sort";

export function TemplatePanel() {
  const settings = useResumeStore((s) => s.settings);
  const document = useResumeStore((s) => s.document);
  const updateSettings = useResumeStore((s) => s.updateSettings);
  const descriptor = TEMPLATE_REGISTRY.find((t) => t.id === settings.templateId);

  const patch = (patchData: Partial<typeof settings>) => {
    const next = ResumeSettingsSchema.safeParse({ ...settings, ...patchData });
    if (next.success) updateSettings(next.data);
  };

  const sort = usePointerSort({
    ids: document.sectionOrder,
    onCommit: (order) => useResumeStore.getState().reorderSections(order),
    labelFor: (id) => getSectionLabel(document, id),
  });

  const moveBy = (index: number, delta: number) => {
    const next = [...document.sectionOrder];
    const target = index + delta;
    [next[target], next[index]] = [next[index], next[target]];
    useResumeStore.getState().reorderSections(next);
  };

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text className="rl-panel-label">Template</Text>
        <SimpleGrid cols={2} spacing="xs">
          {TEMPLATE_REGISTRY.map((t) => {
            const active = settings.templateId === t.id;
            return (
              <UnstyledButton
                key={t.id}
                className="choice-card"
                data-active={active || undefined}
                onClick={() => patch({ templateId: t.id })}
                aria-pressed={active}
              >
                <Group justify="space-between" gap={4} wrap="nowrap" align="flex-start">
                  <Text className="choice-card-name">{t.name}</Text>
                  {active && (
                    <IconCircleCheckFilled
                      size={16}
                      style={{ color: "var(--color-primary)", flexShrink: 0 }}
                      aria-hidden
                    />
                  )}
                </Group>
                <Text size="xs" c="dimmed" mt={2} lineClamp={2}>
                  {t.description}
                </Text>
                <Group gap={4} mt={8}>
                  <Badge size="xs" variant="light" color="gray">
                    {t.columns === 2 ? "2 columns" : "1 column"}
                  </Badge>
                  {t.id.startsWith("photo-") && (
                    <Badge size="xs" variant="light" color="brand">
                      Photo
                    </Badge>
                  )}
                </Group>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
        <Text size="xs" c="dimmed">
          Every template is ATS-safe: real text in a linear reading order.
        </Text>
      </Stack>

      <Divider />
      <Text className="rl-panel-label">Typography</Text>

      <Select
        label={`Font family ${descriptor && !descriptor.customizable.font ? "(locked for this template)" : ""}`}
        data={Object.keys(FONT_STACKS)}
        value={settings.fontFamily}
        disabled={descriptor ? !descriptor.customizable.font : false}
        onChange={(v) => v && patch({ fontFamily: v })}
      />

      <div>
        <Text size="sm" fw={500} mb={4}>
          Font size: {settings.fontSize}pt
        </Text>
        <Slider
          min={8}
          max={16}
          step={0.5}
          value={settings.fontSize}
          onChange={(v) => patch({ fontSize: v })}
          label={(v) => `${v}pt`}
        />
      </div>

      <Divider />
      <Text className="rl-panel-label">Colours</Text>
      <SimpleGrid cols={2}>
        <ColorInput
          label="Primary color"
          value={settings.primaryColor}
          onChange={(v) => patch({ primaryColor: v })}
        />
        <ColorInput
          label="Accent color"
          value={settings.accentColor}
          onChange={(v) => patch({ accentColor: v })}
        />
      </SimpleGrid>

      <div>
        <Text size="sm" fw={500} mb={4}>
          Line height: {settings.lineHeight}
        </Text>
        <Slider
          min={1}
          max={2}
          step={0.05}
          value={settings.lineHeight}
          onChange={(v) => patch({ lineHeight: v })}
        />
      </div>

      <Divider />
      <Text className="rl-panel-label">Page</Text>
      <SimpleGrid cols={2}>
        <Select
          label="Page size"
          data={[
            { value: "A4", label: "A4" },
            { value: "Letter", label: "Letter" },
          ]}
          value={settings.pageSize}
          onChange={(v) => v && patch({ pageSize: v as "A4" | "Letter" })}
        />
        <Select
          label="Spacing"
          data={[
            { value: "compact", label: "Compact" },
            { value: "normal", label: "Normal" },
            { value: "spacious", label: "Spacious" },
          ]}
          value={settings.spacing}
          onChange={(v) =>
            v && patch({ spacing: v as "compact" | "normal" | "spacious" })
          }
        />
      </SimpleGrid>

      <div>
        <Text size="sm" fw={500} mb={4}>
          Margins: {settings.margins}pt
        </Text>
        <Slider
          min={0}
          max={48}
          step={1}
          value={settings.margins}
          onChange={(v) => patch({ margins: v })}
          label={(v) => `${v}pt`}
        />
      </div>

      <Divider />
      <Stack gap={2}>
        <Text className="rl-panel-label">Section order</Text>
        <Text size="xs" c="dimmed">
          Drag the handle, or use the arrows, to change the order sections print in.
        </Text>
      </Stack>
      <div>
        <div role="list" aria-roledescription="sortable list" style={{ position: "relative" }}>
          {sort.indicatorTop !== null && sort.activeId !== null && (
            <div
              aria-hidden
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: sort.indicatorTop - 1,
                height: 2,
                background: "var(--color-primary-ring)",
                borderRadius: 1,
                pointerEvents: "none",
                zIndex: 2,
              }}
            />
          )}
          {document.sectionOrder.map((id, i) => {
            const label = getSectionLabel(document, id);
            const dragging = sort.activeId === id;
            return (
              <Group
                key={id}
                role="listitem"
                ref={(element) => sort.setRowRef(id, element)}
                className="sort-row"
                justify="space-between"
                wrap="nowrap"
                gap={4}
                style={{
                  position: "relative",
                  touchAction: "pan-y",
                  boxShadow: dragging ? "var(--mantine-shadow-md)" : undefined,
                  zIndex: dragging ? 1 : undefined,
                }}
              >
                <Group gap={4} wrap="nowrap" style={{ minWidth: 0 }}>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="sm"
                    aria-label={`Reorder ${label}`}
                    style={{ cursor: "grab", touchAction: "none" }}
                    onPointerDown={(event) => {
                      sort.startDrag(id, i, event);
                    }}
                  >
                    <IconGripVertical size={14} />
                  </ActionIcon>
                  <Text size="sm" fw={500} style={{ textTransform: "capitalize" }}>
                    {label}
                  </Text>
                </Group>
                <Group gap={4} wrap="nowrap">
                  <Tooltip label="Move up" withArrow>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      disabled={i === 0}
                      aria-label={`Move ${label} up`}
                      onClick={() => moveBy(i, -1)}
                    >
                      <IconArrowUp size={14} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Move down" withArrow>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      disabled={i === document.sectionOrder.length - 1}
                      aria-label={`Move ${label} down`}
                      onClick={() => moveBy(i, 1)}
                    >
                      <IconArrowDown size={14} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Group>
            );
          })}
        </div>
        <VisuallyHidden aria-live="polite">{sort.announcement}</VisuallyHidden>
      </div>
    </Stack>
  );
}
