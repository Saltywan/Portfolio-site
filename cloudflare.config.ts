import { defineConfig } from "cf/config";

// Hosting: Cloudflare Workers static assets. `bun run deploy` uploads dist/; there is no server code.
// Test address: saltywan.<account>.workers.dev. saltywan.com is attached at the switch-over, not here.
export default defineConfig({
  worker: {
    name: "saltywan",
    compatibilityDate: "2026-12-23",
    workersDev: true,
    previewUrls: false,
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
