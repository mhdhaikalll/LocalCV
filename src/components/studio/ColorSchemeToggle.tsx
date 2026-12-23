"use client";

import { ActionIcon, Menu, Tooltip, useMantineColorScheme } from "@mantine/core";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { useMounted } from "@mantine/hooks";
import { useIsomorphicLayoutEffect } from "@/lib/use-isomorphic-layout-effect";

/**
 * Light/dark switch for the editor chrome.
 *
 * The scheme is persisted by Mantine's colour-scheme manager under
 * `mantine-color-scheme-value`, so the value is known before first paint via
 * `ColorSchemeScript` and the icon never renders the wrong way round.
 *
 * Mantine's own value can still read `auto` on a first visit; the app treats
 * that as light, matching the provider's `defaultColorScheme`.
 */
export function ColorSchemeToggle() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const isDark = colorScheme === "dark";

  // `auto` is resolved to an explicit value once, so the stored choice is a
  // concrete light/dark from then on.
  useIsomorphicLayoutEffect(() => {
    if (colorScheme === "auto") setColorScheme("light");
  }, [colorScheme, setColorScheme]);

  // The server always renders the light default, so anything that differs by
  // scheme must not change the markup on the first client render. Both icons
  // are rendered and CSS (driven by the attribute `ColorSchemeScript` sets
  // before paint) shows the right one; the label settles after mount.
  const mounted = useMounted();

  return (
    <Tooltip label={isDark ? "Switch to light" : "Switch to dark"} withArrow>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        aria-label="Dark mode"
        aria-pressed={mounted ? isDark : undefined}
        onClick={() => setColorScheme(isDark ? "light" : "dark")}
      >
        <IconMoon size={18} className="rl-scheme-moon" aria-hidden />
        <IconSun size={18} className="rl-scheme-sun" aria-hidden />
      </ActionIcon>
    </Tooltip>
  );
}

/** The same switch as a menu row, for the compact mobile header. */
export function ColorSchemeMenuItem() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const isDark = colorScheme === "dark";
  return (
    <Menu.Item
      leftSection={isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
      onClick={() => setColorScheme(isDark ? "light" : "dark")}
    >
      {isDark ? "Light mode" : "Dark mode"}
    </Menu.Item>
  );
}
