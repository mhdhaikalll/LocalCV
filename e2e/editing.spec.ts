import { expect, test } from "@playwright/test";
import { announcer, editPane, lineTexts, openStudio, previewPages } from "./studio";

test("pasting a list makes one point per line, without its bullets", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openStudio(page);
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  await editPane(page).getByRole("textbox", { name: "Point 1", exact: true }).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.evaluate(() => navigator.clipboard.writeText("• Cut costs by 5%\r\n– 2.5 days faster\r\n3) Trained six people\r\n"));
  await page.keyboard.press("Control+v");
  expect((await lineTexts(page)).slice(1, 4)).toEqual([
    "Cut costs by 5%", "2.5 days faster", "Trained six people",
  ]);
  // One undo takes the whole paste back, and typing carries on in that line.
  await page.keyboard.press("Control+z");
  expect(await lineTexts(page)).toHaveLength(4);
  await page.waitForTimeout(120);
  await page.keyboard.type("Typed again");
  expect((await lineTexts(page)).slice(1, 3)).toEqual(["Typed again", expect.stringContaining("J1P2")]);
});

test("clicking a line in the preview puts the caret in it", async ({ page }) => {
  await openStudio(page);
  await page.locator(".rl-preview-pane li", { hasText: "J2P2" }).click();
  await expect(page.locator(".rl-line-text:focus")).toContainText("J2P2");
  await page.locator(".rl-preview-pane h1").click();
  await expect(page.getByLabel("Full name")).toBeFocused();
});

test("dragging moves a point into another job, and a section in the outline", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  const drag = async (from: ReturnType<typeof page.locator>, to: ReturnType<typeof page.locator>, below: boolean) => {
    const a = (await from.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + 8, a.y + 20, { steps: 3 });
    const b = (await to.boundingBox())!;
    await page.mouse.move(b.x + 20, b.y + (below ? b.height - 3 : 3), { steps: 6 });
    await page.waitForTimeout(80);
    await page.mouse.up();
  };
  const row = (text: string) => page.locator(".rl-line-row", { hasText: text });
  await drag(row("J1P1").getByRole("button", { name: /^Move Point/ }), row("J1P3"), true);
  await expect(announcer(page)).toContainText("Moved to position 3 of 3");
  await expect.poll(async () => {
    const [text] = await previewPages(page);
    return ["J1P1", "J1P2", "J1P3"].sort((a, b) => text.indexOf(a) - text.indexOf(b));
  }).toEqual(["J1P2", "J1P3", "J1P1"]);

  const outline = page.locator(".rl-outline-pane");
  const skills = outline.locator(".rl-outline-row", { hasText: "Skills" });
  await drag(
    skills.getByRole("button", { name: "Move Skills" }),
    outline.locator(".rl-outline-row", { hasText: "Summary" }),
    false,
  );
  await expect(announcer(page)).toContainText("Skills moved to position 1 of 11");
  await expect(page.locator(".rl-preview-pane h2").first()).toHaveText("Skills");
});

test("edits survive a reload, and the current editor's data is untouched", async ({ page }) => {
  await openStudio(page);
  const before = await page.evaluate(() => localStorage.getItem("rm.resume.v1"));
  await page.getByLabel("Full name").fill("Nur Baharu");
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  await page.waitForTimeout(700);
  await expect(page.locator(".rl-save-text")).toHaveText("Saved");
  await page.reload();
  await expect(page.locator(".rl-preview-pane h1")).toHaveText("Nur Baharu");
  expect(await page.evaluate(() => localStorage.getItem("rm.resume.v1"))).toBe(before);
});

test("typing stays quick on a 60-point resume and only touches its own section", async ({ page }) => {
  await openStudio(page, "long");
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  await editPane(page).getByRole("textbox", { name: "Point 1", exact: true }).click();
  await page.keyboard.press("Control+End");
  await page.evaluate(() => {
    const touched = new Set<string>();
    new MutationObserver((records) => {
      for (const { target } of records) {
        const element = target instanceof Element ? target : target.parentElement;
        const section = element?.closest<HTMLElement>("[data-section]");
        if (section) touched.add(section.querySelector("h2")?.textContent ?? "continued");
      }
    }).observe(document.querySelector(".resume-pages")!, {
      subtree: true, childList: true, characterData: true, attributes: true,
    });
    const durations: number[] = [];
    // Key to next frame, including React, saving and laying the pages out.
    window.addEventListener("keydown", () => {
      const start = performance.now();
      requestAnimationFrame(() => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => durations.push(performance.now() - start);
        channel.port2.postMessage(null);
      });
    }, true);
    Object.assign(window, { typing: { touched, durations } });
  });
  await page.keyboard.type(" and then explained every number to the board", { delay: 40 });
  await expect.poll(async () => (await previewPages(page))[0]).toContain("number to the board");
  const { touched, durations } = await page.evaluate(() => {
    const { typing } = window as unknown as { typing: { touched: Set<string>; durations: number[] } };
    return { touched: [...typing.touched], durations: typing.durations.sort((a, b) => a - b) };
  });
  const p95 = durations[Math.floor(durations.length * 0.95)];
  console.log(`key to frame: median ${durations[durations.length >> 1].toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`);
  expect(touched.filter((name) => name !== "continued")).toEqual(["Experience"]);
  expect(p95).toBeLessThan(100);
});

test("deleting asks first, and undo brings it back", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Experience/ }).first().click();
  await page.getByRole("button", { name: /^Actions for Point 1: J1P1/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this?" });
  await expect(dialog).toContainText("J1P1");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".rl-preview-pane li", { hasText: "J1P1" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".rl-preview-pane li", { hasText: "J1P1" })).toHaveCount(1);
});

test("the paper stays white in dark mode", async ({ page }) => {
  await openStudio(page);
  await page.evaluate(() => document.documentElement.setAttribute("data-mantine-color-scheme", "dark"));
  const sheet = page.locator(".rl-preview-pane .resume-page").first();
  await expect(sheet).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(sheet).toHaveCSS("color", "rgb(17, 24, 39)");
});
