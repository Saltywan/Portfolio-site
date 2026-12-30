import { expect, test } from "@playwright/test";

test("About and Journal blend into the page without moving content on theme changes", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wan-theme", "light"));
  for (const path of ["/about", "/journal"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const fade = page.locator(".hdr .hfade");
    await expect(fade).toBeVisible();
    const top = await page.locator("main").evaluate((el) => el.getBoundingClientRect().top);
    await page.locator("header [data-theme-toggle]").click();
    await expect(page.locator("html")).toHaveClass(/t-dark/);
    await expect(fade).toBeVisible();
    expect(await page.locator("main").evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(top);
  }
});

test("photo prints lift on hover and stay still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [path, selector] of [
    ["/", ".pslot .print"],
    ["/about", ".aprint"],
  ] as const) {
    await page.goto(path);
    if (!(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches))) return;
    const print = page.locator(selector).first();
    const resting = await print.evaluate((el) => getComputedStyle(el).transform);
    await print.hover();
    await expect(print).not.toHaveCSS("transform", resting);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(print).toHaveCSS("transform", resting);
    await page.mouse.move(0, 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});

for (const [path, item] of [
  ["/", ".pslot"],
  ["/", ".fp"],
  ["/", ".lab"],
  ["/about", ".shot"],
] as const) {
  test(`${item} doesn't flicker when the pointer rests on its tilted edge`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(path);
    if (!(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches))) return;
    const target = page.locator(item).first();
    await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    let tested = 0;
    for (const [fx, fy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0.5, 1],
    ] as const) {
      await page.mouse.move(2, 300);
      await page.waitForTimeout(350);
      // Walk in from this corner of the bounding box to the item itself, then 1px further: the
      // very first point can fall between two pixels, where Chrome reports no hover.
      const edge = await target.evaluate(
        (el, [cx, cy]) => {
          const box = (el.querySelector(".print, .aprint") ?? el).getBoundingClientRect();
          for (let step = 0; step < 60; step++) {
            const x = box.left + box.width * cx + (cx === 0.5 ? 0 : cx ? -step : step);
            const y = box.top + box.height * cy + (cy ? -step : step) * 0.4;
            if (document.elementFromPoint(x, y)?.closest(".pslot, .fp, .lab, .shot") === el)
              return { x: x + (cx === 0.5 ? 0 : cx ? -1 : 1), y: y + (cy ? -1 : 1) * 0.4 };
          }
          return null;
        },
        [fx, fy] as const,
      );
      if (!edge) continue; // This corner sits under a neighbour.
      tested++;
      for (let i = 0; i < 10; i++) {
        await page.mouse.move(edge.x, edge.y + (i % 2) * 0.1);
        const hovered = await target.evaluate((el) => el.matches(":hover"));
        expect(hovered, `corner ${fx},${fy} move ${i}`).toBe(true);
        await page.waitForTimeout(40);
      }
    }
    expect(tested).toBeGreaterThan(1);
  });
}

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
  await input.fill("duplex");
  await expect(page.locator('[aria-selected="true"]')).toContainText("Thai-Duplex-Bench");
  await input.evaluate((el: HTMLInputElement) => {
    el.value = "semantic end";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  await expect(page).toHaveURL(/\/timeline\/2025-thai-semantic-eot$/);
});

test("a month shares one preview across its stack and supports arrow keys", async ({ page }) => {
  await page.goto("/");
  const aug = page.locator('[data-month="2024-08"]');
  await aug.locator("span").first().hover();
  await expect(aug).toHaveAttribute("aria-label", "Aug 2024 · 6 entries");
  await expect.poll(() => aug.evaluate((el) => getComputedStyle(el, "::after").visibility)).toBe("visible");
  await aug.press("ArrowRight");
  const sep = page.locator('[data-month="2024-09"]');
  await expect(sep).toBeFocused();
  await sep.press("Escape");
  await expect.poll(() => sep.evaluate((el) => getComputedStyle(el, "::after").display)).toBe("none");
});

test("theme feedback reaches the top of Home", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wan-theme", "light"));
  await page.goto("/");
  const button = page.locator("header [data-theme-toggle]");
  const bubble = page.locator(".bubble");
  const initial = await bubble.evaluate((el) => getComputedStyle(el).backgroundColor);
  await button.click();
  await expect(button.locator("[data-mode-label]")).toBeVisible();
  await expect(button.locator("[data-mode-label]")).toHaveText("Dark mode");
  await expect(bubble).not.toHaveCSS("background-color", initial);
  await expect(button).toHaveAccessibleName("Switch to light mode");
  await button.click();
  await expect(button.locator("[data-mode-label]")).toHaveText("Light mode");
  await expect(bubble).toHaveCSS("background-color", initial);
});

test("Competitions precedes Projects in the page, rail and section menu", async ({ page }) => {
  await page.goto("/#competitions");
  await expect(page.locator("#work + #competitions + #projects")).toHaveCount(1);
  const picks = await page
    .locator("[data-clist] [data-k]")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-k")));
  expect(picks.length).toBeLessThanOrEqual(7);
  if (!picks.length) {
    await expect(page.locator("#competitions")).toBeHidden();
    await expect(page.locator('[data-srail] [href="#competitions"]')).toHaveCount(0);
    return;
  }
  for (const menu of ["[data-srail]", "[data-secbar]"]) {
    await expect(page.locator(menu + ' [href="#competitions"] + [href="#projects"]')).toHaveCount(1);
  }
  // Only the picks with a photo get a print, in the same order as the list.
  const prints = await page
    .locator("[data-cfan] [data-k]")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-k")));
  expect(prints.length).toBeGreaterThan(0);
  expect(prints).toEqual(picks.filter((id) => prints.includes(id)));
  const photos = page.locator("[data-cfan] img");
  await expect(photos).toHaveCount(prints.length);
  for (const photo of await photos.all()) {
    await photo.scrollIntoViewIfNeeded(); // They load lazily.
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await page.locator("[data-cfan]").evaluate((fan) => fan.scrollTo({ left: 0, behavior: "instant" }));
  if ((page.viewportSize()?.width ?? 0) < 760) {
    await page.locator("[data-secbtn]").click();
    await expect(page.locator("#seclist")).toBeVisible();
    await page.locator("[data-clist] .job").first().focus();
    await expect(page.locator("#seclist")).toBeHidden();
    const prev = page.locator('[data-cscroll="-1"]');
    const next = page.locator('[data-cscroll="1"]');
    if (!(await next.isVisible())) return;
    await expect(prev).toBeDisabled();
    await next.click();
    await expect(prev).toBeEnabled();
    await page.locator('[data-csort="date"]').click();
    await expect(prev).toBeDisabled();
  }
});

test("calendar previews a year without losing the month and skips gaps", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-month="2024-10"] span').first().click();
  const panel = page.locator("[data-peek]:visible");
  const date = panel.locator("[data-pk-select]");
  await date.press("Enter");
  await expect(panel.locator('[data-pk-era="2024"]')).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(panel.locator('[data-pk-era="2025"]')).toHaveAttribute("aria-pressed", "true");
  await expect(date).toHaveText("Choose month");
  await expect(panel.locator("[data-pk-count]")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(date).toBeFocused();
  await expect(date).toHaveText("Oct 2024");
  await date.press("ArrowRight");
  await expect(date).toHaveText("Dec 2024");
  await panel.locator('[data-pk-step="-1"]').click();
  await expect(date).toHaveText("Oct 2024");
  await panel.locator(".pkrow").click();
  await expect(page).toHaveURL(/timeline#2024-stdio-ctf$/);
  await page.goBack();
  await expect(date).toHaveText("Oct 2024");
  await panel.locator("[data-pk-close]").click();
  await expect(panel).toHaveCount(0);
});

test("small competition photos dock while the list is read, then leave", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#competitions");
  const strip = page.locator(".cmini-in");
  await expect(section).not.toHaveAttribute("data-docked");
  await expect(strip).toBeHidden();

  // Fan above the screen, list still on it.
  await page
    .locator("[data-clist] .job")
    .last()
    .evaluate((row) => {
      window.scrollTo({ top: row.getBoundingClientRect().top + window.scrollY - 200, behavior: "instant" });
    });
  await expect(section).toHaveAttribute("data-docked", "");
  await expect(strip).toBeVisible();
  await expect(strip.locator(".mp")).toHaveCount(await page.locator("[data-cfan] .fp").count());
  // Let the strip finish sliding in. A hover on a moving photo makes Playwright scroll the page,
  // which can undock the strip.
  await page
    .locator(".cmini")
    .evaluate((el) => Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished)));

  // Hovering a small photo lights up its row.
  const first = strip.locator(".mp").first();
  const key = await first.getAttribute("data-k");
  await first.hover();
  await expect(page.locator(`[data-clist] [data-k="${key}"]`)).toHaveAttribute("data-on", "");

  // Past the section it leaves.
  await page.locator("#projects").evaluate((el) => {
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  });
  await expect(section).not.toHaveAttribute("data-docked");
});

test("Tab from the top reaches the section rail or bar, and it shows while focused", async ({ page }) => {
  await page.goto("/");
  const nav = page.locator("[data-srail]:visible, [data-secbar]:visible").first();
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await nav.evaluate((el) => el.contains(document.activeElement));
  }
  expect(reached).toBe(true);
  await expect(page.locator(":focus")).toBeInViewport();
  await expect(nav).toHaveCSS("opacity", "1");
});

test("a click outside the open desktop filter panel only closes it", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "On phones the panel is a modal sheet");
  await page.goto("/journal");
  const link = page.locator("main a[href^='/notes/']").first();
  await link.scrollIntoViewIfNeeded();
  await page.locator("[data-filters-toggle]").click();
  await expect(page.locator("[data-tag-panel]")).toHaveJSProperty("open", true);
  await link.click({ force: true });
  await expect(page.locator("[data-tag-panel]")).toHaveJSProperty("open", false);
  await expect(page).toHaveURL(/\/journal/);
  await link.click();
  await expect(page).toHaveURL(/\/notes\//);
});

test("the intro line rotates, waits on hover and stops on click", async ({ page }) => {
  // Paused once loaded, so only runFor moves the time and a slow machine can't skip a line.
  await page.clock.install({ time: "2026-12-23T12:00:00" });
  await page.goto("/");
  await page.clock.pauseAt("2026-12-23T12:05:00");
  await page.clock.runFor(500); // The jump starts a fade: let it finish.
  const line = page.locator("[data-intro]");
  const seen = new Set<string>();
  const total = await line.evaluate((el) => (JSON.parse(el.dataset["intro"] ?? "[]") as string[]).length);
  for (let i = 0; i < total; i++) {
    seen.add(await line.innerText());
    await page.clock.runFor(6000); // One line's turn: HOLD_MS in intro-line.ts.
  }
  expect(seen.size).toBe(total);

  await line.hover();
  const held = await line.innerText();
  await page.clock.runFor(20_000);
  await expect(line).toHaveText(held);

  await line.click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(20_000);
  await expect(line).toHaveText(held);
});

test("opening a Research or Work row leaves the margin drawing where it was", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the drawings need wide margins");
  await page.goto("/");
  for (const id of ["research", "work"]) {
    const section = page.locator(`#${id}`);
    const offset = () =>
      section.evaluate((el) => {
        const art = el.querySelector(".sketch");
        if (!art) throw new Error(`#${el.id} has no drawing`);
        return art.getBoundingClientRect().top - el.getBoundingClientRect().top;
      });
    const height = async () => (await section.boundingBox())?.height ?? 0;
    const [before, closed] = [await offset(), await height()];
    await section.locator("summary").first().click();
    await expect.poll(height).toBeGreaterThan(closed);
    expect(await offset()).toBeCloseTo(before, 0);
  }
});

test("the intro line stays put under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/");
  const line = page.locator("[data-intro]");
  const first = await line.innerText();
  await page.clock.runFor(30_000);
  await expect(line).toHaveText(first);
});

for (const { name, path, row, text, url } of [
  {
    name: "Timeline row",
    path: "/timeline",
    row: '[id="2023-superai-season-3"]',
    text: ".venue",
    url: /\/timeline\/2023-superai-season-3$/,
  },
  { name: "Front row", path: "/", row: "#latest .job", text: ".what", url: /\/timeline[#/]./ },
  { name: "Front project", path: "/", row: ".prow", text: ".sub", url: /\/projects\// },
  { name: "project card", path: "/projects", row: ".pcard", text: ".psum", url: /\/projects\/./ },
  { name: "work row", path: "/", row: "#work summary", text: ".work-preview", url: /\/$/ },
  { name: "Journal row", path: "/journal", row: ".rrow", text: ".rlink", url: /\/(posts|notes)\// },
]) {
  test(`dragging over the text of a ${name} selects it, and a click still opens it`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === "phone", "mouse only");
    await page.goto(path);
    const target = page.locator(row).first().locator(text).first();
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (!box) throw new Error(`${name} text has no box`);
    const y = box.y + 12;
    await page.mouse.move(box.x + 4, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, y, { steps: 6 });
    await page.mouse.up();
    const selected = await page.evaluate(() => window.getSelection()?.toString().trim() ?? "");
    expect(selected.length).toBeGreaterThan(4);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    if (name === "work row") await expect(page.locator("#work details").first()).not.toHaveAttribute("open");

    // A click elsewhere clears the selection, then the text opens the link as before.
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.mouse.click(box.x + 30, y);
    await expect(page).toHaveURL(url);
    if (name === "work row") await expect(page.locator("#work details").first()).toHaveAttribute("open", "");
  });
}
