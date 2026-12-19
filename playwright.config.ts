import { defineConfig, devices } from "@playwright/test";

// Browser tests against the production build (`astro preview` serves dist/).
// Uses the installed Google Chrome (channel "chrome"), so no browser download is needed.
// Later: run against the local Cloudflare dev server so _headers and real 404s apply.
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  use: { baseURL: "http://localhost:4322", trace: "retain-on-failure" },
  webServer: {
    command: "ASTRO_TELEMETRY_DISABLED=1 bun --bun astro preview --port 4322",
    url: "http://localhost:4322/timeline",
    reuseExistingServer: !process.env["CI"],
  },
  projects: [
    {
      name: "phone",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 390, height: 844 } },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } },
    },
  ],
});
