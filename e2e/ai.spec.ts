import { expect, test, type Page } from "@playwright/test";
import { announcer, editPane, openStudio } from "./studio";

type Body = Record<string, unknown> & { task: string };
type Answer = (body: Body) => { status?: number; json: unknown } | "never" | "offline";

/** Stands in for this site's AI route. Returns what the browser sent to it. */
async function withAi(page: Page, answer: Answer): Promise<string[]> {
  const sent: string[] = [];
  await page.route("**/api/ai/suggest", async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { enabled: true, provider: "ai.example" } });
    }
    const data = route.request().postData() ?? "";
    sent.push(data);
    const result = answer(JSON.parse(data) as Body);
    if (result === "never") return;
    if (result === "offline") return route.abort();
    return route.fulfill({ status: result.status ?? 200, json: result.json });
  });
  return sent;
}

const openJob = (page: Page) => page.getByRole("button", { name: /^Experience/ }).first().click();
const mode = (page: Page, name: string) =>
  page.locator(".rl-studio-header .mantine-SegmentedControl-label", { hasText: name }).click();
const consent = (page: Page) => page.getByRole("dialog", { name: "Send this to an AI service?" });
const improve = (page: Page, n = 1) => editPane(page).getByRole("button", { name: `Improve Point ${n} with AI` }).first();
const point = (page: Page, n = 1) => editPane(page).getByRole("textbox", { name: `Point ${n}`, exact: true }).first();
const saved = (page: Page) => editPane(page).locator(".rl-line").allInnerTexts();

async function tailor(page: Page) {
  await page.getByRole("button", { name: /^Resume:/ }).click();
  await page.getByRole("menuitem", { name: /Tailor for a job/ }).click();
  await page.getByLabel("Job post").fill("Finance Executive\n\nRequirements:\n- Hands-on with SAP\n\nWrite to boss@company.example");
  await page.getByRole("button", { name: "Create resume" }).click();
}

test("with AI off there is no sign of it", async ({ page }) => {
  await openStudio(page);
  await openJob(page);
  await expect(point(page)).toBeVisible();
  await expect(page.getByRole("button", { name: /\bAI\b/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ask me what is missing" })).toHaveCount(0);
});

test("nothing is sent before the user has seen it and agreed, and then only once a visit", async ({ page }) => {
  const sent = await withAi(page, () => ({ json: { options: ["J1P1 Closed the monthly accounts of four entities"] } }));
  await openStudio(page);
  await openJob(page);

  await improve(page).click();
  await expect(consent(page)).toContainText("ai.example");
  await consent(page).getByRole("button", { name: "See exactly what is sent" }).click();
  const shown = await consent(page).getByLabel("Exactly what is sent").innerText();
  await consent(page).getByRole("button", { name: "Cancel" }).click();
  expect(sent).toEqual([]);

  await improve(page).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("button", { name: "Use wording 1" })).toBeVisible();
  // What was shown is what was sent, to the letter.
  expect(JSON.parse(sent[0])).toEqual(JSON.parse(shown));

  await improve(page, 2).click();
  await expect(consent(page)).toHaveCount(0);
  await expect.poll(() => sent.length).toBe(2);
});

test("a wording is accepted in one click and one undo, and a made-up claim is not", async ({ page }) => {
  const sent = await withAi(page, () => ({
    json: {
      options: [
        "J1P1 Prepared monthly accounts for nine entities in Xero",
        "J1P1 Closed monthly accounts for four entities with RM60 million revenue",
      ],
    },
  }));
  await openStudio(page);
  await openJob(page);
  const original = await point(page).innerText();
  await improve(page).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();

  const panel = editPane(page).getByRole("group", { name: "AI wordings" });
  await expect(panel).toBeFocused();
  // The honest one comes first; the other has its claims marked.
  await expect(panel.locator(".rl-wording").first()).toContainText("Closed monthly accounts");
  await expect(panel.locator("mark")).toHaveText(["nine", "Xero"]);
  await expect(panel).toContainText("Contains a claim we could not find in your profile");
  await panel.getByRole("button", { name: "Use wording 2" }).click();
  await expect(panel).toContainText("Is that true");
  expect(await point(page).innerText()).toBe(original);
  await panel.getByRole("button", { name: "No", exact: true }).click();

  await panel.getByRole("button", { name: "Use wording 1" }).click();
  await expect(point(page)).toHaveText("J1P1 Closed monthly accounts for four entities with RM60 million revenue");
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(point(page)).toHaveText(original);
  expect(sent[0]).not.toMatch(/Nur|example\.com|345|nur-contoh/);
});

test("an answer for text that has changed since is not used", async ({ page }) => {
  await withAi(page, () => ({ json: { options: ["J1P1 Closed monthly accounts for four entities"] } }));
  await openStudio(page);
  await openJob(page);
  await improve(page).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("button", { name: "Use wording 1" })).toBeVisible();
  await point(page).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Really.");
  await expect(editPane(page).getByRole("group", { name: "AI wordings" })).toContainText("The text has changed since");
  await expect(page.getByRole("button", { name: "Use wording 1" })).toHaveCount(0);
});

const FAILURES: [string, ReturnType<Answer>, RegExp][] = [
  ["the provider has a problem", { status: 502, json: { error: "provider_error" } }, /has a problem/],
  ["the provider refuses", { status: 502, json: { error: "provider_refused" } }, /declined/],
  ["the provider is too slow", { status: 504, json: { error: "provider_timeout" } }, /took too long/],
  ["the answer is cut off", { status: 502, json: { error: "provider_cut_off" } }, /cut off/],
  ["the daily limit is reached", { status: 429, json: { error: "daily_limit" } }, /limit for today/],
  ["the answer has another shape", { json: { hello: "there" } }, /could not be read/],
  ["there is no connection", "offline", /could not be reached/],
];
for (const [name, result, message] of FAILURES) {
  test(`a clear message, and nothing changed, when ${name}`, async ({ page }) => {
    await withAi(page, () => result);
    await openStudio(page);
    await openJob(page);
    const before = await saved(page);
    await improve(page).click();
    await consent(page).getByRole("button", { name: "Send it" }).click();
    const panel = editPane(page).getByRole("group", { name: "AI wordings" });
    await expect(panel).toContainText(message);
    await expect(panel).toContainText("Nothing was changed.");
    await expect(announcer(page)).toContainText(message);
    expect(await saved(page)).toEqual(before);
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(panel).toHaveCount(0);
  });
}

test("waiting can be cancelled", async ({ page }) => {
  await withAi(page, () => "never");
  await openStudio(page);
  await openJob(page);
  await improve(page).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  const panel = editPane(page).getByRole("group", { name: "AI wordings" });
  await expect(panel).toContainText("Waiting for the AI");
  await panel.getByRole("button", { name: "Cancel" }).click();
  await expect(panel).toHaveCount(0);
});

test("a question is answered by the user, and only then is the fact used", async ({ page }) => {
  const sent = await withAi(page, ({ task }) =>
    task === "questions"
      ? { json: { questions: [{ point: "p2", question: "How many days did it take?" }] } }
      : { json: { options: ["J1P2 Reconciled 45 vendor accounts a month within 6 days and cleared RM210,000"] } },
  );
  await openStudio(page);
  await openJob(page);
  await editPane(page).getByRole("button", { name: "Ask me what is missing" }).first().click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await editPane(page).getByRole("textbox", { name: "How many days did it take?" }).fill("6 days");
  await editPane(page).getByRole("button", { name: "Add it to the point" }).click();
  await expect(editPane(page).getByRole("group", { name: "AI wordings" })).toBeVisible();
  await expect(editPane(page).locator(".rl-ai mark")).toHaveCount(0);
  await page.getByRole("button", { name: "Use wording 1" }).click();
  await expect(point(page, 2)).toContainText("within 6 days");
  expect(JSON.parse(sent[1]).answers).toEqual([{ question: "How many days did it take?", answer: "6 days" }]);
});

test("tailoring suggests changes, accepts the safe ones together, and leaves the main resume alone", async ({ page }) => {
  const sent = await withAi(page, ({ resume }) => {
    const { sections } = resume as { sections: { role: string; entries?: { id: string; points: { id: string }[] }[] }[] };
    const [job] = sections.find(({ role }) => role === "experience")!.entries!;
    const ids = job.points.map(({ id }) => id);
    return {
      json: {
        rewrites: [
          { id: ids[2], text: "J1P3 Trained twelve colleagues on SAP", reason: "The post asks for SAP." },
          { id: ids[1], text: "J1P2 Reconciled 80 accounts in Oracle", reason: "Sounds better." },
        ],
        orders: [{ entry: job.id, points: [ids[2]], reason: "SAP first." }],
        hide: [{ id: ids[0], reason: "Not asked for." }],
      },
    };
  });
  await openStudio(page);
  await tailor(page);
  await editPane(page).getByRole("button", { name: "Suggest changes with AI" }).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await expect(editPane(page).getByRole("heading", { name: "AI suggestions (4)" })).toBeVisible();
  await expect(editPane(page).locator(".rl-ai mark")).toHaveText(["80", "Oracle"]);
  await editPane(page).getByRole("button", { name: "Accept these 3" }).click();
  await expect(editPane(page).getByRole("heading", { name: "AI suggestions (1)" })).toBeVisible();

  const preview = page.locator(".rl-preview-pane");
  await expect(preview).toContainText("Trained twelve colleagues on SAP");
  await expect(preview).not.toContainText("J1P1");
  await expect(preview).not.toContainText("Oracle");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(preview).toContainText("J1P1");
  await expect(preview).not.toContainText("Trained twelve colleagues");
  expect(sent[0]).not.toMatch(/Nur Contoh|nur@|345|boss@company/);
});

test("the review, the summary and the letter work the same way", async ({ page }) => {
  const sent = await withAi(page, (body) => {
    if (body.task === "review") {
      return { json: { impression: "Solid month-end work.", findings: [{ id: "p2", title: "Say who the vendors were", advice: "It tells me the scale." }] } };
    }
    if (body.task === "summary") return { json: { options: ["Accountant in manufacturing and property groups who closes on time"] } };
    const paragraphs = body.paragraphs as string[];
    return { json: { paragraphs: paragraphs.map((text, i) => (i === 0 ? `Tidier: ${text}` : text)) } };
  });
  await openStudio(page);

  await mode(page, "Check");
  await editPane(page).getByRole("button", { name: "Review with AI" }).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await expect(editPane(page)).toContainText("Solid month-end work.");
  await editPane(page).getByRole("button", { name: "Go to: Say who the vendors were" }).click();
  await expect(page.locator(".rl-line-text:focus")).toContainText("J1P1");

  await page.getByRole("button", { name: /^Summary/ }).first().click();
  await editPane(page).getByRole("button", { name: "Improve the summary with AI" }).click();
  await editPane(page).getByRole("button", { name: "Use wording 1" }).click();
  await expect(page.locator(".rl-preview-pane")).toContainText("groups who closes on time");

  await page.locator(".rl-studio-header").getByText("Letter", { exact: true }).click();
  await page.getByRole("button", { name: "Draft the letter" }).click();
  await editPane(page).getByRole("button", { name: "Polish the letter with AI" }).click();
  await editPane(page).getByRole("button", { name: "Use for paragraph 1" }).click();
  await expect(editPane(page).getByRole("textbox", { name: "Paragraph 1" })).toHaveValue(/^Tidier: /);
  for (const body of sent) expect(body).not.toMatch(/Nur Contoh|nur@example|345|nur-contoh/);
});

test("answers go away when another resume is opened", async ({ page }) => {
  await withAi(page, () => ({ json: { options: ["J1P1 Closed monthly accounts for four entities"] } }));
  await openStudio(page);
  await openJob(page);
  await improve(page).click();
  await consent(page).getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("button", { name: "Use wording 1" })).toBeVisible();
  await tailor(page);
  await openJob(page);
  await expect(point(page)).toBeVisible();
  await expect(page.locator(".rl-ai")).toHaveCount(0);
});
