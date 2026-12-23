import { expect, test, type Page } from "@playwright/test";
import type { Workspace } from "../src/lib/model";
import { LAYOUTS, PEOPLE, running, type SampleEntry, type SamplePerson } from "./import-samples";
import { announcer, openStudio, previewPages } from "./studio";

const MARGIN = { top: "20mm", bottom: "20mm", left: "18mm", right: "18mm" };

async function pdfOf(page: Page, html: string, tagged: boolean, header = ""): Promise<Buffer> {
  await page.setContent(html);
  return header
    ? page.pdf({
        format: "A4", margin: MARGIN, tagged, displayHeaderFooter: true,
        headerTemplate: `<div style="font-size:9px;margin-left:18mm">${header}</div>`,
        footerTemplate: `<div style="font-size:9px;margin-left:18mm">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
      })
    : page.pdf({ preferCSSPageSize: true, printBackground: true, tagged });
}

const choose = (page: Page, name: string, buffer: Buffer) =>
  page.getByLabel("Resume file").setInputFiles({ name, mimeType: "application/pdf", buffer });
const review = (page: Page) => page.getByRole("dialog", { name: "Check what was found" });

/** What the browser has stored, once it says it is saved. */
async function stored(page: Page): Promise<Workspace> {
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  return page.evaluate(
    () =>
      new Promise((done, fail) => {
        const request = indexedDB.open("resumelah");
        request.onerror = () => fail(request.error);
        request.onsuccess = () => {
          const read = request.result.transaction("workspace").objectStore("workspace").get("current");
          read.onsuccess = () => (request.result.close(), done(read.result.workspace));
        };
      }),
  );
}

const plain = (text: { text: string }[]) => text.map((run) => run.text).join("");
const fold = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** One line for each thing a person has, so a failure shows exactly what is off. */
function expected(person: SamplePerson): string[] {
  const entry = (role: string) => (e: SampleEntry) =>
    [role, e.title, e.organisation ?? "", e.location ?? "", e.start ?? "", e.end ?? "", ...(e.facts ?? []).flat(), ...(e.points ?? [])].join(" | ");
  return [
    [person.name, person.headline, person.email, person.phone, person.location].join(" | "),
    person.summary,
    ...person.experience.map(entry("job")),
    ...person.education.map(entry("course")),
    ...(person.projects ?? []).map(entry("project")),
    ...person.skills.map(([group, items]) => `${group}: ${items.join("; ")}`),
    ...(person.certifications ?? []).map((c) => [c.name, c.issuer, c.date].join(" | ")),
    person.languages.join("; "),
  ].map(fold);
}

function actual({ profile }: Workspace, now: string): string[] {
  const { contact, sections } = profile;
  const of = (role: string) => sections.filter((section) => section.role === role);
  const entries = (role: string, name: string) =>
    of(role).flatMap((section) =>
      section.kind === "entries"
        ? section.items.map((e) =>
            [name, plain(e.title), e.organisation, e.location, e.start?.text ?? "", e.current ? now : (e.end?.text ?? ""),
              ...e.fields.flatMap(({ label, value }) => [label, value]),
              ...(e.summary.length ? [plain(e.summary)] : []), ...e.points.map(({ text }) => plain(text))].join(" | "))
        : [],
    );
  return [
    [contact.name, contact.headline, contact.email, contact.phone, contact.location].join(" | "),
    ...of("summary").flatMap((s) => (s.kind === "text" ? s.items.map(({ text }) => plain(text)) : [])),
    ...entries("experience", "job"),
    ...entries("education", "course"),
    ...entries("projects", "project"),
    ...of("skills").flatMap((s) => (s.kind === "skills" ? s.items.map(({ title, skills }) => `${title}: ${skills.map(({ text }) => text).join("; ")}`) : [])),
    ...of("certifications").flatMap((s) => (s.kind === "credentials" ? s.items.map((c) => [c.name, c.issuer, c.date?.text].join(" | ")) : [])),
    ...of("languages").flatMap((s) => (s.kind === "list" ? [s.items.map(({ text }) => text).join("; ")] : [])),
  ].map(fold);
}

for (const [name, layout] of Object.entries(LAYOUTS)) {
  test(`a PDF laid out with ${name} comes in complete`, async ({ page, browser }) => {
    const maker = await browser.newPage();
    for (const [i, person] of Object.values(PEOPLE).entries()) {
      const pdf = await pdfOf(maker, layout(person), i === 1);
      await page.goto("/resume");
      if (i === 0) await page.getByRole("radio", { name: "Accounting" }).click();
      else {
        await page.getByRole("button", { name: /^Resume: / }).click();
        await page.getByRole("menuitem", { name: "Import a resume or backup" }).click();
      }
      await choose(page, `${name}.pdf`, pdf);
      await review(page).getByRole("button", { name: i === 0 ? "Use this resume" : "Replace" }).click();
      await expect(review(page)).toBeHidden();
      const now = person.experience[0].end!;
      expect(actual(await stored(page), now)).toEqual(expected(person));
    }
    await maker.close();
  });
}

test("nine jobs over several pages, with a header and page numbers", async ({ page, browser }) => {
  const maker = await browser.newPage();
  const person = running(PEOPLE.accountant);
  const pdf = await pdfOf(maker, LAYOUTS["role first"](person), false, person.name);
  await maker.close();
  await page.goto("/resume");
  await choose(page, "long.pdf", pdf);
  await review(page).getByRole("button", { name: "Use this resume" }).click();
  await expect(review(page)).toBeHidden();
  expect(actual(await stored(page), "Present")).toEqual(expected(person));
});

test("a resume exported here comes back the same, in one and two columns", async ({ browser }) => {
  for (const templateId of ["classic", "photo-sidebar", "timeline"]) {
    const context = await browser.newContext();
    const maker = await context.newPage();
    await openStudio(maker, "two-page", { templateId });
    const before = await stored(maker);
    const pdf = await maker.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true });
    await context.close();

    const page = await browser.newPage();
    await page.goto("/resume");
    await choose(page, "mine.pdf", pdf);
    await review(page).getByRole("button", { name: "Use this resume" }).click();
    await expect(review(page)).toBeHidden();
    const facts = (lines: string[]) => lines.map((line) => line.replace("field of study | ", " | "));
    expect(facts(actual(await stored(page), "present")), templateId).toEqual(facts(actual(before, "present")));
    await page.close();
  }
});

test.describe("checking what was found", () => {
  test("jobs can be joined, split and swapped, and sections changed, before anything is replaced", async ({ page, browser }) => {
    const maker = await browser.newPage();
    const pdf = await pdfOf(maker, LAYOUTS["role first"](PEOPLE.graduate), false);
    await maker.close();
    await openStudio(page, "short");
    const before = await previewPages(page);
    const open = async () => {
      await page.getByRole("button", { name: /^Resume: / }).click();
      await page.getByRole("menuitem", { name: "Import a resume or backup" }).click();
      await choose(page, "graduate.pdf", pdf);
    };

    await open();
    await review(page).getByRole("button", { name: "Cancel" }).click();
    expect(await previewPages(page)).toEqual(before);

    await open();
    const jobs = review(page).getByRole("region", { name: "Experience" });
    await expect(jobs).toContainText("2 entries");
    await jobs.getByRole("button", { name: "Join to the one above: Web Developer Intern" }).press("Enter");
    await expect(jobs).toContainText("1 entry");
    await expect(announcer(page)).toHaveText("Joined to the one above");
    await expect(jobs.getByRole("listitem").first()).toBeFocused();
    await jobs.getByRole("button", { name: "Lines of Software Engineer" }).click();
    await jobs.getByRole("button", { name: /^Start a new entry at: Web Developer Intern/ }).click();
    await expect(jobs).toContainText("2 entries");
    await jobs.getByRole("button", { name: "Swap job and employer: Web Developer Intern" }).click();
    await expect(jobs.getByRole("button", { name: "Swap job and employer: Intel" })).toBeVisible();

    const projects = review(page).getByRole("region", { name: "Personal Projects" });
    await projects.getByRole("combobox").click();
    await page.getByRole("option", { name: "Leave out" }).click();
    await expect(projects).toContainText("Will not be imported");

    await review(page).getByRole("button", { name: "Replace" }).click();
    await expect(review(page)).toBeHidden();
    const { profile } = await stored(page);
    expect(profile.sections.map(({ role }) => role)).not.toContain("projects");
    const section = profile.sections.find(({ role }) => role === "experience")!;
    expect(section.kind === "entries" && section.items.map((job) => plain(job.title))).toEqual(["Software Engineer", "Intel"]);

    await page.getByRole("button", { name: "Undo import" }).click();
    await expect.poll(() => previewPages(page)).toEqual(before);
  });

  test("fits a phone, with controls big enough to tap", async ({ browser }) => {
    const maker = await browser.newPage();
    const pdf = await pdfOf(maker, LAYOUTS["left sidebar"](PEOPLE.accountant), false);
    await maker.close();
    const context = await browser.newContext({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto("/resume");
    await choose(page, "resume.pdf", pdf);
    await review(page).getByRole("button", { name: /^Lines of Senior Accountant/ }).tap();
    expect(await review(page).evaluate((dialog) => [...dialog.querySelectorAll("*")].some((el) => el.getBoundingClientRect().right > 376))).toBe(false);
    const small = await review(page).locator("button:visible").evaluateAll((buttons) =>
      buttons.flatMap((button) => {
        const { width, height } = button.getBoundingClientRect();
        return width < 28 || height < 34 ? [`${button.textContent}: ${width}x${height}`] : [];
      }),
    );
    expect(small).toEqual([]);
    await context.close();
  });
});
