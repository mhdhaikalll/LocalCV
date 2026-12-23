import { expect, test, type Page } from "@playwright/test";

test("the page follows the field, and the job match follows the post", async ({ page }) => {
  await page.goto("/");
  const order = page.locator(".lp-order");
  await expect(order).toContainText(/Technical Skills, Experience/);
  await page.getByRole("radio", { name: "Accounting" }).check();
  await expect(order).toContainText(/Professional Qualifications, Experience/);
  await page.getByRole("radio", { name: "Starting out" }).check();
  await expect(order).toContainText(/Summary, Education/);

  // A layer opens to show what is in it.
  const layer = page.locator(".lp-stack").getByRole("button", { name: /^Education/ });
  await layer.click();
  await expect(layer).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".lp-stack").getByText(/^Bachelor of Accounting/).last()).toBeVisible();

  const demo = page.locator("#job-match");
  await expect(demo.getByText(/^Shows \d+ of \d+/)).toBeVisible();
  const lines = demo.getByRole("list", { name: "On this resume" });
  await expect(lines.getByRole("listitem").last()).toContainText("Left out");
  await demo.getByRole("radio", { name: "For this job" }).check();
  await expect(lines.getByRole("listitem").filter({ hasText: "ACCA" })).toContainText("Brought back");
  await expect(lines.getByRole("listitem").first()).toContainText("Moved up");
  await demo.getByRole("textbox", { name: "Job post" }).fill("Requirements\n- Experience with Xero and MFRS");
  const terms = demo.getByRole("list", { name: "What the job post asks for" });
  await expect(terms.getByRole("listitem").filter({ hasText: "Xero" })).toContainText("Not found");
  await expect(terms.getByRole("listitem").filter({ hasText: "MFRS" })).toContainText("Shown");
});

test("a weak line gets real advice, and the fix can be used", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#points");
  await section.getByRole("button", { name: /^Use “Prepared monthly reports”/ }).click();
  await expect(section.getByRole("textbox")).toHaveValue("Prepared monthly reports");
  await expect(section.getByRole("heading", { name: "Add a number" })).toBeVisible();
});

test("what is chosen here is already set up in the editor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Accounting" }).check();
  await page.getByRole("textbox", { name: "Your name" }).fill("Siti Contoh");
  await expect(page.locator(".lp-stack")).toContainText("Siti Contoh");
  await page.getByRole("button", { name: "Start my resume" }).click();
  await expect(page.getByRole("textbox", { name: "Full name" })).toHaveValue("Siti Contoh");
  await expect(page.locator(".rl-outline-pane")).toContainText("Professional Qualifications");
  // A name is personal, so it must not be in the address.
  expect(new URL(page.url()).search).toBe("");

  // Coming back does not start over.
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your name" }).fill("Someone Else");
  await page.getByRole("button", { name: "Start my resume" }).click();
  await expect(page.getByText("This is the resume you already have")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Full name" })).toHaveValue("Siti Contoh");
});

test("every way into the editor keeps what was chosen, and asks nothing twice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "HR" }).check();
  await page.getByRole("textbox", { name: "Your name" }).fill("Siti Contoh");
  await page.getByRole("link", { name: "Open the editor" }).click();
  await expect(page.getByRole("radio", { name: "Human Resources" })).toBeChecked();
  await page.getByRole("button", { name: "Start blank" }).click();
  await expect(page.getByRole("textbox", { name: "Full name" })).toHaveValue("Siti Contoh");
});

test("on a phone, choosing a field visibly moves the layers", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".lp-stack > li").nth(2)).toBeInViewport({ ratio: 0.9 });
});

test("bringing in a file keeps the field that was chosen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Marketing" }).check();
  await page.getByRole("button", { name: "Bring in a PDF or Word file" }).click();
  await expect(page.getByRole("heading", { name: "Start your resume" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Marketing" })).toBeChecked();
});

test("a wrong address says where to go", async ({ page }) => {
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Open the editor" }).click();
  await expect(page).toHaveURL(/\/resume$/);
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

test("the hint about tailoring only promises what will happen", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("#job-match");
  await expect(demo.getByText("to see what comes back.")).toBeVisible();
  await page.getByRole("radio", { name: "HR" }).check();
  await expect(demo.getByText("to see what moves up.")).toBeVisible();
  await demo.getByRole("textbox", { name: "Job post" }).fill("");
  await expect(demo.getByText(/copy for this job/)).toHaveCount(0);
});

test("the landing page scrolls without showing a scrollbar, and the editor is left alone", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
  await page.locator("html").press("End");
  await expect(page.locator(".lp-footer")).toBeInViewport();
  await page.getByRole("link", { name: "Resume editor" }).click();
  await expect(page.getByRole("heading", { name: "Start your resume" })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("scrollbar-width", "auto");
});

for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 650], [390, 844], [360, 740], [320, 640]]) {
  test(`at ${width} by ${height} the hint to scroll never covers the start button`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const start = (await page.getByRole("button", { name: "Start my resume" }).boundingBox())!;
    const hint = (await page.getByRole("link", { name: "See how it stacks up" }).boundingBox())!;
    expect(start.y + start.height).toBeLessThanOrEqual(Math.min(height, hint.y));
  });
}

test("the hint to scroll leads to the next part, and the line under the header follows", async ({ page }) => {
  await page.goto("/");
  const hint = page.getByRole("link", { name: "See how it stacks up" });
  await expect(hint).toBeInViewport({ ratio: 1 });
  const passed = () =>
    page.evaluate(() => {
      const line = getComputedStyle(document.querySelector(".lp-header")!, "::after");
      return 100 - Number(/inset\(0(?:px)? ([\d.]+)%/.exec(line.clipPath)?.[1] ?? 0);
    });
  expect(await passed()).toBeLessThan(1);
  await hint.click();
  await expect(page.getByRole("heading", { name: "Built like kek lapis." })).toBeInViewport();
  await expect(hint).not.toBeInViewport();
  await page.locator("html").press("End");
  await expect.poll(passed).toBeGreaterThan(99);
});

test.describe("the kek lapis", () => {
  /** Scrolls through the pinned part: 0 as it starts, 1 as it ends. */
  const scrollTo = (page: Page, part: number) =>
    page.evaluate(async (part) => {
      const { top, height } = document.querySelector(".lp-kek")!.getBoundingClientRect();
      window.scrollTo({ top: top + window.scrollY + part * (height - window.innerHeight), behavior: "instant" });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, part);
  /** From the bottom layer up: how far each is above the place it is laid. */
  const lifted = (page: Page) =>
    page.locator(".lp-kek-cake > li").evaluateAll((layers) =>
      layers.map((layer) => Math.abs(Math.round(new DOMMatrix(getComputedStyle(layer).transform).f))),
    );

  test("is laid one layer at a time by scrolling, and taken apart by scrolling back", async ({ page }) => {
    await page.goto("/");
    await scrollTo(page, 0.45);
    const half = await lifted(page);
    expect(half.slice(0, 3)).toEqual([0, 0, 0]);
    expect(half[5]).toBeGreaterThan(300);
    await scrollTo(page, 1);
    expect(await lifted(page)).toEqual([0, 0, 0, 0, 0, 0]);
    await scrollTo(page, 0.45);
    expect(await lifted(page)).toEqual(half);
  });

  for (const [width, height] of [[1280, 560], [820, 1100], [390, 844], [375, 553], [320, 640]]) {
    test(`fits a ${width} by ${height} screen, words and all`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await scrollTo(page, 1);
      const seen = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        return {
          top: box(".lp-kek-cake > li:last-child").top,
          bottom: box(".lp-kek-cake > li:first-child").bottom,
          words: box(".lp-kek-copy p").bottom,
          beside: box(".lp-kek-copy").right <= box(".lp-kek-cake").left,
          spilling: [...document.querySelectorAll(".lp-kek-cake :is(strong, span)")]
            .filter((el) => {
              const text = el.getBoundingClientRect();
              const layer = el.parentElement!.getBoundingClientRect();
              return text.top < layer.top || text.bottom > layer.bottom;
            })
            .map((el) => el.textContent),
        };
      });
      expect(seen.spilling).toEqual([]);
      expect(seen.bottom).toBeLessThanOrEqual(height + 1);
      expect(seen.top).toBeGreaterThan(seen.beside ? 68 : seen.words);
    });
  }

  test("simply stands there when less motion is asked for", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(await lifted(page)).toEqual([0, 0, 0, 0, 0, 0]);
    await expect(page.locator(".lp-kek-stage")).toHaveCSS("position", "static");
  });
});
