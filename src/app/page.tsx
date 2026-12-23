import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";
import { buildFaqSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/lib/seo/JsonLd";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <JsonLd data={buildFaqSchema()} />
      <LandingPage />
    </>
  );
}
