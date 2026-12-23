import { expect, test } from "@playwright/test";
import { announcer, editPane, openStudio, previewPages, printPdf } from "./studio";

test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

const noSidewaysScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("edit, move, hide and add on a 375 px screen, by tapping only", async ({ page }) => {
  await openStudio(page);
  expect(await noSidewaysScroll(page)).toBe(true);

  await page.getByRole("button", { name: "Sections" }).tap();
  const sheet = page.getByRole("dialog", { name: "Sections" });
  await sheet.getByRole("button", { name: /^Experience/ }).first().tap();
  await expect(sheet).toBeHidden();

  await editPane(page).getByRole("textbox", { name: "Point 1", exact: true }).tap();
  await expect(page.locator(".rl-line-text:focus")).toBeVisible();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Tapped.");

  await page.getByRole("button", { name: /^Actions for Point 1/ }).tap();
  await page.getByRole("menuitem", { name: "Move down" }).tap();
  await expect(announcer(page)).toContainText("Moved to position 2 of 3");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: /^Actions for Point 3/ }).first().tap();
  await page.getByRole("menuitem", { name: "Hide in this resume" }).tap();
  await editPane(page).getByRole("button", { name: "Add point" }).first().tap();
  await page.keyboard.type("Added on a phone");
  expect(await noSidewaysScroll(page)).toBe(true);

  await page.getByRole("radio", { name: "Preview" }).locator("xpath=following-sibling::label").tap();
  await expect(page.locator(".rl-preview-pane")).toBeVisible();
  const [text] = await previewPages(page);
  expect(text).toContain("Tapped.");
  expect(text).toContain("Added on a phone");
  expect(text).not.toContain("J1P3");
  expect(await noSidewaysScroll(page)).toBe(true);

  // Tapping a line goes back to editing it.
  await page.locator(".rl-preview-pane li", { hasText: "Tapped." }).tap();
  await expect(page.locator(".rl-line-text:focus")).toContainText("Tapped.");
});

test("design works on a phone, and the PDF is right while the preview is hidden", async ({ page }) => {
  await openStudio(page, "two-page");
  await page.getByRole("radio", { name: "Design" }).locator("xpath=following-sibling::label").tap();
  await editPane(page).getByRole("button", { name: /^Two-Column/ }).tap();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expect(page.locator(".rl-page-readout [role=status]")).toHaveText(/pages/);
  const sheets = await page.locator(".rl-preview-pane .resume-page").count();
  expect((await printPdf(page)).pages).toHaveLength(sheets);
});

test("every control is big enough to tap", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Sections" }).tap();
  await page.getByRole("dialog").getByRole("button", { name: /^Experience/ }).first().tap();
  await expect(page.getByRole("dialog")).toBeHidden();
  const small = () =>
    page
      .locator(
        ["edit-pane", "studio-header", "pane-tabs", "strip", "page-readout", "toast"]
          .map((part) => `.rl-${part} button:visible`)
          .join(", "),
      )
      .evaluateAll((buttons) =>
        buttons.flatMap((button) => {
          const { width, height } = button.getBoundingClientRect();
          const name = button.getAttribute("aria-label") ?? button.textContent;
          return width < 43.5 || height < 43.5 ? [`${name}: ${width}x${height}`] : [];
        }),
      );
  expect(await small(), "write").toEqual([]);
  await page.locator(".rl-edit-pane").getByRole("button", { name: /^Actions for Point 1/ }).first().tap();
  await page.getByRole("menuitem", { name: "Hide in this resume" }).tap();
  await expect(page.locator(".rl-toast")).toBeVisible();
  expect(await small(), "undo message").toEqual([]);
  for (const mode of ["Tailor", "Design", "Check", "Preview"]) {
    await page.locator(".rl-pane-tabs").getByText(mode).tap();
    expect.soft(await small(), mode).toEqual([]);
  }
});
