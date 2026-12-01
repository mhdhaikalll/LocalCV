import { Group, Stack, Text, ThemeIcon } from "@mantine/core";
import type { Icon } from "@tabler/icons-react";

/** Drawer heading: icon tile, title and one line saying what the panel is for. */
export function PanelTitle({
  icon: IconComponent,
  title,
  description,
}: {
  icon: Icon;
  title: string;
  description: string;
}) {
  return (
    <Group gap="sm" wrap="nowrap" align="center">
      <ThemeIcon variant="light" color="brand" size={38} radius="md" aria-hidden>
        <IconComponent size={20} />
      </ThemeIcon>
      <Stack gap={1} style={{ minWidth: 0 }}>
        <Text component="span" className="rl-drawer-heading">
          {title}
        </Text>
        <Text component="span" className="rl-drawer-subheading">
          {description}
        </Text>
      </Stack>
    </Group>
  );
}
