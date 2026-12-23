import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("about", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`/about has no accessibility violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("wan-theme", t), theme);
      await page.goto("/about");
      await expect(page.locator("html")).toHaveClass(new RegExp(`t-${theme}`));
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  test("stays out of search results and marks About as the current page", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.locator('header [aria-current="page"]')).toHaveText("About");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("About");
  });

  test("shows the intro and facts from site.yaml, with the contact links", async ({ page }) => {
    await page.goto("/about");
    const main = page.locator("main");
    await expect(main.getByText("I go by Wan (ว่าน)")).toBeVisible();
    await expect(main.locator("dt")).toHaveText(["Right now", "Into", "Languages", "Contact"]);
    await expect(main.locator("dd").nth(2)).toContainText("Thai (native)");
    await expect(main.locator("dd [lang=ja]")).toHaveText("こんにちは");
    for (const name of ["GitHub", "LinkedIn", "Kaggle"]) {
      await expect(main.getByRole("link", { name })).toHaveAttribute("href", /^https:\/\//);
    }
  });

  test("clicking the email copies it, and the address is never in the page", async ({ page, request }) => {
    // Records the address, so a test run leaves the real clipboard alone.
    await page.addInitScript(() => {
      navigator.clipboard.writeText = async (text) => {
        document.documentElement.dataset["wrote"] = text;
      };
    });
    for (const path of ["/about", "/"]) {
      const html = await (await request.get(path)).text();
      expect(html).toContain("hello [at] saltywan [dot] com");
      expect(html).not.toMatch(/mailto:|hello@/);
      await page.goto(path);
      const buttons = page.getByRole("button", { name: "hello [at] saltywan [dot] com" });
      await expect(buttons).toHaveCount(path === "/about" ? 2 : 1);
      // Bots that run JavaScript read the finished page, so it can't be there either.
      expect(await page.content()).not.toMatch(/mailto:|hello@/);
      for (const span of await page.locator("[data-email]").all()) {
        await page.evaluate(() => delete document.documentElement.dataset["wrote"]);
        await span.getByRole("button").click();
        await expect(page.locator("html")).toHaveAttribute("data-wrote", "hello\x40saltywan.com");
        await expect(span.getByRole("button")).toHaveText("Copied");
        await expect(span.getByRole("status")).toHaveText("Email address copied");
        await expect(span.getByRole("button")).toHaveText("hello [at] saltywan [dot] com");
      }
    }
  });

  test("both prints show a photo, and no placeholder text is left", async ({ page }) => {
    await page.goto("/about");
    const photos = page.locator("main figure img");
    await expect(photos).toHaveCount(2);
    for (const photo of await photos.all()) {
      await photo.scrollIntoViewIfNeeded(); // They load lazily.
      await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(photo).toHaveAttribute("alt", /\w/);
    }
    await expect(page.locator("main .tbd")).toHaveCount(0);
  });

  test("on a phone the prints sit straight and the moon clears the header buttons", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "phone layout only");
    await page.goto("/about");
    for (const print of await page.locator("main figure").all()) {
      await expect(print).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
    }
    const moon = await page.locator(".moon").boundingBox();
    const search = await page.locator(".hdr header [data-search-open]").boundingBox();
    expect(moon && search && moon.x + moon.width <= search.x).toBe(true);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});

test.describe("about without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page still reads in full", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(2);
    await expect(page.locator("main figure")).toHaveCount(2);
    await expect(page.locator("main figcaption").last()).toBeVisible();
  });
});
