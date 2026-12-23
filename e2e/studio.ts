import { expect, type Page } from "@playwright/test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { v1State, type SampleSize } from "./samples";

/** Open the editor on a resume stored by the previous one. */
export async function openStudio(
  page: Page,
  size: SampleSize = "short",
  settings: Record<string, unknown> = {},
  contact: Record<string, unknown> = {},
): Promise<void> {
  // AI is off unless a test stands in for it (`page.route` goes before this), so
  // a key in this machine's `.env` changes no result and is never spent.
  await page.context().route("**/api/ai/suggest", (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { enabled: false } }) : route.abort(),
  );
  await page.addInitScript(
    (stored) => localStorage.setItem("rm.resume.v1", stored),
    JSON.stringify(v1State(size, settings, contact)),
  );
  await page.goto("/resume");
  await expect(page.locator(".rl-page-readout [role=status]")).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

/** Page count and text of the PDF Chrome makes when this page is printed. */
export async function printPdf(page: Page): Promise<{ pages: string[]; text: string; images: number }> {
  const data = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pdf = await getDocument({ data: new Uint8Array(data), verbosity: 0 }).promise;
  const pages: string[] = [];
  let images = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const sheet = await pdf.getPage(i);
    const { fnArray } = await sheet.getOperatorList();
    images += fnArray.filter((fn) => fn === OPS.paintImageXObject).length;
    const content = await sheet.getTextContent();
    pages.push(
      content.items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? " " : "") : ""))
        .join("")
        .replace(/\s+/g, " "),
    );
  }
  return { pages, text: pages.join(" "), images };
}

/** Text of the preview, page by page. */
export function previewPages(page: Page): Promise<string[]> {
  return page
    .locator(".rl-preview-pane .resume-page")
    .evaluateAll((sheets) =>
      sheets.map((sheet) => (sheet as HTMLElement).innerText.replace(/\s+/g, " ")),
    );
}

export const editPane = (page: Page) => page.locator(".rl-edit-pane");
export const announcer = (page: Page) => page.getByTestId("announcer");
/** Text of the open entry's points, in order. */
export const lineTexts = (page: Page) =>
  editPane(page).locator(".rl-line-row .rl-line-main .rl-line").allInnerTexts();
