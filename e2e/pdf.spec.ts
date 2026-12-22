import { expect, test } from "@playwright/test";
import { TEMPLATE_SPECS } from "../src/lib/render/specs";
import { v1State, type SampleSize } from "./samples";
import { openStudio, previewPages, printPdf } from "./studio";

/** A 2 x 2 px red square. */
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==";

const SIZES: SampleSize[] = ["short", "two-page", "long"];
const squash = (text: string) => text.replace(/\s+/g, "");

for (const spec of Object.values(TEMPLATE_SPECS)) {
  for (const size of SIZES) {
    test(`${spec.id}, ${size}: the PDF is what the preview shows`, async ({ page }) => {
      await openStudio(page, size, { templateId: spec.id });
      const preview = await previewPages(page);
      const pdf = await printPdf(page);

      expect(pdf.pages).toHaveLength(preview.length);
      if (size === "short") expect(preview).toHaveLength(1);
      if (size === "long") expect(preview.length).toBeGreaterThan(2);

      // Every point is there once, on the page the preview puts it on.
      const { experience } = v1State(size).state.document;
      const ids = experience.flatMap((job) => job.bullets.map((text) => text.split(" ")[0]));
      const pageOf = (pages: string[], id: string) =>
        pages.flatMap((text, i) => (new RegExp(`\\b${id}\\b`).test(text) ? [i] : []));
      for (const id of ids) {
        expect(pageOf(pdf.pages, id), id).toHaveLength(1);
        expect(pageOf(pdf.pages, id), id).toEqual(pageOf(preview, id));
      }

      if (spec.parseSafety === "high") {
        // Reading order: header, then each section and its content in turn.
        const expected = [
          "Nur Contoh", "Senior Accountant", "nur@example.com", "Summary", "Closes on time",
          "Experience", ...ids, "Education", "Universiti Contoh", "CGPA: 3.72",
          "Projects", "Close Tracker", "Skills", "SAP, Excel, Power BI", "Certifications",
          "ACCA Global", "Languages", "Malay, English", "Interests", "Badminton",
        ].map((part) => squash(part).toLowerCase());
        const text = squash(pdf.text).toLowerCase();
        let from = 0;
        for (const part of expected) {
          const at = text.indexOf(part, from);
          expect(at, `"${part}" after position ${from}`).toBeGreaterThanOrEqual(from);
          from = at + part.length;
        }
      }
    });
  }
}

test("no line sticks out of a sheet, and entries that fit are not split", async ({ page }) => {
  await openStudio(page, "long");
  const problems = await page.locator(".rl-preview-pane .resume-page").evaluateAll((sheets) => {
    const found: string[] = [];
    const seen = new Map<string, number>();
    sheets.forEach((sheet, index) => {
      const box = sheet.getBoundingClientRect();
      for (const piece of sheet.querySelectorAll<HTMLElement>("[data-piece]")) {
        const rect = piece.getBoundingClientRect();
        if (rect.bottom > box.bottom || rect.right > box.right) found.push(`out: ${piece.dataset.piece}`);
      }
      for (const [, job] of (sheet as HTMLElement).innerText.matchAll(/J(\d+)P\d+/g)) {
        if (seen.has(job) && seen.get(job) !== index) found.push(`split: job ${job}`);
        seen.set(job, index);
      }
    });
    return found;
  });
  expect(problems).toEqual([]);
});

test("the Export button prints the same sheets, with a file name", async ({ page }) => {
  await openStudio(page, "two-page");
  await page.evaluate(() => {
    window.print = () => {
      window.dispatchEvent(new Event("beforeprint"));
      const sheets = document.querySelectorAll("#resume-print .resume-page").length;
      Object.assign(window, { printed: { sheets, title: document.title } });
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  const title = await page.title();
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: "PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: unknown }).printed)).toEqual({
    sheets: 2,
    title: "nur-contoh-resume",
  });
  expect(await page.title()).toBe(title);
  await expect(page.locator("#resume-print")).toHaveCount(0);
});

test("the photo is in the PDF", async ({ page }) => {
  await openStudio(page, "short", { templateId: "photo-header" }, { photo: PHOTO });
  await expect(page.locator(".rl-preview-pane .resume-page img")).toHaveCount(1);
  expect((await printPdf(page)).images).toBe(1);
});
