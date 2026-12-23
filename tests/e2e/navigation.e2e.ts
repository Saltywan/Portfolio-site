import { expect, test } from "@playwright/test";

test("the sky menu sends keyboard focus into the links and dismisses cleanly", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects");
  const toggle = page.locator("header [data-menu-toggle]");
  const menu = page.locator("#mainmenu");
  await toggle.press("Enter");
  await expect(menu.getByRole("link").first()).toBeFocused();
  await expect(menu.locator(".menu-stamp:visible")).toHaveCount(5);
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Projects");
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(menu).toBeHidden();
  await toggle.click();
  await page.locator("h1").click();
  await expect(menu).toBeHidden();
  await toggle.click();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(menu.locator("a").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu).toBeHidden();
});

test("the compact menu fits a short screen and closes for search", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await page.goto("/timeline");
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForFunction(() => window.scrollY > 1100);
  await page.mouse.wheel(0, -180);
  const dock = page.locator("[data-dock]");
  await expect(dock).toBeVisible();
  await dock.locator("[data-menu-toggle]").click();
  const menu = dock.locator("#dockmenu");
  await expect(menu).toBeVisible();
  await menu.locator("a").last().focus();
  await expect(menu.locator("a").last()).toBeInViewport();
  await dock.locator("[data-search-open]").click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#srq")).toBeFocused();
});

test("the footer sits the same distance from the bottom on every page", async ({ page }) => {
  // Tall enough that the 404 page is shorter than the window.
  const { width } = page.viewportSize() ?? { width: 1440 };
  await page.setViewportSize({ width, height: 1200 });
  const seen = new Set<string>();
  for (const path of ["/", "/timeline", "/about", "/projects/jpext", "/404"]) {
    await page.goto(path);
    seen.add(
      await page.locator("footer").evaluate(async (footer) => {
        await document.fonts.ready;
        const box = footer.getBoundingClientRect();
        const bottom = Math.round(document.documentElement.scrollHeight - box.bottom - window.scrollY);
        const lines = [...footer.querySelectorAll(".name, .t2, .contact, .lists, .to-top")];
        const gaps = lines.map((line) => (box.bottom - line.getBoundingClientRect().bottom).toFixed(1));
        // A fractional height would let the text round differently from page to page.
        return JSON.stringify({ bottom, whole: Math.abs(box.height - Math.round(box.height)) < 0.02, gaps });
      }),
    );
  }
  expect([...seen]).toHaveLength(1);
  expect([...seen][0]).toContain('"bottom":0,"whole":true');
});

test("the landscape footer takes the reader back to the top", async ({ page }) => {
  for (const path of ["/", "/journal", "/timeline?view=review&year=2024"]) {
    await page.goto(path);
    const footer = page.locator("footer");
    await expect(footer).not.toContainText("[public email]");
    await footer.getByRole("link", { name: "Back to top" }).click();
    await expect(page.locator("header .brand")).toBeInViewport();
    await expect(page.locator("header .brand")).toBeFocused();
    if (path.includes("review")) await expect(page.locator('[data-review-year="2024"]')).toBeVisible();
  }
});

test("larger navigation stays on one line and upward section jumps clear the dock", async ({
  page,
}, info) => {
  const phone = info.project.name === "phone";
  await page.goto("/#competitions");
  await expect(page.locator("header [data-icon=search]")).toHaveCSS("width", "24px");
  const nav = page.locator(phone ? "[data-secbar]" : "[data-srail]");
  const work = nav.locator('[href="#work"]');
  await expect(nav).toBeVisible();
  if (phone) {
    await nav.locator("[data-secbtn]").click();
  } else {
    const start = await work.boundingBox();
    await work.hover();
    await expect(work.locator(".tick-label")).toHaveCSS("opacity", "1");
    const open = await work.boundingBox();
    expect(start?.y).toBe(open?.y);
    expect(open?.height).toBeGreaterThanOrEqual(36);
  }
  await work.click();
  await expect(page.locator("[data-dock]")).toBeVisible();
  await expect(page.locator("#work h2")).toBeInViewport();
  expect(await page.locator("#work h2").evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(
    phone ? 102 : 57,
  );
  await expect(nav.locator('[aria-current="true"]')).toHaveText("Work");
  if (phone) await nav.locator("[data-secbtn]").click();
  await nav.locator('[href="#top"]').click();
  await expect(page.locator("header .brand")).toBeInViewport();
});
