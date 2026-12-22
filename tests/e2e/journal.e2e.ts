import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const LONG_POST = "/posts/building-the-hackathon-project";
const SHORT_POST = "/posts/malware-analysis";
const NOTE = "/notes/line-man-wongnai";

test.describe("journal pages", () => {
  for (const path of ["/journal", LONG_POST, SHORT_POST, NOTE]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${path} has no accessibility violations (${theme})`, async ({ page }) => {
        await page.addInitScript((t) => localStorage.setItem("wan-theme", t), theme);
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(`t-${theme}`));
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  }

  test("the visible text says Journal, never Ranting", async ({ page }) => {
    for (const path of ["/journal", LONG_POST, NOTE]) {
      await page.goto(path);
      await expect(page.locator("body")).not.toContainText(/ranting/i);
    }
  });
});

test.describe("journal list", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/journal");
  });

  test("lists posts and notes newest first", async ({ page }) => {
    const rows = page.locator(".rrow");
    await expect(page.locator("[data-toolbar] [data-scope-count]")).toHaveText(["5", "2", "3"]);
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText("Nov 2026");
    await expect(rows.first()).toContainText("Post");
    await expect(rows.last()).toContainText("Connected Tech");
    await expect(rows.last()).toContainText("Note");
  });

  test("scope changes keep the tags and update counts, including zero matches", async ({ page }) => {
    await page.locator('.rrow [data-filter-tag="AI"]').first().click();
    await expect(page.locator("[data-filter-count]")).toHaveText("3 entries tagged AI");
    await expect(page.locator("[data-toolbar] [data-scope-count]")).toHaveText(["3", "1", "2"]);
    await page.locator('[data-toolbar] [data-scope-choice="notes"]').click();
    await expect(page.locator(".rrow:visible")).toHaveCount(2);
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-option="Hackathon"]').click();
    await expect(page.locator("[data-picker-count]")).toHaveText("No notes");
    await page.getByRole("button", { name: "Close filters" }).click();
    await expect(page.locator("[data-filter-empty]")).toBeVisible();
    await expect(page.locator("[data-filter-clear]:visible")).toHaveCount(1);
    await expect(page.locator("[data-filter-empty] [data-widen]")).toHaveText("View 1 match");
    await page.locator("[data-picker-clear]").click();
    await expect(page.locator(".rrow:visible")).toHaveCount(5);
  });

  test("oldest first and multiple tags survive browser Back", async ({ page }) => {
    await page.locator("[data-sort]").selectOption("oldest");
    await expect(page.locator(".rrow").first()).toContainText("Connected Tech");
    await page.goto("/journal?tag=AI&tag=Work&sort=oldest");
    await page.locator(".rrow:visible .rlink").first().click();
    await page.goBack();
    await expect(page.locator("[data-remove]:visible")).toHaveCount(2);
    await expect(page.locator("[data-sort]")).toHaveValue("oldest");
    await expect(page.locator(".rrow:visible")).toHaveCount(2);
  });

  test("the filter is remembered and named by a post's back link", async ({ page }) => {
    await page.locator('[data-toolbar] [data-scope-choice="posts"]').click();
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-option="AI"]').click();
    await page.getByRole("button", { name: "Close filters" }).click();
    await page.locator(".rrow:visible .rlink").first().click();
    await expect(page).toHaveURL(new RegExp(LONG_POST));
    await expect(page.locator(".back")).toHaveText("← Journal · Posts, AI");
    await page.locator(".back").click();
    await expect(page.locator('[data-toolbar] [data-scope-choice="posts"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator(".rrow:visible")).toHaveCount(1);
  });

  test("a ?tag= link from a post filters the list", async ({ page }) => {
    await page.goto("/journal?tag=Hackathon");
    await expect(page.locator(".rrow:visible")).toHaveCount(1);
    await expect(page.locator('[data-option="Hackathon"]')).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("posts", () => {
  test("the long post has a folded Contents list and # heading links", async ({ page }) => {
    await page.goto(LONG_POST);
    const toc = page.locator("details.toc");
    await expect(toc).toHaveCount(1);
    await expect(toc).not.toHaveAttribute("open");
    await expect(toc.locator("summary")).toContainText("6 sections");
    await expect(page.locator(".prose h2 .hlink")).toHaveCount(6);
    await expect(page.locator(".pref a")).toHaveAttribute("href", "/projects/ais-jump-2026");
    await expect(page.locator(".endref")).toBeVisible();
    await expect(page.locator(".pmeta")).toContainText(/\d+ min read/);
  });

  test("the long post has a rail or section bar that follows its headings", async ({ page }, info) => {
    const phone = info.project.name === "phone";
    await page.goto(LONG_POST);
    const nav = page.locator(phone ? "[data-secbar]" : "[data-srail]");
    await expect(nav).toHaveClass(/rail-off/);
    const current = nav.locator('[aria-current="true"]');
    const headings = page.locator(".prose h2");

    await headings.nth(2).evaluate((el) => el.scrollIntoView());
    await expect(nav).not.toHaveClass(/rail-off/);
    await expect(current).toHaveText("[How the pipeline works]");

    // Jump up, then to the short last section, which must still become current.
    for (const i of [0, 5]) {
      if (phone) await page.locator("[data-secbtn]").click();
      const link = nav.locator("[data-section-link]").nth(i + 1);
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "true");
      const bars = phone ? 44 : 0;
      await expect.poll(async () => (await headings.nth(i).boundingBox())?.y ?? 0).toBeGreaterThan(bars);
      await expect(headings.nth(i)).toBeInViewport();
    }
  });

  test("the short post stays plain", async ({ page }) => {
    await page.goto(SHORT_POST);
    await expect(page.locator("details.toc")).toHaveCount(0);
    await expect(page.locator("[data-srail]")).toHaveCount(0);
    await expect(page.locator(".pref")).toHaveCount(0);
    await expect(page.locator(".endref")).toHaveCount(0);
  });

  test("Copy copies the code and says Copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(LONG_POST);
    const button = page.locator(".codebox .copy");
    await expect(button).toHaveText("Copy");
    await button.click();
    await expect(button).toHaveText("Copied");
    await expect(page.locator("[data-copy-status]")).toHaveText("Code copied to the clipboard");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("steps = solve(problem)");
    await expect(button).toHaveText("Copy", { timeout: 3000 });
  });
});

test.describe("notes", () => {
  test("an unrelated note ignores old post filters and links to matching entries", async ({ page }) => {
    await page.goto("/journal?tag=Malware&scope=posts");
    await page.goto(NOTE);
    await expect(page.locator(".back")).toHaveText("← Journal");
    await page.locator(".back").click();
    await expect(page.locator(".rrow:visible")).toHaveCount(5);
    await page.goto(NOTE);
    await page.locator(".nhead").getByRole("link", { name: "Work", exact: true }).click();
    await expect(page.locator(".rrow:visible")).toHaveCount(3);
    await expect(page.locator("[data-remove=Work]")).toBeVisible();
  });

  test("a note shows the company, role, dates and links back", async ({ page }) => {
    await page.goto(NOTE);
    await expect(page.locator("h1")).toHaveText("LINE MAN Wongnai");
    await expect(page.locator(".nwhen")).toContainText("Jun–Jul 2026 · Note · Journal");
    await expect(page.locator(".plinks a").last()).toHaveAttribute("href", "/#work");
  });
});
