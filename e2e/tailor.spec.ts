import { expect, test, type Page } from "@playwright/test";
import { announcer, editPane, openStudio, previewPages, printPdf } from "./studio";

const POST = `Finance Executive

Requirements:
- Degree in accounting or finance
- 3+ years of experience
- Hands-on with SAP and Xero
- Budgeting

Nice to have:
- Forecasting

Benefits:
- EPF, SOCSO and medical`;

const mode = (page: Page, name: string) =>
  page.locator(".rl-studio-header .mantine-SegmentedControl-label", { hasText: name }).click();
const resumeMenu = (page: Page) => page.getByRole("button", { name: /^Resume:/ });
const suggestions = (page: Page) => editPane(page).locator(".rl-suggestion");
const term = (page: Page, name: string) => editPane(page).getByRole("button", { name: new RegExp(`^${name}`) });

async function tailor(page: Page, company = "Contoh Bank") {
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: /Tailor for a job/ }).click();
  await page.getByLabel("Job post").fill(POST);
  await page.getByLabel("Company").fill(company);
  // Read from the post.
  await expect(page.getByRole("dialog").getByLabel("Job title")).toHaveValue("Finance Executive");
  await page.getByRole("button", { name: "Create resume" }).click();
  await expect(resumeMenu(page)).toHaveAccessibleName(new RegExp(`Finance Executive at ${company}`));
}

test("from job post to tailored PDF, with nothing sent anywhere", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    // Asking whether AI is switched on says nothing about the user.
    const isStatus = request.method() === "GET" && url.pathname === "/api/ai/suggest" && !url.search;
    if (!isStatus && (request.method() !== "GET" || url.pathname.startsWith("/api/"))) sent.push(request.url());
  });
  await openStudio(page, "two-page");

  // Something the post will ask for, hidden in the main resume.
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  for (const label of [/^Actions for Point 3: J1P3/, /^Actions for Point 5: J1P5/]) {
    await page.getByRole("button", { name: label }).click();
    await page.getByRole("menuitem", { name: "Hide in this resume" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  }
  await tailor(page);

  await expect(term(page, "SAP")).toContainText("Shown");
  await expect(term(page, "Xero")).toContainText("No evidence");
  await expect(editPane(page)).not.toContainText("EPF");
  await expect(editPane(page)).toContainText("Degree in accounting or finance");

  // Correct what was read, and answer a question honestly.
  await term(page, "Budgeting").click();
  await page.getByRole("button", { name: "This job does not need Budgeting" }).click();
  await expect(term(page, "Budgeting")).toHaveCount(0);
  await term(page, "Xero").click();
  await page.getByRole("button", { name: "Yes, add it to skills" }).click();
  await expect(term(page, "Xero")).toContainText("Shown");

  const { pages, text } = await printPdf(page);
  expect(pages).toHaveLength((await previewPages(page)).length);
  expect(text).toContain("Xero");
  expect(text).not.toContain("J1P3");

  // The main resume did not gain a skill.
  await resumeMenu(page).click();
  await page.getByRole("menuitem", { name: /^Main resume/ }).click();
  await expect(page.locator(".rl-preview-pane")).not.toContainText("Xero");
  expect(sent).toEqual([]);
});

test("what is hidden comes back in one step, and one undo takes it all away", async ({ page }) => {
  await openStudio(page, "short");
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  // SAP is only in the third points, and in the skills.
  for (const name of ["Accountant 1", "Accountant 2"]) {
    const card = page.locator(".rl-item", { hasText: name });
    if (!(await card.getByRole("textbox", { name: "Point 3", exact: true }).isVisible())) {
      await card.locator(".rl-item-toggle").click();
    }
    await card.getByRole("button", { name: /^Actions for Point 3/ }).click();
    await page.getByRole("menuitem", { name: "Hide in this resume" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  }
  const skills = page.locator(".rl-outline-row", { hasText: "Skills" });
  await skills.getByRole("button", { name: "Actions for Skills" }).click();
  await page.getByRole("menuitem", { name: "Hide in this resume" }).click();
  await tailor(page);

  await expect(term(page, "SAP")).toContainText("not shown");
  const accept = suggestions(page).filter({ hasText: "SAP" }).getByRole("button", { name: /^Accept/ });
  await accept.click();
  await expect(term(page, "SAP")).toContainText("Shown");
  await expect(page.locator(".rl-preview-pane")).toContainText("J1P3");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(term(page, "SAP")).toContainText("not shown");
  await expect(page.locator(".rl-preview-pane")).not.toContainText("J1P3");
});

test("a rejected suggestion stays away, also after a reload", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  const line = editPane(page).getByRole("textbox", { name: "Point 1", exact: true });
  await line.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Responsible for preparing the monthly accounts of 4 firms");
  const advice = editPane(page).getByRole("note", { name: "Suggestion" }).filter({ hasText: "Prepared" });
  await expect(advice).toBeVisible();

  // Accepting is one step, and so is undoing it.
  await advice.getByRole("button", { name: /^Apply/ }).click();
  await expect(line).toHaveText("Prepared the monthly accounts of 4 firms");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(line).toHaveText(/^Responsible for preparing/);

  await advice.getByRole("button", { name: /^Dismiss/ }).click();
  await expect(advice).toHaveCount(0);
  await page.waitForTimeout(900);
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  await page.reload();
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  await expect(line).toHaveText(/^Responsible for preparing/);
  await page.waitForTimeout(700);
  await expect(advice).toHaveCount(0);
});

test("resumes: rename, duplicate, archive, restore, delete and undo", async ({ page }) => {
  await openStudio(page);
  await tailor(page);
  const choose = async (name: string | RegExp) => {
    await resumeMenu(page).click();
    await page.getByRole("menuitem", { name }).click();
  };
  await choose("Rename");
  await page.getByLabel("Name", { exact: true }).fill("Bank job");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(resumeMenu(page)).toHaveAccessibleName(/Bank job/);

  await choose("Duplicate");
  await expect(resumeMenu(page)).toHaveAccessibleName(/Bank job \(copy\)/);
  // The copy keeps its job post.
  await mode(page, "Tailor");
  await expect(term(page, "SAP")).toBeVisible();

  await choose("Archive");
  await expect(resumeMenu(page)).toHaveAccessibleName(/Main resume/);
  await choose("Restore Bank job (copy)");
  await expect(resumeMenu(page)).toHaveAccessibleName(/Bank job \(copy\)/);

  await choose("Delete resume");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(resumeMenu(page)).toHaveAccessibleName(/Main resume/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(resumeMenu(page)).toHaveAccessibleName(/Bank job \(copy\)/);

  // The main resume cannot be archived or deleted.
  await choose(/^Main resume/);
  await resumeMenu(page).click();
  await expect(page.getByRole("menuitem", { name: "Delete resume" })).toHaveCount(0);
});

test("check: jumps to the problem, and the score follows the fix", async ({ page }) => {
  await openStudio(page);
  await page.getByLabel("Phone").fill("");
  await mode(page, "Check");
  const score = editPane(page).getByText(/out of 100/);
  const item = editPane(page).locator(".rl-check", { hasText: "You can be reached" });
  await expect(item).toContainText("Add your phone");
  const before = parseInt((await score.innerText()).trim());
  await item.getByRole("button", { name: /^Go to/ }).click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Phone").fill("+60 12-345 6789");
  await mode(page, "Check");
  await expect(item).not.toContainText("Add your");
  expect(parseInt((await score.innerText()).trim())).toBeGreaterThan(before);
  await expect(page.locator(".rl-studio-header")).toContainText(`Check ${parseInt((await score.innerText()).trim())}`);
});

test("keyboard: accept from the list, and focus is never lost", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  await editPane(page).getByRole("textbox", { name: "Point 1", exact: true }).click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Prepare the monthly accounts of 4 firms");
  await page.locator(".rl-studio-header").getByRole("radio", { name: "Write" }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  const accept = editPane(page).getByRole("button", { name: "Accept: Change “Prepare” to “Prepared”" });
  await accept.focus();
  await page.keyboard.press("Enter");
  await expect(announcer(page)).toContainText("Done: Change");
  await expect(accept).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
  await expect(page.locator(".rl-preview-pane")).toContainText("Prepared the monthly accounts of 4 firms");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

  test("tailor and check by tapping, with no sideways scroll", async ({ page }) => {
    await openStudio(page);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const tab = (name: string) => page.locator(".rl-pane-tabs label", { hasText: name }).tap();
    await tab("Tailor");
    await editPane(page).getByRole("button", { name: "Tailor for a job" }).tap();
    await page.getByLabel("Job post").fill(POST);
    await page.getByRole("button", { name: "Create resume" }).tap();
    await expect(term(page, "SAP")).toBeVisible();
    expect(await fits()).toBe(true);
    await term(page, "Xero").tap();
    await page.getByRole("button", { name: "Yes, add it to skills" }).tap();
    await expect(term(page, "Xero")).toContainText("Shown");
    await tab("Check");
    await expect(editPane(page)).toContainText("out of 100");
    expect(await fits()).toBe(true);
    await tab("Preview");
    await expect(page.locator(".rl-preview-pane")).toContainText("Xero");
    const small = await page.locator(".rl-pane-tabs label").evaluateAll((labels) =>
      labels.filter((label) => label.scrollWidth > label.clientWidth + 1).map((label) => label.textContent),
    );
    expect(small).toEqual([]);
  });
});
