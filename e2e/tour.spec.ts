import { expect, test, type Page } from "@playwright/test";
import { openStudio } from "./studio";

const tour = (page: Page) => page.locator(".rl-tour");
const title = (page: Page) => tour(page).locator(".driver-popover-title");
const begin = async (page: Page, how = "Start blank") => {
  await page.goto("/resume");
  await page.getByRole("button", { name: how }).click();
};
const fromMenu = async (page: Page) => {
  await page.getByRole("button", { name: /^Resume:/ }).click();
  await page.getByRole("menuitem", { name: "Show me around" }).click();
};

test("a new user is asked, shown around with the keyboard, and left where the writing is", async ({ page }) => {
  await begin(page);
  // Asking does not take the caret away.
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
  await expect(tour(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Show me around" }).click();

  const next = tour(page).getByRole("button", { name: "Next" });
  for (const stop of ["Your sections, in order", "Write here", "Then shape it", "The page you will send"]) {
    await expect(title(page)).toHaveText(stop);
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(title(page)).toHaveText("Take it with you");
  // Arrow keys do nothing while it moves (320ms), so that one press is one stop.
  await page.waitForTimeout(400);
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("The page you will send");
  await page.waitForTimeout(400);
  await page.keyboard.press("ArrowRight");
  await tour(page).getByRole("button", { name: "Start writing" }).click();
  await expect(tour(page)).toHaveCount(0);
  await expect(page.locator(".rl-edit-pane")).toBeFocused();

  // Asked once only.
  await page.getByRole("textbox", { name: "Full name" }).fill("Siti Contoh");
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.locator(".rl-page-readout [role=status]")).toBeAttached();
  await expect(page.getByRole("button", { name: "Show me around" })).toHaveCount(0);
});

test("saying no is remembered, and the tour is still in the menu", async ({ page }) => {
  await begin(page);
  await page.getByRole("button", { name: "No thanks" }).click();
  await expect(page.locator(".rl-toast")).toContainText("menu at the top left");
  await expect(page.getByRole("button", { name: "Show me around" })).toHaveCount(0);
  await fromMenu(page);
  await expect(title(page)).toHaveText("Your sections, in order");
  // Neither a stray click outside nor one on what is shown does anything.
  await page.mouse.click(700, 600);
  await expect(title(page)).toHaveText("Your sections, in order");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toHaveCount(0);
  await page.getByRole("textbox", { name: "Full name" }).fill("Siti Contoh");
  await expect(page.locator(".rl-preview-pane")).toContainText("Siti Contoh");
});

test("an example offers it in its own notice, and it starts from any mode", async ({ page }) => {
  await begin(page, "See an example");
  await expect(page.getByText("This is an example")).toBeVisible();
  await page.locator(".rl-studio-header").getByText("Letter", { exact: true }).click();
  await page.getByRole("button", { name: "Show me around" }).click();
  await expect(title(page)).toHaveText("Your sections, in order");
  await tour(page).getByRole("button", { name: "End the tour" }).click();
  await expect(page.getByText("This is an example")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show me around" })).toHaveCount(0);
});

test("someone with a resume is not asked", async ({ page }) => {
  await openStudio(page);
  await expect(page.getByRole("button", { name: "Show me around" })).toHaveCount(0);
});

test("without a connection it says so, and nothing else stops", async ({ page }) => {
  await openStudio(page);
  await page.context().setOffline(true);
  await fromMenu(page);
  await expect(page.locator(".rl-toast")).toContainText("could not be loaded");
  await expect(tour(page)).toHaveCount(0);
  await page.context().setOffline(false);
});

for (const [width, height] of [[375, 812], [320, 568]]) {
  test(`on a ${width}px phone every stop fits, and points at what is on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page);
    await page.getByRole("button", { name: "Show me around" }).click();
    for (const stop of ["Your sections, in order", "Then shape it", "See it and save it", "One copy for each job"]) {
      await expect(title(page)).toHaveText(stop);
      await expect(page.locator(".driver-active-element")).toBeInViewport({ ratio: 0.99 });
      await expect(tour(page)).toBeInViewport({ ratio: 1 });
      const sizes = await tour(page).getByRole("button").evaluateAll((buttons) =>
        buttons.map((button) => Math.min(button.getBoundingClientRect().height, button.getBoundingClientRect().width)),
      );
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(43.5);
      await tour(page).locator(".driver-popover-next-btn").click();
    }
    await expect(tour(page)).toHaveCount(0);
    await expect(page.locator(".rl-studio")).toHaveAttribute("data-pane", "write");
  });
}

test("turning a tablet ends it, because the layout it was showing is gone", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await begin(page);
  await page.getByRole("button", { name: "Show me around" }).click();
  await expect(tour(page)).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 820 });
  await expect(tour(page)).toHaveCount(0);
  await expect(page.locator(".driver-overlay")).toHaveCount(0);
});
