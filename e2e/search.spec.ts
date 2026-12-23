import { expect, test } from "@playwright/test";
import { FAQS, SITE } from "../src/lib/seo/site";

/** What search engines and AI assistants get. Most of the latter run no scripts. */
test.use({ javaScriptEnabled: false });

test("the front page says what it is and answers every question without scripts", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(SITE.title);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", SITE.description);
  // Longer ones are cut in results.
  expect(SITE.title.length).toBeLessThanOrEqual(60);
  expect(SITE.description.length).toBeLessThanOrEqual(160);
  await expect(page.locator("#about")).toContainText("ResumeLah is a free resume builder");
  for (const { question, answer } of FAQS) {
    await expect(page.locator("#faq")).toContainText(question);
    await expect(page.locator("#faq")).toContainText(answer);
  }
  // The example is a picture: its name is no heading of ours, its links lead nowhere.
  await expect(page.locator(".resume-frame")).toHaveAttribute("data-nosnippet", "");
  await expect(page.locator(".resume-frame a")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveCount(1);
});

test("the structured data is valid JSON and says what the page says", async ({ page }) => {
  await page.goto("/");
  const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((text) => JSON.parse(text));
  const nodes = blocks.flatMap((block) => block["@graph"] ?? [block]);
  expect(nodes.map((node) => node["@type"]).sort()).toEqual(["FAQPage", "Organization", "WebApplication", "WebSite"]);
  expect(nodes.find((node) => node["@type"] === "FAQPage").mainEntity).toHaveLength(FAQS.length);
});

for (const path of ["/", "/resume"]) {
  test(`a link to ${path} shares with a picture, once`, async ({ page, request }) => {
    await page.goto(path);
    for (const name of ["og:title", "og:description", "og:site_name", "og:locale", "og:url", "og:image"]) {
      await expect(page.locator(`meta[property="${name}"]`), name).toHaveCount(1);
    }
    const title = await page.locator('meta[property="og:title"]').getAttribute("content");
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title!);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveCount(1);
    const image = new URL((await page.locator('meta[property="og:image"]').getAttribute("content"))!);
    const picture = await request.get(image.pathname + image.search);
    expect(picture.headers()["content-type"]).toBe("image/png");
  });
}

test("the sitemap lists only pages that ask to be indexed", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  expect(paths).toContain("/");
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index/);
  }
  await page.goto("/resume");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^noindex/);
});

test("crawlers are let in everywhere but the API, by one rule", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots.match(/^User-Agent:/gim)).toHaveLength(1);
  expect(robots).toMatch(/^User-Agent: \*$/im);
  expect(robots).toMatch(/^Disallow: \/api\/$/m);
  expect(robots).toMatch(/^Sitemap: http.*\/sitemap\.xml$/m);
  const llms = await (await request.get("/llms.txt")).text();
  for (const { answer } of FAQS) expect(llms).toContain(answer);
  expect((await request.get("/icon.svg")).ok()).toBe(true);
});
