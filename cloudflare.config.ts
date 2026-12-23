import { defineConfig } from "cf/config";

// Hosting: Cloudflare Workers static assets. `bun run deploy` uploads dist/; there is no server code.
// No public test address (owner's call): workersDev stays off. saltywan.com is attached at the switch-over.
export default defineConfig({
  worker: {
    name: "saltywan",
    compatibilityDate: "2026-12-23",
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
