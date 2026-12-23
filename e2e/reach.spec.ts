import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";
import { PHOTO } from "./samples";
import { announcer, editPane, openStudio, previewPages } from "./studio";

const headings = (page: Page) =>
  page.locator(".rl-preview-pane .resume-page h2").allInnerTexts();
const exportAs = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Export" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name, exact: true }).click();
  return download;
};

test("a new resume starts from a speciality, and keeps it", async ({ page }) => {
  await page.goto("/resume");
  await page.getByRole("radio", { name: "Engineering" }).click();
  await expect(page.getByLabel("Speciality")).toHaveCount(0);
  await page.getByRole("radio", { name: "IT", exact: true }).click();
  await page.getByRole("combobox", { name: "Speciality" }).click();
  await page.getByRole("option", { name: "Data" }).click();
  await page.getByRole("button", { name: "See an example" }).click();
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  const before = await headings(page);
  expect(before.length).toBeGreaterThan(4);

  // It is still there after a reload.
  await page.reload();
  await expect(page.locator(".rl-page-readout [role=status]")).toBeAttached();
  expect(await headings(page)).toEqual(before);
});

test("headings turn Malay and back, and the user's own text stays", async ({ page }) => {
  await openStudio(page);
  const before = await headings(page);
  await page.locator(".rl-studio-header").getByText("Design", { exact: true }).click();
  const language = page.getByRole("combobox", { name: "Language of headings" });
  await language.click();
  await page.getByRole("option", { name: "Bahasa Malaysia" }).click();
  await expect.poll(async () => (await headings(page)).join(" ").toLowerCase()).toContain("pengalaman kerja");
  expect((await previewPages(page)).join(" ")).toContain("Reconciled 45 vendor accounts");
  await language.click();
  await page.getByRole("option", { name: "English" }).click();
  await expect.poll(() => headings(page)).toEqual(before);
});

test("the Word file has the resume, its photo and a useful name", async ({ page }) => {
  await openStudio(page, "short", { templateId: "photo-header" }, { photo: PHOTO });
  const download = await exportAs(page, "Word");
  expect(download.suggestedFilename()).toBe("nur-contoh-resume.docx");
  await expect(announcer(page)).toHaveText("Word file saved");
  const zip = await JSZip.loadAsync(await readFile(await download.path()));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toContain("Nur Contoh");
  expect(xml).toContain("Reconciled 45 vendor accounts");
  const png = await zip.file("word/media/photo1.png")!.async("nodebuffer");
  expect(png.subarray(1, 4).toString()).toBe("PNG");
});

test("the Word file can be imported again", async ({ page }) => {
  await openStudio(page);
  const path = await (await exportAs(page, "Word")).path();
  await page.getByRole("button", { name: /^Resume: / }).click();
  await page.getByRole("menuitem", { name: "Import a resume or backup" }).click();
  await page.getByLabel("Resume file").setInputFiles({
    name: "resume.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await readFile(path),
  });
  const review = page.getByRole("dialog", { name: "Check what was found" });
  await expect(review).toBeVisible();
  await expect(review).toContainText("Nur Contoh");
  await expect(editPane(page)).toBeAttached();
});
