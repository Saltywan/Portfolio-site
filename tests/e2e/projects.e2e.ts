import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/projects", "/projects/ais-jump-2026"];

test.describe("projects pages", () => {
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
      expect(canonical).toBe(`https://saltywan.com${path}`);
    });
  }

  test("all published projects have pages and keep their external destinations", async ({ page }) => {
    for (const id of ["jpext", "peer", "arxiv-map", "thai-binoculars"]) {
      await page.goto(`/projects/${id}`);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator('main .plinks a[href^="https://"]')).toBeVisible();
      await expect(page.locator("main .pshot svg")).toBeVisible();
      await expect(page.locator("main .jback")).toHaveCount(0);
    }
  });
});

test.describe("projects list", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/projects");
  });

  test("featured first, then the rest, and the Backlog", async ({ page }) => {
    const names = page.locator("[data-project-list] .plink");
    await expect(names).toHaveText([/^jpext/, /^Peer/, /^arXiv cs\.AI map/, /^\[Project name\]/]);
    await expect(page.locator("[data-project-backlog] .plink")).toHaveText([/^Thai Binoculars/]);
  });

  test("illustrated covers use the full card link", async ({ page }) => {
    const covers = page.locator(".pcard .shot svg");
    await expect(covers).toHaveCount(5);
    const card = page.locator("[data-project-list] .pcard").last();
    const box = await card.locator(".shot").boundingBox();
    expect(box && Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.01);
    await card.click();
    await expect(page).toHaveURL(/projects\/ais-jump-2026$/);
    await expect(page.locator(".pshot .trajectory")).toBeVisible();
  });

  test("the grid opens local project pages", async ({ page }) => {
    await expect(page.getByRole("link", { name: /\[Project name\]/ })).toHaveAttribute(
      "href",
      "/projects/ais-jump-2026",
    );
    await expect(page.getByRole("link", { name: /^jpext/ })).toHaveAttribute("href", "/projects/jpext");
  });

  test("one tag at a time, a live count, the Backlog follows, Clear", async ({ page }) => {
    const vibe = page.locator('[data-project-tag="Vibe"]');
    await page.locator("[data-filters-toggle]").click();
    await vibe.click();
    await expect(vibe).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-project-count]")).toHaveText("2 projects tagged Vibe");
    await expect(page.locator("article[data-tags]:visible")).toHaveCount(2);
    await expect(page.locator("[data-project-backlog]")).toBeHidden();

    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-project-tag="AI"]').click();
    await expect(vibe).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-project-count]")).toHaveText("4 projects tagged AI");
    await expect(page.locator("[data-project-backlog]")).toBeVisible();

    await page.locator("[data-project-filters] [data-project-clear]").click();
    await expect(page.locator("article[data-tags]:visible")).toHaveCount(5);
    await expect(page.locator("[data-filters-toggle]")).toBeFocused();
    await expect(page.locator("[data-project-filters] [data-project-clear]")).toBeHidden();
  });

  test("clicking the active chip turns it off", async ({ page }) => {
    const hobby = page.locator('[data-project-tag="Hobby"]');
    await page.locator("[data-filters-toggle]").click();
    await hobby.click();
    await page.locator("[data-filters-toggle]").click();
    await hobby.click();
    await expect(hobby).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("article[data-tags]:visible")).toHaveCount(5);
  });

  test("a Backlog-only match still counts as a result", async ({ page }) => {
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-project-tag="Competition"]').click();
    await expect(page.locator("[data-result-total]")).toHaveText("1 project");
    await expect(page.locator("[data-project-empty]")).toBeHidden();
    await expect(page.locator("[data-project-backlog] article:visible")).toHaveCount(1);
  });

  test("the filter is remembered in the tab", async ({ page }) => {
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-project-tag="Hackathon"]').click();
    await page.goto("/timeline");
    await page.goto("/projects");
    await expect(page.locator('[data-project-tag="Hackathon"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("article[data-tags]:visible")).toHaveCount(1);
  });
});

test.describe("projects list without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every card shows and the filter is hidden", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("article[data-tags]")).toHaveCount(5);
    await expect(page.locator("[data-project-filters]")).toBeHidden();
  });
});

test.describe("project page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/projects/ais-jump-2026");
  });

  test("header, event line and links", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("[Project name]");
    await expect(page.locator(".pmeta")).toContainText("Team Jumbo37");
    const event = page.locator(".pevent a");
    await expect(event).toHaveAttribute("href", "/timeline#2026-ais-jump-hackathon");
    await expect(page.locator(".pevent")).toContainText("Top 10 finalist");
    await expect(page.getByRole("link", { name: "Repo" })).toHaveAttribute(
      "href",
      "https://github.com/Saltywan/AISJump26-Jumbo37",
    );
    await expect(page.locator(".pshot svg.trajectory")).toBeVisible();
  });

  test("the body renders and the Journal backlink lists its post", async ({ page }) => {
    await expect(page.locator(".prose h2").first()).toHaveText("[Why we built it]");
    const jback = page.locator(".jback");
    await expect(jback.getByRole("link")).toHaveAttribute("href", "/posts/building-the-hackathon-project");
    await expect(jback).toContainText("Post · Nov 2026");
  });

  test("back links return to the list", async ({ page }) => {
    await expect(page.getByRole("link", { name: "← All projects" })).toHaveCount(2);
  });
});
