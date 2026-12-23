import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";

// Static site. URL rules: no trailing slash, one .html file per page
// (matches Workers `html_handling: "drop-trailing-slash"`). See alpha-docs/ARCHITECTURE.md.
export default defineConfig({
  site: "https://saltywan.com",
  trailingSlash: "never",
  build: { format: "file" },
  // Drafts never build on production, so the sitemap only lists published pages. About and the 404 are noindex.
  integrations: [sitemap({ filter: (page) => !/\/(404|about)$/.test(page) })],
  // Plain code blocks on the tile colour, as on the boards (Shiki writes inline dark colours).
  markdown: { syntaxHighlight: false },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Fraunces",
      cssVariable: "--font-display",
      weights: [500],
      styles: ["normal", "italic"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Figtree",
      cssVariable: "--font-body",
      weights: [400, 500, 600, 700],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Arial", "sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Noto Sans Thai",
      cssVariable: "--font-thai",
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["thai"],
      fallbacks: ["sans-serif"],
    },
  ],
  vite: {
    // The CSP is `script-src 'self'`, so no script may be inlined into the HTML.
    // Astro inlines small bundled scripts below this limit; 0 turns that off.
    build: { assetsInlineLimit: 0 },
  },
});
