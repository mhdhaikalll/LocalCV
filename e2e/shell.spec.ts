import { expect, test } from "@playwright/test";
import { editPane, openStudio } from "./studio";

test("hiding something offers an undo, which ends with the next edit", async ({ page }) => {
  await openStudio(page);
  await page.locator(".rl-outline-pane").getByRole("button", { name: /^Experience/ }).first().click();
  const toast = page.locator(".rl-toast");
  const hide = async () => {
    await editPane(page).getByRole("button", { name: /^Actions for Point 1/ }).first().click();
    await page.getByRole("menuitem", { name: "Hide in this resume" }).click();
  };
  await hide();
  await expect(toast).toContainText("Point 1 hidden");
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(toast).toHaveCount(0);
  await expect(editPane(page).locator(".rl-line-row[data-hidden]")).toHaveCount(0);

  await hide();
  await expect(toast).toBeVisible();
  await editPane(page).getByRole("textbox", { name: "Job title" }).first().click();
  await page.keyboard.type("x");
  await expect(toast).toHaveCount(0);
  await expect(editPane(page).locator(".rl-line-row[data-hidden]")).toHaveCount(1);
});

test("the sections can be walked through one after another", async ({ page }) => {
  await openStudio(page);
  const steps = page.getByRole("navigation", { name: "Previous and next section" });
  for (let i = 0; i < 30; i++) {
    const next = steps.getByRole("button", { name: /^Next: / });
    if (!(await next.count())) break;
    const title = (await next.innerText()).replace(/^Next: /, "").trim();
    await next.click();
    await expect(page.getByRole("textbox", { name: "Section heading" })).toHaveValue(title);
  }
  await steps.getByRole("button", { name: "Check my resume" }).click();
  await expect(editPane(page)).toContainText("out of 100");
});

test("the preview zooms without changing the pages", async ({ page }) => {
  await openStudio(page, "two-page");
  const sheet = page.locator(".rl-preview-pane .resume-page").first();
  const readout = page.locator(".rl-page-readout [role=status]");
  const [before, text] = [(await sheet.boundingBox())!.width, await readout.innerText()];
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(before * 1.2);
  await expect(readout).toHaveText(text);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(async () => Math.round((await sheet.boundingBox())!.width)).toBe(Math.round(before));
});

test("losing the connection is said, and writing goes on", async ({ page, context }) => {
  await openStudio(page);
  await context.setOffline(true);
  await expect(page.getByText("Offline", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Headline" }).fill("Written offline");
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  await context.setOffline(false);
  await expect(page.getByText("Offline", { exact: true })).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

  test("the strip reaches every section, and the sheet closes with a pull", async ({ page }) => {
    await openStudio(page);
    const strip = page.getByRole("group", { name: "Go to a section" });
    const last = strip.getByRole("button").last();
    const title = (await last.innerText()).trim();
    await last.tap();
    await expect(last).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("textbox", { name: "Section heading" })).toHaveValue(title);

    await page.getByRole("button", { name: "Sections", exact: true }).tap();
    const sheet = page.getByRole("dialog", { name: "Sections" });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(300);
    const box = (await sheet.locator(".rl-drawer-header").boundingBox())!;
    await page.mouse.move(box.x + 120, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 180, { steps: 6 });
    await page.mouse.up();
    await expect(sheet).toBeHidden();
  });
});

test("if the editor breaks, it says the resume is safe and can recover", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("textbox", { name: "Headline" }).fill("Kept through a crash");
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  // The score is the only <strong> on the way, so only the check panel breaks.
  await page.evaluate(() => {
    const create = Document.prototype.createElement;
    Document.prototype.createElement = function (this: Document, tag: string, options?: ElementCreationOptions) {
      if (tag === "strong") throw new Error("broken on purpose");
      return create.call(this, tag, options);
    } as typeof create;
    window.addEventListener("repair", () => (Document.prototype.createElement = create));
  });
  await page.locator(".rl-studio-header").getByText(/^Check/).click();
  await expect(page.getByRole("heading", { name: "The editor stopped working." })).toBeVisible();
  await expect(page.getByText("Your resume is safe")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download a backup" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("repair")));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Kept through a crash");
});
