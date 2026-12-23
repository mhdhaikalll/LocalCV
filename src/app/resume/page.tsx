import type { Metadata } from "next";
import { Studio } from "@/components/studio/Studio";
import { SITE_URL } from "@/lib/seo/site";

const description =
  "Order your resume for your field, tailor a copy to each job post and save a PDF. Everything stays in your browser.";

export const metadata: Metadata = {
  title: "Resume Editor",
  description,
  alternates: { canonical: "/resume" },
  robots: {
    // A tool, not something to read. The landing page is the way in.
    index: false,
    follow: true,
  },
  openGraph: { url: `${SITE_URL}/resume`, title: "Resume Editor · ResumeLah", description },
};

export default function ResumePage() {
  return <Studio />;
}
