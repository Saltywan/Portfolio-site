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

  test("has one canonical URL and marks About as the current page", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://saltywan.com/about");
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

  test("the email works as a link but isn't in the page source", async ({ page, request }) => {
    for (const path of ["/about", "/"]) {
      const html = await (await request.get(path)).text();
      expect(html).toContain("hello [at] saltywan [dot] com");
      expect(html).not.toMatch(/mailto:|hello@/);
      await page.goto(path);
      const links = page.getByRole("link", { name: "hello [at] saltywan [dot] com" });
      await expect(links).toHaveCount(path === "/about" ? 2 : 1);
      for (const link of await links.all())
        await expect(link).toHaveAttribute("href", /^mailto:hello\x40saltywan\.com$/);
    }
  });

  test("placeholders stay marked until the owner writes them", async ({ page }) => {
    await page.goto("/about");
    const heading = page.getByRole("heading", { level: 2, name: "[Another heading]" });
    await expect(heading).toHaveCSS("font-style", "italic");
    await expect(page.getByText("I'm shy")).toHaveCSS("font-style", "normal");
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
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(3);
    await expect(page.locator("main figure")).toHaveCount(2);
    await expect(page.getByText("[Where, and roughly when]")).toBeVisible();
  });
});
