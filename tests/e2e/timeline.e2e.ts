import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("All of a year from Home clears a saved filter, including partially hidden years", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator("[data-filters-toggle]").click();
  await page.locator('#tl-tags [data-filter-tag="Work"]').click();
  await expect(page.locator("#y2022")).toBeHidden();
  await page.goto("/");
  await page.locator("[data-pk-open]").click();
  const picker = page.locator("[data-peek]:visible");
  await picker.locator("[data-pk-select]").click();
  await picker.locator('[data-pk-era="2022"]').click();
  await picker.locator('[data-pk-choice="06"]').click();
  await expect(picker.locator('[data-pk-step="-1"]')).toBeDisabled();
  await page.locator("[data-pk-year]:visible").click();
  await expect(page).toHaveURL(/timeline#y2022$/);
  await expect(page.locator("#y2022 h2")).toBeInViewport();
  await expect(page.locator("[data-filters-toggle]")).toHaveText("Filters");
  await page.locator("[data-filters-toggle]").click();
  await page.locator('#tl-tags [data-filter-tag="Work"]').click();
  await page.goto("/timeline?source=test#y2025");
  await expect(page.locator("#y2025 .trow[hidden]")).toHaveCount(0);
});

test("rail and year pills track scrolling and leave room on upward jumps", async ({ page }, info) => {
  await page.goto("/timeline");
  const rail = page.locator("[data-rail]");
  const phone = info.project.name === "phone";
  const nav = phone ? page.locator("[data-yjump]") : rail;
  // Over the header the rail is out of sight, but stays reachable with Tab.
  if (phone) await expect(rail).toBeHidden();
  else {
    await expect(rail).toHaveClass(/rail-off/);
    await expect(rail).toHaveCSS("opacity", "0");
  }
  await page.locator("#y2024").evaluate((el) => el.scrollIntoView());
  await expect(nav.locator('[aria-current="true"]')).toHaveText("2024");
  if (!phone) {
    await expect(rail).toHaveCSS("left", "16px");
    await expect(nav.locator('[aria-current="true"] .tick-label')).toHaveCSS("opacity", "1");
    await rail.hover();
    await expect(rail.locator('[href="#top"] .tick-label')).toHaveCSS("opacity", "1");
  }
  await nav.locator('[data-year-link="2025"]').click();
  await expect(nav.locator('[aria-current="true"]')).toHaveText("2025");
  await expect(page.locator("body")).toHaveClass(/has-dock/);
  const y = await page.locator("#y2025 h2").evaluate((el) => el.getBoundingClientRect().top);
  expect(y).toBeGreaterThan(phone ? 114 : 57);
  await nav.locator('[data-year-link="2023"]').click();
  await expect(nav.locator('[aria-current="true"]')).toHaveText("2023");
});

test("Year in review is shareable, months first, and links to the full entry", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator('[data-view="review"]').click();
  await page.locator('[data-review-link="2024"]').click();
  await expect(page).toHaveURL(/timeline\?view=review&year=2024$/);
  await page.reload();
  const year = page.locator('[data-review-year="2024"]');
  await expect(year).toBeVisible();
  await expect(page.locator("[data-chronology]")).toBeHidden();
  await expect(year.locator('[data-scope-choice="highlights"]')).toHaveAttribute("aria-pressed", "true");
  await expect(year.locator("li:visible")).toHaveCount(1);
  await expect(year.locator("[data-review-month]")).toHaveCount(12);
  await expect(year.locator(".stack i")).toHaveCount(12);
  const stack = year.locator('[data-review-month="2024-08"]');
  await expect(stack.locator("i")).toHaveCount(6);
  await stack.click();
  await expect(stack).toHaveAttribute("aria-pressed", "true");
  const august = year.locator('[data-period="2024-08"]');
  await expect(august.locator("h3")).toHaveText("August");
  await expect(august.locator("a")).toHaveCount(6);
  const link = august.locator("a").first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new URL(href ?? "", page.url()).href);
  await expect(page.locator(".trow.hit")).toBeInViewport();
  await page.goBack();
  await expect(year).toBeVisible();
  await expect(august).toBeVisible();
  await year.locator("[data-month-reset]:visible").click();
  await expect(stack).toBeFocused();
  await expect(august).toBeHidden();
  await year.locator('[data-scope-choice="all"]').click();
  await expect(year.locator("li:visible")).toHaveCount(12);
  await stack.click();
  await expect(year.locator("li:visible")).toHaveCount(6);
  await year.locator("[data-month-reset]:visible").click();
  await expect(year.locator("li:visible")).toHaveCount(12);
  await year.getByRole("link", { name: /Browse all 12 entries in 2024/ }).click();
  await expect(page.locator("#y2024 h2")).toBeInViewport();
  await expect(page.locator("#y2024 .trow:visible")).toHaveCount(12);
  await expect(page.locator("[data-chronology]")).toBeVisible();
  await page.goBack();
  await expect(year).toBeVisible();
});

test("year review is accessible in the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wan-theme", "dark"));
  await page.goto("/timeline?view=review&year=2024");
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
});

test("review from a year heading keeps the right year", async ({ page }) => {
  await page.goto("/timeline#y2024");
  await page.getByRole("link", { name: "Review 2024" }).click();
  await expect(page.locator('[data-review-year="2024"]')).toBeVisible();
  await page.goBack();
  await expect(page.locator("#y2024 h2")).toBeInViewport();
});

test("opening filters keeps the list in place and an outside tap keeps the choice", async ({ page }) => {
  await page.goto("/timeline");
  const results = page.locator("[data-filter-results]");
  const top = await results.evaluate((el) => el.getBoundingClientRect().top);
  await page.locator("[data-filters-toggle]").click();
  const panel = page.locator("[data-tag-panel]");
  await expect(panel).toBeVisible();
  expect(await results.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(top);
  await expect(page.locator("[data-picker-count]")).toHaveText("9 highlights");
  await page.locator('[data-option="Work"]').click();
  await expect(page.locator("[data-picker-count]")).toHaveText("3 highlights");
  await page.mouse.click(12, 140);
  await expect(panel).toBeHidden();
  await expect(page.locator('[data-remove="Work"]')).toBeVisible();
  await expect(page.locator(".trow:visible")).toHaveCount(3);
});

test("the filter close button fills the top-right corner down to the divider", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator("[data-filters-toggle]").click();
  const close = page.getByRole("button", { name: "Close filters" });
  await close.hover();
  const gaps = await close.evaluate((button) => {
    const panel = button.closest("dialog");
    const header = button.parentElement;
    if (!panel || !header) throw new Error("Missing filter header");
    const box = button.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const border = getComputedStyle(panel);
    const divider = parseFloat(getComputedStyle(header).borderBottomWidth);
    return {
      top: box.top - bounds.top - parseFloat(border.borderTopWidth),
      right: bounds.right - box.right - parseFloat(border.borderRightWidth),
      bottom: header.getBoundingClientRect().bottom - divider - box.bottom,
      radius: getComputedStyle(button).borderTopRightRadius,
    };
  });
  expect(gaps).toEqual({ top: 0, right: 0, bottom: 0, radius: "0px" });
});

test("the picker handles arrow keys and Escape without changing the filter", async ({ page }) => {
  await page.goto("/timeline");
  const toggle = page.locator("[data-filters-toggle]");
  await toggle.press("ArrowDown");
  const options = page.locator("[data-option]:visible");
  await expect(options.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveText("Filters");
});

test("the row opens its project while the repo and filters have independent targets", async ({ page }) => {
  await page.goto("/timeline?scope=all");
  const row = page.locator('[id="2026-ais-jump-hackathon"]');
  await expect(row.getByRole("link", { name: /^Project/ })).toHaveAttribute(
    "href",
    "/projects/ais-jump-2026",
  );
  const repo = row.getByRole("link", { name: /^Repo/ });
  await expect(repo).toHaveAttribute("href", "https://github.com/Saltywan/AISJump26-Jumbo37");
  await repo.click({ trial: true });
  const tag = row.getByRole("button", { name: "Filter by Competition" });
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  await expect(row).toBeInViewport();
  const art = row.locator(".tlogo");
  await art.scrollIntoViewIfNeeded();
  const box = await art.boundingBox();
  if (!box) throw new Error("Missing timeline art");
  expect(box.width).toBeGreaterThanOrEqual(48);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/projects\/ais-jump-2026$/);
});

test("direct entries show available resources without disclosures", async ({ page }) => {
  await page.goto("/timeline#2026-lmwn-intern");
  const row = page.locator(".trow.hit");
  await expect(row).toBeInViewport();
  await expect(page.locator(".trow details")).toHaveCount(0);
  await expect(page.locator('[id="2024-stdio-ctf"] a')).toHaveCount(0);
  const results = page.locator('[id="2026-aihack-thailand"]').getByRole("link", { name: /^Results/ });
  await expect(results).toHaveAttribute("href", /^https:\/\/conomi\.co\//);
  await expect(results).toHaveAttribute("target", "_blank");
  await expect(page.locator('[id$="-binoculars"] a[href="/projects/thai-binoculars"]')).toHaveCount(3);
  await expect(
    page.locator('[id$="-binoculars"] a[href="https://github.com/Saltywan/Binoculars"]'),
  ).toHaveCount(3);
  await row.getByRole("link", { name: /^Work note/ }).press("Enter");
  await expect(page).toHaveURL(/notes\/line-man-wongnai$/);
});

test("an entry with its own page opens it, and the back link returns to the row", async ({ page }) => {
  await page.goto("/timeline?scope=all&tag=Competition");
  const row = page.locator('[id="2023-superai-season-3"]');
  await row.getByRole("link", { name: /^Details/ }).click();
  await expect(page).toHaveURL(/timeline\/2023-superai-season-3$/);
  await expect(page.locator("h1")).toHaveText("Super AI Engineer Season 3");
  await expect(page.locator(".pmeta")).toContainText("Bronze");
  await expect(page.getByRole("link", { name: "Medal list" })).toHaveAttribute(
    "href",
    /^https:\/\/superai\./,
  );
  await expect(page.locator(".back")).toHaveText("← Timeline");
  await expect(page.locator(".back")).toHaveAttribute("href", /tag=Competition/);
  await page.locator(".back").click();
  await expect(page).toHaveURL(/timeline\?.*tag=Competition.*#2023-superai-season-3$/);
  await expect(row).toBeInViewport();
});

test("an entry page opened directly goes back to its row", async ({ page }) => {
  await page.goto("/timeline/2024-krungsri-kmitl-mindai");
  await page.locator(".back").click();
  await expect(page).toHaveURL(/timeline.*#2024-krungsri-kmitl-mindai$/);
  await expect(page.locator('[id="2024-krungsri-kmitl-mindai"]')).toBeInViewport();
});

test("All entries comes before Highlights, and Highlights stays the default", async ({ page }) => {
  await page.goto("/timeline");
  const choices = page.locator("[data-toolbar] [data-scope-choice]");
  await expect(choices).toContainText(["All entries", "Highlights"]);
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
});

test("multi-select filters survive a sort, a reload, and a trip to Review", async ({ page }) => {
  await page.goto("/timeline?scope=all");
  await page.locator("[data-filters-toggle]").click();
  for (const tag of ["AI", "Work", "Research"]) await page.locator(`[data-option="${tag}"]`).click();
  await expect(page.locator("[data-picker-count]")).toHaveText("6 entries");
  await page.getByRole("button", { name: "Close filters" }).click();
  await page.locator("[data-sort]").selectOption("oldest");
  await expect(page.locator("[data-year]:visible").first()).toHaveAttribute("data-year", "2023");
  await page.reload();
  await expect(page.locator("[data-sort]")).toHaveValue("oldest");
  await expect(page.locator(".trow:visible")).toHaveCount(6);
  await page.locator('[data-view="review"]').click();
  await page.goBack();
  await expect(page.locator(".trow:visible")).toHaveCount(6);
  await page.locator('[data-remove="Work"]').click();
  await expect(page.locator(".trow:visible")).toHaveCount(3);
  await page.locator("[data-picker-clear]").click();
  await page.locator("[data-sort]").selectOption("best-year");
  const stars = page.locator("#y2026 [data-entry]");
  await expect(stars.nth(1)).toHaveAttribute("data-star", "gold");
  await expect(stars.nth(2)).toHaveAttribute("data-star", "silver");
  await expect(stars.nth(4)).toHaveAttribute("data-star", "bronze");
  await expect(stars.nth(7)).not.toHaveAttribute("data-star");
});
test("Home work expands and competition shortlist links into highlights", async ({ page }) => {
  await page.goto("/#work");
  const work = page.locator("#work details");
  await expect(page.locator("#work details[open]")).toHaveCount(0);
  for (const row of await work.all()) {
    await expect(row.locator(".work-preview")).toBeVisible();
    await expect(row.locator(".work-preview")).not.toBeEmpty();
  }
  await work.first().locator("summary").click();
  await expect(work.first().locator(".work-preview")).toBeHidden();
  await expect(work.first().locator("a")).toBeVisible();
  await work.nth(1).locator("summary").click();
  await expect(work.first().locator("a")).toBeHidden();
  await expect(work.first().locator(".work-preview")).toBeVisible();
  await expect(work.nth(1).locator("a")).toBeVisible();
  const link = page.locator("#competitions .head a");
  if (await link.isVisible()) await link.click();
  else await page.goto("/timeline?tag=Competition");
  await expect(page.locator('.toolbar [data-scope-choice="all"] small')).toHaveText("33");
  await expect(page.locator(".trow:visible")).toHaveCount(4);
  await page.locator('[data-filters] [data-scope-choice="all"]:visible').click();
  await expect(page.locator(".trow:visible")).toHaveCount(33);
  await expect(page.locator('[id="2026-ais-jump-hackathon"]')).toBeVisible();
});
test("Home month shortcut shows every item in that month", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-month="2024-08"] span').first().click();
  await page.locator("[data-pk-month]:visible").click();
  await expect(page.locator(".trow:visible")).toHaveCount(6);
  await expect(page.locator("[data-selected-count]")).toHaveText("1");
  await page.locator("[data-filters-toggle]").click();
  await expect(page.locator("[data-picker-count]")).toHaveText("Aug 2024 · 6 entries");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Remove Aug 2024" }).click();
  await expect(page.locator(".trow:visible")).toHaveCount(46);
});

test("the Timeline tab keeps the default Highlights view when the review year changes", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator('[data-view="review"]').click();
  await page.locator('[data-review-link="2024"]').click();
  await page.locator('[data-view="list"]').click();
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(page.locator(".trow:visible")).toHaveCount(9);
  await expect(page.locator("[data-toolbar] [data-scope-choice=highlights]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a filtered Timeline survives the review tab, review year changes, and a fresh visit", async ({
  page,
}) => {
  await page.goto("/timeline?scope=all&tag=Work&tag=AI&sort=oldest");
  await page.locator('[data-view="review"]').click();
  await page.locator('[data-review-link="2024"]').click();
  await page.locator('[data-review-month="2024-10"]').click();
  await page.reload();
  await page.locator('[data-view="list"]').click();
  await expect(page.locator(".trow:visible")).toHaveCount(3);
  await expect(page.locator("[data-sort]")).toHaveValue("oldest");
  await expect(page.locator("[data-remove]:visible")).toHaveCount(2);
  await page.goto("/projects");
  await page.goto("/timeline");
  await expect(page.locator(".trow:visible")).toHaveCount(3);
  await expect(page.locator("[data-sort]")).toHaveValue("oldest");
  await page.goto("/timeline?scope=all");
  await expect(page.locator(".trow:visible")).toHaveCount(46);
});

test("sort never broadens Highlights, even from a shared URL", async ({ page }) => {
  await page.goto("/timeline?scope=highlights&sort=best");
  await expect(page.locator(".trow:visible")).toHaveCount(9);
  await expect(page.locator("[data-sort]")).toHaveValue("best");
  await page.locator("[data-sort]").selectOption("oldest");
  await expect(page.locator(".trow:visible")).toHaveCount(9);
  await page.locator("[data-toolbar] [data-scope-choice=all]").click();
  await page.locator("[data-sort]").selectOption("best-year");
  await expect(page.locator(".trow:visible")).toHaveCount(46);
});

test("the placing filters find entries by their pill and combine with the star filters", async ({ page }) => {
  await page.goto("/timeline?scope=all");
  await page.locator("[data-filters-toggle]").click();
  for (const placing of ["1st or Gold", "2nd or Silver", "3rd or Bronze", "Other placing"])
    await page.locator(`[data-option="${placing}"]`).click();
  await expect(page.locator(".trow:visible")).toHaveCount(26);
  await expect(page.locator(".trow:visible .rank")).toHaveCount(26);
  await page.locator('[data-option="Gold star"]').click();
  await expect(page.locator("[data-picker-count]")).toHaveText("2 entries");
  await page.reload();
  await expect(page.locator(".trow:visible")).toHaveCount(2);
});

test("Best overall is one list across the years, with before uni below its own line", async ({ page }) => {
  await page.goto("/timeline?scope=all");
  await page.locator("[data-sort]").selectOption("best");
  const flat = page.locator("[data-best-overall]");
  await expect(flat.locator(".trow:visible")).toHaveCount(46);
  await expect(page.locator("[data-year]:visible")).toHaveCount(0);
  await expect(page.locator("[data-yjump]")).toBeHidden();
  await expect(page.locator("[data-rail]")).toBeHidden();
  await expect(flat.locator(".trow").first().locator(".with-year")).toHaveText("Dec 2026");
  const divider = page.locator("[data-divider]");
  await expect(divider).toHaveText("Before uni");
  const after = divider.locator("xpath=following-sibling::*[@data-entry]");
  await expect(after.first()).toHaveAttribute("data-tags", /Before uni/);
  await expect(after.first()).toHaveAttribute("data-star", "silver");
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);

  // A link to a year needs the years back.
  await page.evaluate(() => (location.hash = "#y2024"));
  await expect(page.locator("#y2024 h2")).toBeInViewport();
  await expect(page.locator("#y2024 .trow:visible")).toHaveCount(12);
  await expect(page.locator("[data-sort]")).toHaveValue("newest");
  await expect(divider).toHaveText("Started at KMUTT, 2023");
});

test("the uni line follows the visible entries and goes when only one side is left", async ({ page }) => {
  await page.goto("/timeline");
  const divider = page.locator("[data-divider]");
  await expect(divider).toBeVisible();
  await page.goto("/timeline?scope=all&tag=Research");
  await expect(divider).toBeHidden();
  await page.goto("/timeline?scope=all&tag=Cybersecurity");
  // Every 2023 entry left is from uni, so the line sits between the 2023 and 2022 sections.
  await expect(divider).toBeVisible();
  await expect(page.locator("[data-divider] + #y2022")).toBeVisible();
});

test("empty highlights offer the matching entries right in the picker", async ({ page }) => {
  await page.goto("/timeline");
  await page.locator("[data-filters-toggle]").click();
  await page.locator("[data-option=Cybersecurity]").click();
  await expect(page.locator("[data-picker-count]")).toHaveText("No highlights");
  await page.locator("[data-tag-panel]").getByRole("button", { name: "View all 7" }).click();
  await expect(page.locator("[data-filters-toggle]")).toBeFocused();
  await expect(page.locator("[data-tag-panel]")).toBeHidden();
  await expect(page.locator("[data-remove=Cybersecurity]")).toBeVisible();
  await expect(page.locator(".trow:visible")).toHaveCount(7);
});
