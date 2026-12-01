import { createTheme, virtualColor, type MantineColorsTuple } from "@mantine/core";

/*
 * ResumeLah design system: "calm flat productivity".
 *
 * Generated with the ui-ux-pro-max skill (product: resume builder / productivity
 * tool, style: Flat Design, typography: Plus Jakarta Sans) and then checked by
 * hand for contrast, since a few of the generated pairs fell short:
 *
 * - Primary actions use teal-700 (#0f766e). Teal-600 with white text is only
 *   3.7:1, so it is kept for borders, rings and large marks.
 * - Dark mode is "warm charcoal": stone-brown surfaces with an amber accent.
 *   `brand` is a virtual colour, teal in light and amber in dark, so every
 *   `color="brand"` and `--mantine-color-brand-*` follows the scheme.
 * - Dark filled controls use amber-500 with dark text (autoContrast), 8:1.
 * - Light neutrals are slate; dark neutrals are warm stone, matching the
 *   surface tokens in globals.css for each scheme.
 */

const brandTeal: MantineColorsTuple = [
  "#f0fdfa",
  "#ccfbf1",
  "#99f6e4",
  "#5eead4",
  "#2dd4bf",
  "#14b8a6",
  "#0d9488",
  "#0f766e",
  "#115e59",
  "#134e4a",
];

const brandAmber: MantineColorsTuple = [
  "#fffbeb",
  "#fef3c7",
  "#fde68a",
  "#fcd34d",
  "#fbbf24",
  "#f59e0b",
  "#d97706",
  "#b45309",
  "#92400e",
  "#78350f",
];

const graySlate: MantineColorsTuple = [
  "#f8fafc",
  "#f1f5f9",
  "#e2e8f0",
  "#cbd5e1",
  "#94a3b8",
  "#7c8a9e",
  "#64748b",
  "#475569",
  "#334155",
  "#1e293b",
];

/* Warm stone greys, so `color="gray"` badges and hovers in dark mode share
   the charcoal surfaces' hue instead of a cool slate cast. */
const grayStone: MantineColorsTuple = [
  "#fafaf9",
  "#f5f5f4",
  "#e7e5e4",
  "#d6d3d1",
  "#a8a29e",
  "#8c847d",
  "#78716c",
  "#57534e",
  "#44403c",
  "#292524",
];

/*
 * Warm charcoal, ordered light to dark as Mantine expects. This ramp drives
 * every input, select, menu and default border in dark mode.
 * - dark-2 is dimmed text: 7.6:1 on the page surface, 6.8:1 on inputs.
 * - dark-3 is the placeholder: 4.7:1 on an input.
 * - dark-4 draws input borders: 3:1 on inputs (WCAG 1.4.11).
 */
const dark: MantineColorsTuple = [
  "#f5f0eb",
  "#e0d8d0",
  "#b3aaa1",
  "#948b82",
  "#756c64",
  "#33302c",
  "#262321",
  "#1c1917",
  "#171412",
  "#141210",
];

const FONT = "var(--font-sans), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export const theme = createTheme({
  primaryColor: "brand",
  primaryShade: { light: 7, dark: 5 },
  autoContrast: true,
  luminanceThreshold: 0.35,
  colors: {
    brandTeal,
    brandAmber,
    brand: virtualColor({ name: "brand", light: "brandTeal", dark: "brandAmber" }),
    graySlate,
    grayStone,
    gray: virtualColor({ name: "gray", light: "graySlate", dark: "grayStone" }),
    dark,
  },
  white: "#ffffff",
  black: "#0f172a",
  fontFamily: FONT,
  fontFamilyMonospace: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  cursorType: "pointer",
  focusRing: "auto",
  respectReducedMotion: true,
  defaultRadius: "md",
  radius: {
    xs: "4px",
    sm: "6px",
    md: "8px",
    lg: "12px",
    xl: "16px",
  },
  shadows: {
    xs: "0 1px 2px rgb(15 23 42 / 0.06)",
    sm: "0 1px 2px rgb(15 23 42 / 0.06), 0 1px 3px rgb(15 23 42 / 0.08)",
    md: "0 2px 4px rgb(15 23 42 / 0.05), 0 8px 16px -4px rgb(15 23 42 / 0.10)",
    lg: "0 4px 8px rgb(15 23 42 / 0.05), 0 16px 32px -8px rgb(15 23 42 / 0.14)",
    xl: "0 8px 16px rgb(15 23 42 / 0.06), 0 28px 56px -12px rgb(15 23 42 / 0.20)",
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
        overlayProps: { backgroundOpacity: 0.4, blur: 2 },
        transitionProps: { duration: 220, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" },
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
        overlayProps: { backgroundOpacity: 0.45, blur: 2 },
      },
    },
    Menu: {
      defaultProps: { radius: "md", shadow: "lg" },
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
