import { expect, test } from "@playwright/test";

test("shared links get a preview, and every icon exists", async ({ page, request }) => {
  await page.goto("/about");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "About");
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    "https://saltywan.com/about",
  );
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toMatch(/^https:\/\/saltywan\.com\//);
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(icons.length).toBeGreaterThan(1);
  for (const path of [new URL(image ?? "").pathname, ...icons]) {
    const response = await request.get(path);
    expect(response.headers()["content-type"], path).toMatch(/^image\//);
  }
});

test("Home is titled with the owner's name, and です uses its own font", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Thanapol Popit/);
  expect(
    await page.evaluate(
      async () => (await document.fonts.load("500 72px 'Noto Serif JP desu'", "です")).length,
    ),
  ).toBe(1);
});

test("photos stay out of image search", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noimageindex");
});

test("the sitemap lists the public pages without About", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("<loc>https://saltywan.com/timeline</loc>");
  expect(sitemap).not.toContain("/about<");
});

test("the 404 page stays out of search results", async ({ page }) => {
  await page.goto("/404");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test("a competition with a project opens the project from Home", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-clist] [data-k="2026-ais-jump-hackathon"]').click();
  await expect(page).toHaveURL(/\/projects\/ais-jump-2026$/);
  const back = page.locator("[data-collection-back]").first();
  await expect(back).toHaveAttribute("href", /#competitions$/);
  await back.click();
  await expect(page).toHaveURL(/\/#competitions$/);
});

test("the Copy button says so when copying fails", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto("/posts/fake-minecraft-modpack");
  const copy = page.locator(".codebox .copy").first();
  await copy.click();
  await expect(copy).toHaveText("Couldn't copy");
});
