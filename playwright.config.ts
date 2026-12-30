import { defineConfig, devices } from "@playwright/test";

// Browser tests against the production build, on Cloudflare's local server, so public/_headers,
// real 404s and the no-trailing-slash redirects apply. Run `bun run build` first.
// Uses the installed Google Chrome (channel "chrome"), so no browser download is needed.
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  use: {
    baseURL: "http://localhost:4322",
    trace: "retain-on-failure",
    // Test visits never reach the real analytics.
    launchOptions: { args: ["--host-resolver-rules=MAP *cloudflareinsights.com ~NOTFOUND"] },
  },
  webServer: {
    command: "bunx wrangler dev --experimental-new-config --port 4322",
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
