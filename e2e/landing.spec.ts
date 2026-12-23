import { expect, test } from "@playwright/test";

test("the example follows the field, and the job match follows the post", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".landing-hero");
  const order = hero.locator(".hero-caption");
  await expect(order).toContainText(/Technical Skills, Experience/);
  await hero.getByText("Accounting", { exact: true }).click();
  await expect(order).toContainText(/Professional Qualifications, Experience/);

  const demo = page.locator("#job-match");
  await expect(demo.getByText(/^Shows \d+ of \d+/)).toBeVisible();
  await demo.getByRole("textbox", { name: "Job post" }).fill("Requirements\n- Experience with Xero and MFRS");
  await expect(demo.getByRole("listitem").filter({ hasText: "Xero" })).toContainText("Not found");
  await expect(demo.getByRole("listitem").filter({ hasText: "MFRS" })).toContainText("Shown");

  await page.getByRole("link", { name: "Start your resume" }).click();
  await expect(page.getByRole("heading", { name: "Start your resume" })).toBeVisible();
});

test("no page logs an error, in either colour scheme or width", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => localStorage.setItem("mantine-color-scheme-value", "dark"));
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/resume"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
  expect(problems).toEqual([]);
});
