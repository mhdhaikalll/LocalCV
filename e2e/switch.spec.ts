import { expect, test, type Page } from "@playwright/test";
import { EXAMPLES } from "../src/lib/examples/people";
import { PHOTO, v1State } from "./samples";
import { editPane, openStudio, previewPages } from "./studio";

const V1_KEY = "rm.resume.v1";

/** What someone who used every feature of the previous editor has stored. */
function fullV1() {
  const stored = v1State("short", { templateId: "photo-header" }, { photo: PHOTO });
  Object.assign(stored.state, {
    jobDescription: `Finance Manager\n\nRequirements\n- MFRS and consolidation\n- Experience with SAP`,
    coverLetter: {
      version: 1,
      recipient: { name: "Ms Lim", title: "Finance Director", company: "Contoh Foods" },
      jobTitle: "Finance Manager",
      company: "Contoh Foods",
      date: "2026-10-24",
      subject: "Application for Finance Manager",
      greeting: "Dear Ms Lim,",
      paragraphs: ["My letter from the previous editor.", "It has a second paragraph."],
      signOff: "Sincerely,",
      signature: "Nur Contoh",
      tone: "direct",
    },
  });
  return JSON.stringify(stored);
}

async function openWith(page: Page, stored: string) {
  await page.goto("/robots.txt");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [V1_KEY, stored]);
  await page.goto("/resume");
  await expect(page.locator(".rl-page-readout [role=status]")).toBeAttached();
}
const v1Of = (page: Page) => page.evaluate((key) => localStorage.getItem(key), V1_KEY);
const saved = (page: Page) => expect(page.locator(".rl-save-text")).toHaveText("Saved");
const view = (page: Page, name: string) =>
  page.locator(".rl-studio-header").getByText(name, { exact: true }).click();
const resumeMenu = (page: Page) => page.getByRole("button", { name: /^Resume: / });

/** Replace what is stored with something this version cannot read. */
const damageStorage = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const request = indexedDB.open("resumelah");
        request.onerror = () => fail(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("workspace", "readwrite");
          const store = tx.objectStore("workspace");
          const read = store.get("current");
          read.onsuccess = () => store.put({ ...read.result, workspace: { version: 99 } }, "current");
          tx.oncomplete = () => (db.close(), done());
          tx.onabort = () => fail(tx.error);
        };
      }),
  );

test("everything from the previous editor is there, and its own data is untouched", async ({ page }) => {
  const stored = fullV1();
  await openWith(page, stored);
  await expect(page.locator(".rl-preview-pane .resume-page img")).toHaveCount(1);
  const text = (await previewPages(page)).join(" ");
  const { document } = v1State("short").state;
  for (const part of [
    document.contact.name, document.contact.phone, document.summary,
    ...document.experience.flatMap((job) => [job.role, job.company, ...job.bullets]),
    "Universiti Contoh", "CGPA: 3.72", "Close Tracker", "Used by nine people.",
    "Power BI", "Consolidation", "ACCA Global", "Malay", "Badminton",
  ]) {
    expect(text).toContain(part.replace(/\s+/g, " "));
  }

  // The job post became a tailored resume, and the letter came with it.
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: "Finance Manager at Contoh Foods" }).click();
  await view(page, "Tailor");
  await expect(editPane(page)).toContainText("Consolidation");
  await view(page, "Letter");
  const letter = (await previewPages(page)).join(" ");
  for (const part of ["Ms Lim", "Finance Director", "24 October 2026", "previous editor", "second paragraph"]) {
    expect(letter).toContain(part);
  }

  await view(page, "Write");
  await editPane(page).getByRole("textbox", { name: "Headline" }).fill("Changed here");
  await saved(page);
  await page.reload();
  await expect(page.locator(".rl-preview-pane")).toContainText("Changed here");
  await expect(page.getByText("The previous editor has a version")).toHaveCount(0);
  expect(await v1Of(page)).toBe(stored);
});

test("work done in the previous editor after going back to it is offered, not lost", async ({ page }) => {
  const stored = fullV1();
  await openWith(page, stored);
  await saved(page);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [V1_KEY, stored.replace("Nur Contoh", "Nur Later")],
  );
  await page.reload();
  await expect(page.getByText("The previous editor has a version")).toBeVisible();
  await expect(page.locator(".rl-preview-pane")).toContainText("Nur Contoh");
  await page.getByRole("button", { name: "Use that version" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Nur Later");
  await expect(page.getByText("The previous editor has a version")).toHaveCount(0);
});

test("the old address leads to the editor", async ({ page }) => {
  await page.goto("/studio");
  await expect(page).toHaveURL(/\/resume$/);
});

test("a new visitor chooses a field and starts typing", async ({ page }) => {
  await page.goto("/resume");
  await expect(page.getByRole("heading", { name: "Start your resume" })).toBeVisible();
  // With the keyboard alone.
  await page.getByRole("radio", { name: "Accounting" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "Accounting" })).toBeChecked();
  await page.getByRole("button", { name: "Start blank" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
  await page.keyboard.type("Aisyah Contoh");
  await expect(page.locator(".rl-outline-pane")).toContainText("Professional Qualifications");
  // Clearing it again must not bring the first screen back.
  await page.getByRole("textbox", { name: "Full name" }).fill("");
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
  await page.getByRole("button", { name: "Export" }).click();
  await expect(page.getByRole("menuitem", { name: "PDF", exact: true })).toBeDisabled();
});

test("an example says it is one until it is replaced", async ({ page }) => {
  await page.goto("/resume");
  await page.getByRole("radio", { name: "IT" }).click();
  await page.getByRole("button", { name: "See an example" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText(EXAMPLES.it.name);
  await expect(page.getByText("This is an example")).toBeVisible();
  await page.getByRole("button", { name: "Start my own" }).click();
  await expect(page.getByText("This is an example")).toHaveCount(0);
  await expect(page.locator(".rl-preview-pane")).not.toContainText(EXAMPLES.it.name);
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
});

test("a PDF made here can be imported, and the import undone", async ({ page, browser }) => {
  const maker = await browser.newPage();
  await openStudio(maker, "short");
  const pdf = await maker.pdf({ preferCSSPageSize: true, printBackground: true });
  await maker.close();

  await openStudio(page, "short", {}, { name: "Someone Else" });
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: "Import a resume or backup" }).click();
  await page.getByLabel("Resume file").setInputFiles({
    name: "old resume.pdf", mimeType: "application/pdf", buffer: pdf,
  });
  const review = page.getByRole("dialog", { name: "Check what was found" });
  await expect(review).toContainText("It will replace your resume");
  await expect(page.locator(".rl-preview-pane")).toContainText("Someone Else");
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByText("Imported from old resume.pdf").first()).toBeVisible();
  await expect(page.locator(".rl-preview-pane")).toContainText("Nur Contoh");
  await expect(page.locator(".rl-preview-pane")).toContainText("Teratai Holdings 1");

  await page.getByRole("button", { name: "Undo import" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Someone Else");

  // The copy from before the import is there too.
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: "Earlier versions" }).click();
  await page.getByRole("button", { name: /^Go back to: Before import/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".rl-preview-pane")).toContainText("Someone Else");
});

test("a Word file and a backup can be imported from the first screen", async ({ page }) => {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const lines = [
    "Aina Contoh", "aina@example.com", "EXPERIENCE", "Accountant, Teratai Holdings", "2019 - 2024",
    "- Closed the books in five days", "EDUCATION", "Universiti Contoh", "2015 - 2019",
  ];
  zip.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`);
  const docx = await zip.generateAsync({ type: "nodebuffer" });

  await page.goto("/resume");
  await page.getByLabel("Resume file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert").filter({ hasText: /\w/ }).first()).toBeVisible();
  await page.getByLabel("Resume file").setInputFiles({ name: "aina.docx", mimeType: "application/octet-stream", buffer: docx });
  await page.getByRole("button", { name: "Use this resume" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Aina Contoh");
  await expect(page.locator(".rl-preview-pane")).toContainText("Closed the books in five days");

  await editPane(page).getByRole("textbox", { name: "Headline" }).fill("Kept in the backup");
  await page.getByRole("button", { name: "Export" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /^Backup/ }).click();
  const backup = await (await download).path();
  await page.evaluate(() => new Promise((done) => { const r = indexedDB.deleteDatabase("resumelah"); r.onsuccess = r.onblocked = done; }));
  await page.goto("about:blank");
  await page.goto("/resume");
  await page.getByLabel("Resume file").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: (await import("node:fs")).readFileSync(backup) });
  await expect(page.locator(".rl-preview-pane")).toContainText("Kept in the backup");
});

test("saved data that cannot be opened is kept, and there is a way on", async ({ page }) => {
  await openWith(page, fullV1());
  await saved(page);
  await damageStorage(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your saved resume could not be opened" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the saved data" }).click();
  expect((await download).suggestedFilename()).toBe("resumelah-unreadable.json");
  await page.getByRole("button", { name: "Use the previous editor's copy" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("Nur Contoh");
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: "Earlier versions" }).click();
  await page.getByRole("button", { name: /^Go back to: Could not be opened/ }).click();
  await expect(page.getByText("This one could not be opened.")).toBeVisible();
});
