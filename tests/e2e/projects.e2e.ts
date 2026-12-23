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
      await expect(page.locator('main .plinks a[href^="https://"]').first()).toBeVisible();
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
    await expect(names).toHaveText([
      /^Medication Reader/,
      /^Video Chaptering/,
      /^arXiv cs\.AI Map/,
      /^AniLearn/,
      /^jpext/,
      /^Peer/,
    ]);
    await expect(page.locator("[data-project-backlog] .plink")).toHaveText([/^Thai Binoculars/]);
  });

  test("illustrated covers use the full card link", async ({ page }) => {
    const covers = page.locator(".pcard .shot svg");
    await expect(covers).toHaveCount(6);
    const card = page.locator("[data-project-list] .pcard", { has: page.locator(".trajectory") });
    const box = await card.locator(".shot").boundingBox();
    expect(box && Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.01);
    await card.click();
    await expect(page).toHaveURL(/projects\/ais-jump-2026$/);
    await expect(page.locator(".pshot .trajectory")).toBeVisible();
  });

  test("the grid opens local project pages", async ({ page }) => {
    await expect(page.getByRole("link", { name: /^AniLearn/ })).toHaveAttribute(
      "href",
      "/projects/ais-jump-2026",
    );
    await expect(page.getByRole("link", { name: /^jpext/ })).toHaveAttribute("href", "/projects/jpext");
  });

  test("cards offer direct external Repo and Website pills that open in a new tab", async ({ page }) => {
    const repo = page.getByRole("link", { name: "Repo for jpext" });
    await expect(repo).toHaveAttribute("href", "https://github.com/Saltywan/jpext");
    await expect(repo).toHaveAttribute("target", "_blank");
    await expect(repo).toHaveAttribute("rel", /noopener/);

    const website = page.getByRole("link", { name: "Website for arXiv cs.AI Map" });
    await expect(website).toHaveAttribute("href", "https://saltywan.github.io/Arxiv-Clustering/");
    await expect(website).toHaveAttribute("target", "_blank");
    await expect(website).toHaveAttribute("rel", /noopener/);

    const arxivRepo = page.getByRole("link", { name: "Repo for arXiv cs.AI Map" });
    await expect(arxivRepo).toHaveAttribute("href", "https://github.com/Saltywan/Arxiv-Clustering");
    await expect(arxivRepo).toHaveAttribute("target", "_blank");
    await expect(arxivRepo).toHaveAttribute("rel", /noopener/);

    await page.locator("[data-project-list] .pcard").first().click();
    await expect(page).toHaveURL(/projects\/medication-reader$/);
  });

  test("groups widen and narrow the list, with removable chips and Clear all", async ({ page }) => {
    const rows = page.locator("[data-list-item]:visible");
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-option="Vibe"]').click();
    await expect(page.locator("[data-filter-count]")).toHaveText("2 projects tagged Vibe");
    await expect(page.locator("[data-project-backlog]")).toBeHidden();
    await page.locator('[data-option="AI"]').click();
    await expect(rows).toHaveCount(7);
    await page.locator('[data-option="Hobby"]').click();
    await expect(page.locator("[data-picker-count]")).toHaveText("2 projects");
    await page.getByRole("button", { name: "Close filters" }).click();
    await page.reload();
    await expect(page.locator("[data-remove]:visible")).toHaveCount(3);
    await page.locator('[data-remove="Vibe"]').click();
    await expect(rows).toHaveCount(1);
    await page.locator("[data-picker-clear]").click();
    await expect(rows).toHaveCount(7);
    await expect(page.locator("[data-filters-toggle]")).toBeFocused();
    await expect(page).toHaveURL(/projects$/);
  });

  test("card tags toggle without following the card link", async ({ page }) => {
    const tag = page.locator('.pcard [data-filter-tag="Vibe"]').first();
    await tag.click();
    await expect(page).toHaveURL(/projects[?]tag=Vibe$/);
    await expect(tag).toHaveAttribute("aria-pressed", "true");
    await tag.click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(7);
  });

  test("an empty Featured view can show the matching projects without dropping the tag", async ({ page }) => {
    await page.goto("/projects?tag=Hobby");
    await expect(page.locator("[data-project-list] article:visible")).toHaveCount(2);
    await expect(page.locator("[data-filter-empty]")).toBeHidden();
    await page.locator('[data-toolbar] [data-scope-choice="featured"]').click();
    await expect(page.locator("[data-filter-empty]")).toBeVisible();
    await page.locator("[data-filter-empty]").getByRole("button", { name: "View all 2" }).click();
    await expect(page.locator("[data-project-list] article:visible")).toHaveCount(2);
    await expect(page.locator("[data-remove=Hobby]")).toBeVisible();
    await page.locator("[data-picker-clear]").click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(7);
  });

  test("date order includes labeled Backlog cards and restores the curated grid", async ({ page }) => {
    const sort = page.locator("[data-sort]");
    const names = page.locator("[data-project-list] .plink");
    await expect(page.locator("[data-year-label]:visible")).toHaveCount(7);
    await expect(page.locator("[data-year-label]:visible").first()).toHaveText("2026");
    await sort.selectOption("oldest");
    await expect(names.first()).toContainText("Thai Binoculars");
    await expect(page.locator("[data-date-label]").first()).toContainText("Apr 2024 · Backlog");
    await expect(page.locator("[data-year-label]:visible")).toHaveCount(0);
    await sort.selectOption("newest");
    await expect(names.nth(3)).toContainText("AniLearn");
    await expect(names.last()).toContainText("Thai Binoculars");
    await sort.selectOption("featured");
    await expect(names.nth(2)).toContainText("arXiv");
    await expect(page.locator("[data-project-backlog]")).toBeVisible();
    await expect(page.locator("[data-year-label]:visible")).toHaveCount(7);
  });

  test("a return link restores the list position as well as the order", async ({ page }) => {
    await page.locator("[data-sort]").selectOption("newest");
    const last = page.locator(".plink").last();
    await last.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    await last.click();
    // The page's script points the link back at the list the reader came from.
    await expect(page.locator(".back")).toHaveAttribute("href", /sort=newest/);
    await page.locator(".back").click();
    await expect(page.locator("[data-sort]")).toHaveValue("newest");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, 0);
  });

  test("All projects on Home always opens the complete editorial list", async ({ page }) => {
    await page.goto("/projects?scope=featured&tag=AI&sort=oldest");
    await page.goto("/");
    await page.getByRole("link", { name: "All projects", exact: true }).click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(7);
    await expect(page.locator("[data-sort]")).toHaveValue("featured");
    await expect(page.locator("[data-selected]")).toBeHidden();
  });

  test("a project reached independently links to all projects and its own tags", async ({ page }) => {
    await page.goto("/projects?tag=Competition");
    await page.goto("/projects/jpext");
    await expect(page.locator(".back")).toHaveText("← All projects");
    await page.locator(".back").click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(7);
    await page.goto("/projects/jpext");
    await page.locator(".pmeta").getByRole("link", { name: "Vibe" }).click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(2);
    await expect(page.locator("[data-remove=Vibe]")).toBeVisible();
  });

  test("opening a search result from a filtered page is independent of that list", async ({ page }) => {
    await page.goto("/projects?tag=Competition");
    await page.locator("header [data-search-open]").click();
    await page.locator("#srq").fill("jpext");
    await page.locator('[data-search] a[href="/projects/jpext"]').click();
    await expect(page.locator(".back")).toHaveText("← All projects");
    await page.locator(".back").click();
    await expect(page.locator("[data-list-item]:visible")).toHaveCount(7);
  });

  test("the back link returns to the Timeline row or Home section that was clicked", async ({ page }) => {
    await page.goto("/timeline?scope=all&tag=Competition");
    const row = page.locator('[id="2026-codex-hackathon"]');
    await row.getByRole("link", { name: /^Project/ }).click();
    await expect(page).toHaveURL(/projects\/medication-reader$/);
    await expect(page.locator("[data-collection-back]")).toHaveText(["← Timeline", "← Timeline"]);
    await page.locator(".back").click();
    await expect(page).toHaveURL(/timeline\?.*tag=Competition.*#2026-codex-hackathon$/);
    await expect(row).toBeInViewport();

    await page.goto("/");
    await page.locator("#projects .xlink").first().click();
    await expect(page.locator(".back")).toHaveText("← Home");
    await page.locator(".adjacent [rel=next]").click();
    await expect(page.locator(".back")).toHaveText("← All projects");
    await page.goBack();
    await page.locator(".back").click();
    await expect(page).toHaveURL(/\/#projects$/);
    await expect(page.locator("#projects h2")).toBeInViewport();
  });

  test("a work note returns to its open row on Home, and to the Journal from there", async ({ page }) => {
    await page.goto("/");
    const row = page.locator("#work details").nth(1);
    await row.locator("summary").click();
    await row.getByRole("link", { name: /Read work note/ }).click();
    await expect(page.locator("[data-collection-back]")).toHaveText(["← Home", "← Home"]);
    await page.locator(".back").click();
    await expect(page).toHaveURL(/\/#work-/);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("summary")).toBeInViewport();
    // Clear of the sticky bars at the top.
    await expect.poll(async () => (await row.locator("summary").boundingBox())?.y ?? 0).toBeGreaterThan(56);

    await row.getByRole("link", { name: /Read work note/ }).click();
    await expect(page.locator(".back")).toHaveText("← Home");
    await page.goBack();
    await expect(row).toHaveAttribute("open", "");

    await page.goto("/journal");
    await page.locator("main a[href^='/notes/']").first().click();
    await expect(page.locator(".back")).toHaveText(/^← Journal/);
    await page.locator(".back").click();
    await expect(page).toHaveURL(/\/journal/);
  });

  test("a paper opens in place on Home, and its page returns to the open row", async ({ page }) => {
    await page.goto("/");
    const row = page.locator("#research details").first();
    await row.locator("summary").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(row).toHaveAttribute("open", "");
    await row.getByRole("link", { name: /Read about this paper/ }).click();
    await expect(page).toHaveURL(/\/timeline\/./);
    await expect(page.locator(".back")).toHaveText("← Home");
    await page.locator(".back").click();
    await expect(page).toHaveURL(/\/#research-/);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("summary")).toBeInViewport();
  });

  test("a work note opened in a new tab from Home still goes back Home", async ({ page, context }) => {
    await page.goto("/");
    const row = page.locator("#work details").first();
    await row.locator("summary").click();
    const opened = context.waitForEvent("page");
    await row.getByRole("link", { name: /Read work note/ }).click({ modifiers: ["ControlOrMeta"] });
    const tab = await opened;
    await expect(tab.locator(".back")).toHaveText("← Home");
    await tab.locator(".back").click();
    await expect(tab.locator("#work details").first()).toHaveAttribute("open", "");
  });

  test("a project and its post don't loop: Back ends where the reader started", async ({ page }) => {
    await page.goto("/journal");
    let project: string | null = null;
    for (const post of await page
      .locator('main a[href^="/posts/"]')
      .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""))) {
      await page.goto(post);
      const link = page.locator(".pref a");
      if (await link.count()) project = await link.getAttribute("href");
      if (project) break;
    }
    test.skip(!project, "no published post belongs to a project yet");
    await page.goto("/projects?scope=all");
    await page.locator(`main a[href='${project}']`).first().click();
    await page.locator(".jback a").first().click();
    await expect(page.locator(".back")).toHaveText("← Back");
    await page.locator(".back").click();
    await expect(page).toHaveURL(new RegExp(`${project}$`));
    await expect(page.locator(".back")).toHaveText("← All projects");
    await page.locator(".back").click();
    await expect(page).toHaveURL(/\/projects(\?|$)/);
  });

  test("filter survives a detail visit and stays in this tab", async ({ page }) => {
    await page.goto("/projects?tag=Competition&sort=oldest");
    await page.locator("article:visible .plink").first().click();
    await expect(page.locator("[data-collection-back]")).toHaveText([
      "← Projects · Competition",
      "← Projects · Competition",
    ]);
    await expect(page.locator(".back")).toHaveAttribute("href", /projects[?]tag=Competition&sort=oldest$/);
    await page.locator(".back").click();
    await expect(page).toHaveURL(/projects[?]tag=Competition&sort=oldest$/);
    await page.goto("/timeline");
    await page.goto("/projects");
    await expect(page.locator('[data-option="Competition"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("article[data-tags]:visible")).toHaveCount(3);
  });
});

test.describe("projects list without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every card shows and the filter is hidden", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("article[data-tags]")).toHaveCount(7);
    await expect(page.locator("[data-filters]")).toBeHidden();
  });
});

test.describe("project page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/projects/ais-jump-2026");
  });

  test("header, event line and links", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("AniLearn");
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

  test("the body renders, with no Journal section while no post belongs to it", async ({ page }) => {
    await expect(page.locator(".prose h2").first()).toHaveText("What it does");
    await expect(page.locator(".jback")).toHaveCount(0);
  });

  test("back links return to the list", async ({ page }) => {
    await expect(page.getByRole("link", { name: "← All projects" })).toHaveCount(2);
  });
});
