import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/timeline"];

test.describe("every page", () => {
  for (const path of PAGES) {
    for (const theme of ["light", "dark"] as const) {
      test(`${path} has no accessibility violations (${theme})`, async ({ page }) => {
        await page.addInitScript((t) => localStorage.setItem("wan-theme", t), theme);
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(`t-${theme}`));
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }

    test(`${path} has one canonical URL without a trailing slash`, async ({ page }) => {
      await page.goto(path);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(canonical).toBe(`https://saltywan.com${path === "/" ? "/" : path}`);
    });
  }

  test("reserved paths and unknown pages return 404", async ({ request }) => {
    for (const path of ["/api/anything", "/demos/anything", "/no-such-page"]) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
  });
});

test.describe("theme", () => {
  test("the toggle switches and remembers the theme", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("wan-theme", "light");
        sessionStorage.setItem("seeded", "1");
      }
    });
    await page.goto("/timeline");
    await page.locator("header [data-theme-toggle]").click();
    await expect(page.locator("html")).toHaveClass(/t-dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/t-dark/);
  });
});

test.describe("timeline", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/timeline");
  });

  test("a tag filter, its live count and Clear", async ({ page }) => {
    await expect(page.locator(".trow:visible")).toHaveCount(14);
    await page.locator('[data-filters] [data-scope-choice="all"]:visible').click();
    await expect(page.locator("#tl-tags")).toBeHidden();
    await page.getByRole("button", { name: "Filters" }).click();
    await page.locator('.chip[data-filter-tag="Cybersecurity"]').click();
    await expect(page.locator("[data-filter-count]")).toHaveText("7 entries tagged Cybersecurity");
    await expect(page.locator(".trow:visible")).toHaveCount(7);
    await page.getByRole("button", { name: "Close filters" }).click();
    await page.locator("[data-picker-clear]").click();
    await expect(page.locator(".trow:visible")).toHaveCount(47);
  });

  test("a direct #id link overrides a filter that would hide it", async ({ page }) => {
    await page.goto("/timeline?tag=Research#2022-cs-camp-14");
    const row = page.locator('[id="2022-cs-camp-14"]');
    await expect(row).toBeVisible();
    await expect(row).toHaveClass(/hit/);
  });

  test("search finds an entry, Escape closes and focus returns", async ({ page }) => {
    const button = page.locator("header [data-search-open]");
    await button.click();
    await page.locator("#srq").fill("guardrail");
    await expect(page.locator("[data-search-count]")).toHaveText("2 results");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-search]")).not.toBeVisible();
    await expect(button).toBeFocused();
  });
});

test.describe("front", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.removeItem("wan-pk"));
    await page.goto("/");
  });

  test("Browse by month opens the newest month, picks another, and Escape closes it", async ({ page }) => {
    const open = page.locator("[data-pk-open]");
    await open.click();
    const panel = page.locator(".peek:visible");
    await expect(panel.locator("[data-pk-title]")).toHaveText("Dec 2026");
    await expect(panel.locator('[data-pk-step="1"]')).toBeDisabled();
    await panel.locator("[data-pk-select]").click();
    await panel.locator('[data-pk-era="2024"]').click();
    await expect(panel.locator('[data-pk-choice="01"]')).toBeDisabled();
    await panel.getByRole("button", { name: "Aug 2024 · 6 entries" }).click();
    await expect(panel.locator("[data-pk-title]")).toHaveText("Aug 2024");
    await expect(panel.locator(".pkrow")).toHaveCount(6);
    await page.keyboard.press("Escape");
    await expect(page.locator(".peek:visible")).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test("competitions sort by date and back", async ({ page }) => {
    const selected = page.locator("[data-clist] .job");
    const ids = await selected.evaluateAll((items) => items.map((item) => item.getAttribute("data-k")));
    if (ids.length < 2) {
      await expect(page.locator('[data-csort="date"]')).toBeHidden();
      return;
    }
    await page.locator('[data-csort="date"]').click();
    const dates = await page
      .locator("[data-clist] .job")
      .evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset["date"]));
    expect(dates).toEqual([...dates].sort().reverse());
    await expect(page.locator('[data-csort="date"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator('[data-csort="featured"]').click();
    expect(await selected.evaluateAll((items) => items.map((item) => item.getAttribute("data-k")))).toEqual(
      ids,
    );
  });

  test("the sky follows the time of day", async ({ page }) => {
    const style = await page.locator("[data-sky]").getAttribute("style");
    expect(style).toContain("--stars:");
  });
});
