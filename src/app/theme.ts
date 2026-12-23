import { createTheme, virtualColor, type MantineColorsTuple } from "@mantine/core";

/*
 * ResumeLah on kuih lapis (tokens and the reasons are in styles/tokens.css).
 *
 * `brand` is a virtual colour: berry in light, rose in dark, so every
 * `color="brand"` and `--mantine-color-brand-*` follows the scheme.
 * - Light filled controls: white on berry-7, 9.4:1.
 * - Dark filled controls: ink on rose-5, 7.8:1 (autoContrast).
 * Red is kept for deleting and for errors, nothing else.
 */

const brandBerry: MantineColorsTuple = [
  "#fdf1f7",
  "#fbe3ee",
  "#f5c3db",
  "#ec9dc3",
  "#dd70a5",
  "#c2478a",
  "#a02f74",
  "#7d1f5e",
  "#5f1747",
  "#420f31",
];

const brandRose: MantineColorsTuple = [
  "#fff1f6",
  "#ffe0ec",
  "#fcc7db",
  "#f9afcb",
  "#f69ebf",
  "#f38db5",
  "#dd6f9b",
  "#b94d7a",
  "#8e2f58",
  "#5f1b39",
];

const grayPlum: MantineColorsTuple = [
  "#faf8fa",
  "#f4f0f4",
  "#e8e1e8",
  "#cdc1cc",
  "#a899a6",
  "#837280",
  "#6c5a69",
  "#53434f",
  "#3b2c38",
  "#2b1a28",
];

const grayAubergine: MantineColorsTuple = [
  "#faf7fa",
  "#f3eef3",
  "#e5dde4",
  "#d0c5ce",
  "#aa9ba7",
  "#8d7c8a",
  "#756472",
  "#574755",
  "#43343f",
  "#2b2130",
];

/*
 * Aubergine, ordered light to dark as Mantine expects. This ramp drives every
 * input, select, menu and default border in dark mode.
 * - dark-2 is dimmed text: 7.8:1 on the page surface.
 * - dark-3 is the placeholder: 4.9:1 on an input.
 * - dark-4 draws input borders: 3:1 on inputs (WCAG 1.4.11).
 */
const dark: MantineColorsTuple = [
  "#f4edf3",
  "#ddd2db",
  "#bbabb9",
  "#9c8a9a",
  "#7c6a80",
  "#3a2d3e",
  "#2b2130",
  "#211924",
  "#1b141d",
  "#150f17",
];

const FONT = "var(--font-sans), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export const theme = createTheme({
  primaryColor: "brand",
  primaryShade: { light: 7, dark: 5 },
  autoContrast: true,
  luminanceThreshold: 0.35,
  colors: {
    brandBerry,
    brandRose,
    brand: virtualColor({ name: "brand", light: "brandBerry", dark: "brandRose" }),
    grayPlum,
    grayAubergine,
    gray: virtualColor({ name: "gray", light: "grayPlum", dark: "grayAubergine" }),
    dark,
  },
  white: "#ffffff",
  black: "#2b1a28",
  fontFamily: FONT,
  fontFamilyMonospace: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  cursorType: "pointer",
  focusRing: "auto",
  respectReducedMotion: true,
  defaultRadius: "md",
  radius: {
    xs: "4px",
    sm: "7px",
    md: "10px",
    lg: "14px",
    xl: "20px",
  },
  shadows: {
    xs: "0 1px 2px rgb(43 15 36 / 0.06)",
    sm: "0 1px 2px rgb(43 15 36 / 0.06), 0 1px 3px rgb(43 15 36 / 0.08)",
    md: "0 2px 4px rgb(43 15 36 / 0.05), 0 8px 16px -4px rgb(43 15 36 / 0.10)",
    lg: "0 4px 8px rgb(43 15 36 / 0.05), 0 16px 32px -8px rgb(43 15 36 / 0.14)",
    xl: "0 8px 16px rgb(43 15 36 / 0.06), 0 28px 56px -12px rgb(43 15 36 / 0.20)",
  },
  headings: {
    fontFamily: FONT,
    fontWeight: "700",
    textWrap: "balance",
    sizes: {
      h1: { fontSize: "2.25rem", lineHeight: "1.15" },
      h2: { fontSize: "1.75rem", lineHeight: "1.2" },
      h3: { fontSize: "1.375rem", lineHeight: "1.3" },
      h4: { fontSize: "1.125rem", lineHeight: "1.35" },
      h5: { fontSize: "1rem", lineHeight: "1.4" },
      h6: { fontSize: "0.875rem", lineHeight: "1.4" },
    },
  },
  components: {
    Button: {
      defaultProps: { radius: "md" },
      styles: { root: { fontWeight: 600 } },
    },
    ActionIcon: {
      defaultProps: { radius: "md" },
    },
    Badge: {
      defaultProps: { radius: "sm" },
      styles: { root: { textTransform: "none", fontWeight: 600, letterSpacing: 0 } },
    },
    Card: {
      defaultProps: { radius: "lg" },
    },
    Tooltip: {
      defaultProps: { openDelay: 250, transitionProps: { duration: 120 } },
    },
    Drawer: {
      defaultProps: {
        overlayProps: { backgroundOpacity: 0.4, color: "#1a0a17" },
        transitionProps: { duration: 220, timingFunction: "cubic-bezier(0.23, 1, 0.32, 1)" },
      },
      classNames: {
        header: "rl-drawer-header",
        title: "rl-drawer-title",
        body: "rl-drawer-body",
        content: "rl-drawer-content",
      },
    },
    Modal: {
      defaultProps: {
        radius: "lg",
        overlayProps: { backgroundOpacity: 0.45, color: "#1a0a17" },
        transitionProps: { transition: "pop", duration: 200, timingFunction: "cubic-bezier(0.23, 1, 0.32, 1)" },
      },
    },
    Menu: {
      defaultProps: {
        radius: "lg",
        shadow: "lg",
        transitionProps: { transition: "pop-top-right", duration: 150 },
      },
    },
    Popover: {
      defaultProps: { radius: "md", shadow: "lg" },
    },
    InputWrapper: {
      styles: { label: { fontWeight: 600, marginBottom: 4 } },
    },
    Input: {
      defaultProps: { radius: "md" },
    },
    SegmentedControl: {
      defaultProps: { radius: "md" },
    },
    Accordion: {
      defaultProps: { radius: "lg" },
    },
    Progress: {
      defaultProps: { radius: "xl" },
    },
    Alert: {
      defaultProps: { radius: "md" },
    },
  },
});
