import { FAQS, PRODUCT_FACTS, SITE, SITE_URL } from "@/lib/seo/site";

export const dynamic = "force-static";

export function GET() {
  const body = `# ${SITE.name}

> ${SITE.description} It runs in the browser and is open source.

## Features

${PRODUCT_FACTS.features.map((feature) => `- ${feature}`).join("\n")}

## Pages

- [Home](${SITE_URL}/): what it does, with a job post comparison to try
- [Resume editor](${SITE_URL}/resume): the resume builder

## Questions

${FAQS.map(({ question, answer }) => `### ${question}\n\n${answer}`).join("\n\n")}

## Source

- GitHub: ${SITE.github}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
