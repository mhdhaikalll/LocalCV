import type { Metadata } from "next";
import { Studio } from "@/components/studio/Studio";
import { shareCard } from "@/lib/seo/site";

const description =
  "Order your resume for your field, tailor a copy to each job post and save it as PDF or Word. Saved in your browser, with no account.";

export const metadata: Metadata = {
  title: "Resume Editor",
  description,
  alternates: { canonical: "/resume" },
  robots: {
    // A tool, not something to read. The landing page is the way in.
    index: false,
    follow: true,
  },
  ...shareCard("/resume", "Resume Editor · ResumeLah", description),
};

export default function ResumePage() {
  return <Studio />;
}
