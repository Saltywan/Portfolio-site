import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const MALWARE_POST = "/posts/malware-analysis";
const NOTE = "/notes/line-man-wongnai";

/** Opens the first post that has the given part, or skips the test until one is written. */
async function openPostWith(page: Page, selector: string): Promise<void> {
  await page.goto("/journal");
  const posts = page.locator('main a[href^="/posts/"]');
  for (const path of await posts.evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""))) {
    await page.goto(path);
    if (await page.locator(selector).count()) return;
  }
  test.skip(true, `no published post has ${selector} yet`);
}

test.describe("journal pages", () => {
  for (const path of ["/journal", MALWARE_POST, NOTE]) {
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
    for (const path of ["/journal", MALWARE_POST, NOTE]) {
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
    await expect(page.locator("[data-toolbar] [data-scope-count]")).toHaveText(["4", "1", "3"]);
    await expect(rows).toHaveCount(4);
    await expect(rows.first()).toContainText("Sep 2026");
    await expect(rows.first()).toContainText("Post");
    await expect(rows.last()).toContainText("Connected Tech");
    await expect(rows.last()).toContainText("Note");
  });

  test("scope changes keep the tags and update counts, including zero matches", async ({ page }) => {
    await page.locator('.rrow [data-filter-tag="AI"]').first().click();
    await expect(page.locator("[data-filter-count]")).toHaveText("3 entries tagged AI");
    await expect(page.locator("[data-toolbar] [data-scope-count]")).toHaveText(["3", "0", "3"]);
    await page.locator('[data-toolbar] [data-scope-choice="notes"]').click();
    await expect(page.locator(".rrow:visible")).toHaveCount(3);
    await page.locator('[data-toolbar] [data-scope-choice="posts"]').click();
    await page.locator("[data-filters-toggle]").click();
    await expect(page.locator("[data-picker-count]")).toHaveText("No posts");
    await page.getByRole("button", { name: "Close filters" }).click();
    await expect(page.locator("[data-filter-empty]")).toBeVisible();
    await expect(page.locator("[data-filter-clear]:visible")).toHaveCount(1);
    await expect(page.locator("[data-filter-empty] [data-widen]")).toHaveText("View all 3");
    await page.locator("[data-picker-clear]").click();
    await expect(page.locator(".rrow:visible")).toHaveCount(4);
  });

  test("oldest first and multiple tags survive browser Back", async ({ page }) => {
    await page.locator("[data-sort]").selectOption("oldest");
    await expect(page.locator(".rrow").first()).toContainText("Connected Tech");
    await page.goto("/journal?tag=AI&tag=Work&sort=oldest");
    await page.locator(".rrow:visible .rlink").first().click();
    await page.goBack();
    await expect(page.locator("[data-remove]:visible")).toHaveCount(2);
    await expect(page.locator("[data-sort]")).toHaveValue("oldest");
    await expect(page.locator(".rrow:visible")).toHaveCount(3);
  });

  test("the filter is remembered and named by a post's back link", async ({ page }) => {
    await page.locator('[data-toolbar] [data-scope-choice="posts"]').click();
    await page.locator("[data-filters-toggle]").click();
    await page.locator('[data-option="Malware"]').click();
    await page.getByRole("button", { name: "Close filters" }).click();
    await page.locator(".rrow:visible .rlink").first().click();
    await expect(page).toHaveURL(new RegExp(MALWARE_POST));
    await expect(page.locator(".back")).toHaveText("← Journal · Posts, Malware");
    await page.locator(".back").click();
    await expect(page.locator('[data-toolbar] [data-scope-choice="posts"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator(".rrow:visible")).toHaveCount(1);
  });

  test("a ?tag= link from a post filters the list", async ({ page }) => {
    await page.goto("/journal?tag=Malware");
    await expect(page.locator(".rrow:visible")).toHaveCount(1);
    await expect(page.locator('[data-option="Malware"]')).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("posts", () => {
  test("a long post has a folded Contents list and # heading links", async ({ page }) => {
    await openPostWith(page, "details.toc");
    const toc = page.locator("details.toc");
    await expect(toc).toHaveCount(1);
    await expect(toc).not.toHaveAttribute("open");
    const count = await page.locator(".prose h2").count();
    await expect(toc.locator("summary")).toContainText(`${count} sections`);
    await expect(page.locator(".prose h2 .hlink")).toHaveCount(count);
    await expect(page.locator(".pmeta")).toContainText(/\d+ min read/);
  });

  test("a long post has a rail or section bar that follows its headings", async ({ page }, info) => {
    const phone = info.project.name === "phone";
    await openPostWith(page, "details.toc");
    const nav = page.locator(phone ? "[data-secbar]" : "[data-srail]");
    await expect(nav).toHaveClass(/rail-off/);
    const current = nav.locator('[aria-current="true"]');
    const headings = page.locator(".prose h2");

    await headings.nth(2).evaluate((el) => el.scrollIntoView());
    await expect(nav).not.toHaveClass(/rail-off/);
    // The page adds a "#" link inside each heading.
    const third = (await headings.nth(2).innerText()).replace(/\s*#$/, "");
    await expect(current).toHaveText(third);

    // Jump up, then to the short last section, which must still become current.
    for (const i of [0, (await headings.count()) - 1]) {
      if (phone) await page.locator("[data-secbtn]").click();
      const link = nav.locator("[data-section-link]").nth(i + 1);
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "true");
      const bars = phone ? 44 : 0;
      await expect.poll(async () => (await headings.nth(i).boundingBox())?.y ?? 0).toBeGreaterThan(bars);
      await expect(headings.nth(i)).toBeInViewport();
    }
  });

  test("the malware analysis starts with the overview and ends with reference sections", async ({ page }) => {
    await page.goto(MALWARE_POST);
    for (const theme of ["light", "dark"]) {
      await page.evaluate((t) => {
        document.documentElement.classList.remove("t-light", "t-dark");
        document.documentElement.classList.add(`t-${t}`);
      }, theme);
      for (const name of ["Modpack attack chain", "V8 deobfuscation pipeline"]) {
        const image = page.getByRole("figure", { name, exact: true }).getByRole("img");
        await expect(image).toHaveCount(1);
        await expect(image).toHaveAttribute("src", new RegExp(`-${theme}\.png$`));
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
      }
    }
    const toc = page.locator("details.toc");
    await expect(toc).toHaveCount(1);
    await expect(toc.locator("a")).toHaveText([
      "1. Overview & Attack Chain",
      "2. How I Got the Sample",
      "3. Stage 1: Peeling the Modpack & Decompiling CombinedMod-1.0.0.jar",
      "4. Stage 2 Triage: What javaw.exe Actually Is, VirusTotal & Sandboxes",
      "5. Understanding V8 Bytecode & Cracking the Obfuscation",
      "6. Inside the Payload: Full Technical Teardown",
      "7. Incident Response & Remediation Playbook",
      "8. MITRE ATT&CK Mapping",
      "9. Indicators of Compromise (IOCs)",
    ]);
    await expect(page.locator(".pref")).toHaveCount(0);
    await expect(page.locator(".endref")).toHaveCount(0);
  });

  test("Copy copies the code and says Copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openPostWith(page, ".codebox .copy");
    const box = page.locator(".codebox").first();
    const button = box.locator(".copy");
    await expect(button).toHaveText("Copy");
    await button.click();
    await expect(button).toHaveText("Copied");
    await expect(page.locator("[data-copy-status]")).toHaveText("Code copied to the clipboard");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.trim().length).toBeGreaterThan(0);
    await expect(box).toContainText(copied.trim().split("\n")[0] ?? "");
    await expect(button).toHaveText("Copy", { timeout: 3000 });
  });
});

test.describe("notes", () => {
  test("an unrelated note ignores old post filters and links to matching entries", async ({ page }) => {
    await page.goto("/journal?tag=Malware&scope=posts");
    await page.goto(NOTE);
    await expect(page.locator(".back")).toHaveText("← Journal");
    await page.locator(".back").click();
    await expect(page.locator(".rrow:visible")).toHaveCount(4);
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
