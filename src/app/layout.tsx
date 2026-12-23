import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Gabarito, Inter } from "next/font/google";
import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core";
import { WebAnalytics } from "@/components/analytics/WebAnalytics";
import { SITE } from "@/lib/seo/site";
import { buildSiteSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/lib/seo/JsonLd";
// Mantine first, so the app stylesheet can override component defaults at
// equal specificity.
import "@mantine/core/styles.css";
import "./globals.css";
import { Providers } from "./providers";

/**
 * Everything that is read or pressed: drawn so that similar letters stay apart.
 * Next has no measurements for this family, so it cannot make the size-matched
 * fallback itself; ours is the `@font-face` in `styles/base.css`.
 */
const sans = Atkinson_Hyperlegible_Next({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
  adjustFontFallback: false,
  fallback: ["Atkinson Hyperlegible Next Fallback"],
});

/** Headlines and the name. */
const display = Gabarito({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

/**
 * The default resume font. The resume refers to it by family name
 * (`FONT_STACKS`), not through this variable, because the print window does not
 * inherit classes set on <html>. Not preloaded: pages without a resume on them
 * never download it.
 */
const resumeFont = Inter({
  variable: "--font-resume",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: SITE.title,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [...SITE.keywords],
  authors: [{ name: SITE.author, url: SITE.github }],
  creator: SITE.author,
  publisher: SITE.author,
  category: "productivity",
  alternates: {
    canonical: "/",
    languages: { "en-US": "/" },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: SITE.locale,
    url: SITE.url,
    title: SITE.title,
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
  },
  appleWebApp: {
    capable: true,
    title: SITE.name,
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f789ae" },
    { media: "(prefers-color-scheme: dark)", color: "#1b141d" },
  ],
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${resumeFont.variable} h-full antialiased`} {...mantineHtmlProps}>
      <head>
        {/* Runs before first paint, so a reload in dark mode never flashes the
            light palette. Defaults to light on purpose: for a document builder,
            respecting an explicit choice beats following the OS. */}
        <ColorSchemeScript defaultColorScheme="light" />
        <JsonLd data={buildSiteSchema()} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
        <WebAnalytics />
      </body>
    </html>
  );
}
