import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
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

const sans = Plus_Jakarta_Sans({
  variable: "--font-sans",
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
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
  colorScheme: "light",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const messages = await getMessages();

  return (
    <html lang="en" className={`${sans.variable} ${resumeFont.variable} h-full antialiased`} {...mantineHtmlProps}>
      <head>
        {/* Runs before first paint, so a reload in dark mode never flashes the
            light palette. Defaults to light on purpose: for a document builder,
            respecting an explicit choice beats following the OS. */}
        <ColorSchemeScript defaultColorScheme="light" />
        <JsonLd data={buildSiteSchema()} />
      </head>
      <body className="min-h-full">
        <Providers>
          <NextIntlClientProvider messages={messages}>
            {children}
          </NextIntlClientProvider>
        </Providers>
        <WebAnalytics />
      </body>
    </html>
  );
}
