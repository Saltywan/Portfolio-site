import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Group ids in file order, read with a regex so this runs under Node or Bun.
const yaml = readFileSync(new URL("../../src/data/toolbox.yaml", import.meta.url), "utf8");
const GROUP_IDS = [...yaml.matchAll(/^- id: *["']?([^"'\s#]+)/gm)].map((m) => m[1] ?? "");

/** The element sits in the viewport, clear of the compact header (57px when it shows). */
async function expectLanded(page: Page, id: string): Promise<void> {
  const target = page.locator(`[id="${id}"]`);
  await expect(target).toBeInViewport();
  await expect.poll(async () => (await target.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(57);
  const box = await target.boundingBox();
  expect(box?.y ?? Infinity).toBeLessThan(160);
}

test.describe("toolbox", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`has no accessibility violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("wan-theme", t), theme);
      await page.goto("/toolbox");
      await expect(page.locator("html")).toHaveClass(new RegExp(`t-${theme}`));
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  test("every group in toolbox.yaml is an anchor, in file order", async ({ page }) => {
    expect(GROUP_IDS.length).toBeGreaterThan(1);
    await page.goto("/toolbox");
    for (const id of GROUP_IDS) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    const rendered = await page
      .locator(".jgrid > section, section.later")
      .evaluateAll((els) => els.map((e) => e.id));
    expect(rendered).toEqual([...GROUP_IDS.filter((id) => id !== "postponed"), "postponed"]);
  });

  test("the topic index lists the groups and its links jump to them", async ({ page }) => {
    await page.goto("/toolbox");
    const links = page.getByRole("navigation", { name: "Topics" }).getByRole("link");
    await expect(links).toHaveCount(GROUP_IDS.filter((id) => id !== "postponed").length);
    await links.filter({ hasText: "Cybersecurity" }).click();
    await expect(page).toHaveURL(/#cybersecurity$/);
    await expectLanded(page, "cybersecurity");
  });

  test("the postponed list uses the board heading", async ({ page }) => {
    await page.goto("/toolbox");
    await expect(page.locator("#postponed h2")).toHaveText("Postponed till the end of time");
    await expect(page.locator("#postponed li").first()).toBeVisible();
  });

  test("a direct #id link lands under the header", async ({ page }) => {
    await page.goto("/toolbox#machines-i-ve-used");
    await expectLanded(page, "machines-i-ve-used");
  });

  test("a Front toolbox label lands on its group", async ({ page }) => {
    await page.goto("/");
    const label = page.locator('#toolbox a[href^="/toolbox#"]').first();
    const href = (await label.getAttribute("href")) ?? "";
    await label.click();
    await expect(page).toHaveURL(new RegExp(`/toolbox#${href.split("#")[1]}$`));
    await expectLanded(page, href.split("#")[1] ?? "");
  });
});

test.describe("toolbox without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("groups and jump links still work", async ({ page }) => {
    await page.goto("/toolbox#hardware");
    await expectLanded(page, "hardware");
    await expect(page.locator("#hardware li").first()).toBeVisible();
  });
});
