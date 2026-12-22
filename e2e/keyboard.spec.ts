import { expect, test, type Page } from "@playwright/test";
import { announcer, editPane, lineTexts, openStudio, previewPages } from "./studio";

const line = (page: Page, n: number) => editPane(page).getByRole("textbox", { name: `Point ${n}`, exact: true });

/** Tab until something matches. Nothing here uses the mouse. */
async function tabTo(page: Page, name: RegExp, key = "Tab"): Promise<void> {
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press(key);
    const label = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      return element?.getAttribute("aria-label") || element?.innerText || "";
    });
    if (name.test(label.replace(/\s+/g, " ").trim())) {
      // ProseMirror holds the caret for 50 ms after focus; no person is that quick.
      await page.waitForTimeout(120);
      return;
    }
  }
  throw new Error(`Never reached ${name}`);
}

async function openExperience(page: Page) {
  await tabTo(page, /^Experience/);
  await page.keyboard.press("Enter");
  await expect(editPane(page).getByRole("textbox", { name: "Section heading" })).toHaveValue("Experience");
}

test("points: add, split, indent, move, remove and undo, with the keyboard only", async ({ page }) => {
  await openStudio(page);
  await openExperience(page);
  await tabTo(page, /^Point 1$/);

  // Enter at the end adds a point.
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second thing");
  await expect(line(page, 2)).toHaveText("Second thing");

  // Enter in the middle splits; Ctrl+Z puts it back in one step.
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(line(page, 2)).toHaveText("Second");
  await expect(line(page, 3)).toHaveText(" thing");
  await page.keyboard.press("Control+z");
  await expect(line(page, 2)).toHaveText("Second thing");

  // Tab indents, Shift+Tab moves back out, and both show on the page.
  await line(page, 2).focus();
  const indented = page.locator('.rl-preview-pane li[style*="margin-left"]');
  await page.keyboard.press("Tab");
  await expect(indented).toHaveCount(1);
  await page.keyboard.press("Shift+Tab");
  await expect(indented).toHaveCount(0);

  // Alt+Up moves it, keeps the caret, and says so.
  await page.keyboard.press("Alt+ArrowUp");
  await expect(line(page, 1)).toHaveText("Second thing");
  await expect(line(page, 1)).toBeFocused();
  await expect(announcer(page)).toContainText("Moved to position 1 of 4");
  await expect.poll(async () => (await previewPages(page))[0].indexOf("Second thing"))
    .toBeLessThan((await previewPages(page))[0].indexOf("J1P1"));

  // Backspace on an emptied line removes it and goes to a neighbour.
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(line(page, 1)).toContainText("J1P1");
  await expect(line(page, 1)).toBeFocused();
  expect(await lineTexts(page)).toHaveLength(3);
});

test("a point moves into the next job, and focus follows", async ({ page }) => {
  await openStudio(page);
  await openExperience(page);
  await tabTo(page, /^Point 3$/);
  await page.keyboard.press("Alt+ArrowDown");
  await expect(announcer(page)).toContainText("Moved to Teratai Holdings 2, position 1 of 4");
  await expect(page.locator(".rl-line-text:focus")).toContainText("J1P3");
  await expect.poll(async () => {
    const [text] = await previewPages(page);
    return text.indexOf("Teratai Holdings 2") < text.indexOf("J1P3");
  }).toBe(true);
  // And back, to the end of the first one.
  await page.keyboard.press("Alt+ArrowUp");
  await expect(announcer(page)).toContainText("Moved to Teratai Holdings 1, position 3 of 3");
});

test("no keyboard trap: Tab leaves a line, Escape goes to its menu", async ({ page }) => {
  await openStudio(page);
  await openExperience(page);
  await tabTo(page, /^Point 1$/);
  // The first point cannot be indented, so Tab moves on.
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAccessibleName(/^Actions for Point 1/);
  await tabTo(page, /^Point 2$/);
  await page.keyboard.press("Escape");
  await expect(page.locator(":focus")).toHaveAccessibleName(/^Actions for Point 2/);
});

test("formatting and links from the keyboard, printed as real elements", async ({ page }) => {
  await openStudio(page);
  await openExperience(page);
  await tabTo(page, /^Point 1$/);
  // For 200 ms after focus ProseMirror takes a jump to the start for a browser
  // glitch and undoes it.
  await page.waitForTimeout(250);
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("Shift+Control+ArrowRight");
  // The editor reads a new selection on the next frame.
  await expect.poll(() => page.evaluate(() => String(getSelection()))).toContain("J1P1");
  await page.waitForTimeout(50);
  await page.keyboard.press("Control+b");
  await page.keyboard.press("Control+k");
  await expect(page.getByLabel("Link address")).toBeFocused();
  await page.keyboard.type("javascript:alert(1)");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Enter a web address")).toBeVisible();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("example.com/close");
  await page.keyboard.press("Enter");
  await expect(line(page, 1)).toBeFocused();
  const link = page.locator('.rl-preview-pane a[href="https://example.com/close"]');
  await expect(link).toHaveText(/J1P1/);
  await expect(link.locator("strong")).toHaveCount(1);
});

test("sections reorder, hide and rename with the keyboard", async ({ page }) => {
  await openStudio(page);
  await tabTo(page, /^Education 1 entry$/);
  await page.keyboard.press("Alt+ArrowUp");
  await expect(announcer(page)).toContainText("Education moved to position 2 of 11");
  await expect(page.locator(":focus")).toHaveText(/Education/);
  const headings = page.locator(".rl-preview-pane h2");
  await expect.poll(() => headings.allInnerTexts()).toEqual([
    "Summary", "Education", "Experience", "Projects", "Skills", "Certifications", "Languages", "Interests",
  ]);

  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Hide in this resume" }).focus();
  await page.keyboard.press("Enter");
  await expect(headings).toHaveCount(7);

  await openExperience(page);
  await tabTo(page, /^Section heading$/);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Work History");
  await expect.poll(() => headings.allInnerTexts()).toContain("Work History");
});

test("design: keyboard changes a section, and reset returns it", async ({ page }) => {
  await openStudio(page);
  await openExperience(page);
  await tabTo(page, /^Style this section$/);
  await page.keyboard.press("Enter");
  const bullets = editPane(page).getByRole("combobox", { name: "Bullets" });
  await bullets.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Dash" })).toBeVisible();
  // Mantine sets its starting option from a timer after the list opens. A key
  // within that time highlights one option and picks another.
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const item = page.locator(".rl-preview-pane [data-section] ul li").first();
  await expect(item).toHaveCSS("list-style-type", '"–  "');
  await tabTo(page, /^Reset bullets to inherited$/, "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(item).toHaveCSS("list-style-type", "disc");
});
