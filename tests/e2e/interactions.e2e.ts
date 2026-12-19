import { expect, test } from "@playwright/test";

test("the August stack beside the aloe opens the picker and Escape returns to Browse", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-month="2024-08"] span').first().click();
  const panel = page.locator("[data-peek]:visible");
  await expect(panel.locator("[data-pk-select]")).toBeFocused();
  await expect(panel.locator(".pkrow")).toHaveCount(6);
  if ((page.viewportSize()?.width ?? 0) < 760) {
    await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
    expect(await panel.evaluate((el) => el.matches(":modal"))).toBe(true);
    await page.locator("header .brand").focus();
    await expect(panel.locator("[data-pk-select]")).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-pk-open]")).toBeFocused();
  await expect(panel).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
});

test("both the fact and the plant advance the quote", async ({ page }) => {
  await page.goto("/");
  const fact = page.locator("[data-fact]");
  for (const selector of ["[data-facts]", "[data-plant]"]) {
    const before = await fact.innerText();
    await page.locator(selector).click();
    await expect(fact).not.toHaveText(before);
  }
});

test("the phone moon stays above every intro line", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
  await page.goto("/");
  const moon = page.locator("[data-moon]");
  await moon.evaluate((el) => {
    el.removeAttribute("hidden");
    el.style.setProperty("--moon-s", "0");
  });
  const orb = await moon.boundingBox();
  const intro = await page.locator("[data-intro]").boundingBox();
  expect(orb && intro && orb.y + orb.height < intro.y).toBe(true);
});

test("Enter after replacing a search follows the new result", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator("header [data-search-open]").click();
  const input = page.locator("#srq");
  await input.fill("thai");
  await expect(page.locator('[aria-selected="true"]')).toContainText("Thai Duplex Bench");
  await input.evaluate((el: HTMLInputElement) => {
    el.value = "semantic end";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  await expect(page).toHaveURL(/#2025-thai-semantic-eot$/);
});
