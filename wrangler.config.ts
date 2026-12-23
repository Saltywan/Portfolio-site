import { defineWranglerConfig } from "wrangler/experimental-config";

// Tells the local server for the browser tests which folder to serve. The hosting rules are in
// cloudflare.config.ts.
export default defineWranglerConfig({
  sendMetrics: false,
  assetsDirectory: "./dist",
});
