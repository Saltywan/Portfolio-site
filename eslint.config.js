// ESLint 10 flat config: TypeScript, Astro and accessibility rules.
import { defineConfig } from "eslint/config";
import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: [
      "dist/",
      ".astro/",
      ".wrangler/",
      ".cloudflare/",
      "node_modules/",
      "agent-notes/",
      "public/theme-init.js",
      "assets/",
    ],
  },
  tseslint.configs.recommended,
  astro.configs["flat/recommended"],
  astro.configs["flat/jsx-a11y-recommended"],
  {
    rules: {
      // docs/CODING.md §5: no eval, no new Function, no innerHTML with data.
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Use textContent or DOM methods (docs/CODING.md §5)." },
        { property: "outerHTML", message: "Use DOM methods (docs/CODING.md §5)." },
      ],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);
