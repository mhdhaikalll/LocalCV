import type { Metadata } from "next";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = {
  title: "Resume Studio",
  description: "The next version of the ResumeLah editor, still being built.",
  alternates: { canonical: "/studio" },
  // Not linked from anywhere and not finished, so keep it out of search.
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <Studio />;
}
