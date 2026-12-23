import { expect, test } from "@playwright/test";

// The rules in cloudflare.config.ts and public/_headers, on Cloudflare's local server.
test("addresses have one form, and unknown ones get the 404 page", async ({ request }) => {
  for (const path of ["/timeline/", "/timeline.html"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers()["location"], path).toBe("/timeline");
  }
  const missing = await request.get("/no-such-page");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("Page not found");
});

test("pages, photos and built files get their security, cache and search headers", async ({
  page,
  request,
}) => {
  const home = (await request.get("/")).headers();
  expect(home["content-security-policy"]).toContain(
    "script-src 'self' https://static.cloudflareinsights.com;",
  );
  expect(home["content-security-policy"]).toContain("connect-src 'self' https://cloudflareinsights.com;");
  expect(home["x-content-type-options"]).toBe("nosniff");
  expect(home["cache-control"]).toContain("max-age=0");
  expect(home["x-robots-tag"]).toBeUndefined();

  await page.goto("/");
  const photo = await page.locator('img[src^="/_astro/"]').first().getAttribute("src");
  const built = (await request.get(photo ?? "")).headers();
  expect(built["cache-control"]).toBe("public, max-age=3600");
  expect(built["x-robots-tag"]).toBe("noindex");
  // These rules also reach a missing file, so it must not be remembered for long.
  const missing = await request.get("/_astro/no-such-file.css");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["cache-control"]).toBe("public, max-age=3600");
  const fixed = (await request.get("/link-preview.jpg")).headers();
  expect(fixed["cache-control"]).toBe("public, max-age=3600");
});

test("no page breaks the security policy", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });
  for (const path of ["/", "/timeline", "/projects", "/toolbox", "/about", "/journal"]) {
    await page.goto(path);
    await page.waitForLoadState("load");
  }
  expect(blocked).toEqual([]);
});
