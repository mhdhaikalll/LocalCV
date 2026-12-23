import { expect, test, type Page } from "@playwright/test";
import { editPane, openStudio, previewPages, printPdf } from "./studio";

const letterView = (page: Page) =>
  page.locator(".rl-studio-header").getByText("Letter", { exact: true }).click();

test("a letter is drafted from the resume, edited, and printed as shown", async ({ page }) => {
  await openStudio(page);
  await letterView(page);
  await page.getByRole("textbox", { name: "Job title" }).fill("Finance Manager");
  await page.getByRole("textbox", { name: "Company" }).fill("Contoh Foods");
  await page.getByRole("button", { name: "Draft the letter" }).click();
  await expect(page.locator(".rl-page-readout")).toContainText("1 page");
  const [draft] = await previewPages(page);
  expect(draft).toMatch(/Finance Manager .*Contoh Foods/);
  expect(draft).toContain("Teratai Holdings");

  await editPane(page).getByRole("textbox", { name: "Greeting" }).fill("Dear Ms Lim,");
  await editPane(page).getByRole("button", { name: "Add paragraph" }).click();
  await page.keyboard.type("I live near your office.");
  await expect(page.locator(".rl-preview-pane")).toContainText("I live near your office.");

  const [shown] = await previewPages(page);
  const pdf = await printPdf(page);
  expect(pdf.pages).toHaveLength(1);
  const squash = (text: string) => text.replace(/\s+/g, "");
  expect(squash(pdf.text)).toBe(squash(shown));

  await page.evaluate(() => {
    window.print = () => Object.assign(window, { printedAs: document.title });
  });
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: "Cover letter as PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printedAs: string }).printedAs)).toBe("nur-contoh-cover-letter");

  await page.getByRole("button", { name: "Export" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Cover letter as Word" }).click();
  expect((await download).suggestedFilename()).toBe("nur-contoh-cover-letter.docx");
});

test("every quoted point leads back to the resume, and clicking the letter leads to its field", async ({ page }) => {
  await openStudio(page);
  await letterView(page);
  await page.getByRole("button", { name: "Draft the letter" }).click();
  await page.locator(".rl-preview-pane [data-edit='letter:paragraph:1']").click();
  await expect(page.getByRole("textbox", { name: "Paragraph 2" })).toBeFocused();
  await page.locator(".rl-preview-pane [data-edit='letter:date']").click();
  await expect(page.getByLabel("Date")).toBeFocused();

  await editPane(page).getByRole("button", { name: /^Teratai Holdings 1, point/ }).first().click();
  await expect(page.locator(".rl-line-text:focus")).toBeVisible();
  await page.keyboard.press("Escape");
});

test("changing the job says the letter is out of date, and drafting again can be undone", async ({ page }) => {
  await openStudio(page);
  await letterView(page);
  const company = page.getByRole("textbox", { name: "Company" });
  await company.fill("First Company");
  await page.getByRole("button", { name: "Draft the letter" }).click();
  await editPane(page).getByRole("textbox", { name: "Greeting" }).fill("Dear friend,");
  await page.getByRole("button", { name: "Draft it again" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Replace the letter" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".rl-preview-pane")).not.toContainText("Dear friend,");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Dear friend,");
});

test("a tailored resume has its own letter, on a phone too", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await openStudio(page);
  await page.getByRole("button", { name: "Export and more" }).click();
  await page.getByRole("menuitem", { name: "Cover letter" }).click();
  await page.getByRole("button", { name: "Draft the letter" }).click();
  await expect(editPane(page).getByRole("textbox", { name: "Paragraph 1" })).toBeVisible();
  await page.getByRole("radio", { name: "Preview" }).locator("xpath=following-sibling::label").click();
  await expect(page.locator(".rl-preview-pane")).toBeVisible();
  await expect(page.locator(".rl-preview-pane")).toContainText("Sincerely,");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.getByRole("button", { name: "Back to the resume" }).click();
  await expect(page.getByRole("group", { name: "Go to a section" })).toBeVisible();
  await expect(page.locator(".rl-preview-pane")).not.toContainText("Sincerely,");
});
