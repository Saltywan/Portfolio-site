// Fails if the built site has an inline <script> (the CSP is script-src 'self').
// The allowed scripts without a bundle are the <head> ones: /theme-init.js, /weather-init.js
// and, on the Front, /sky-init.js.
import { Glob } from "bun";
import { existsSync } from "node:fs";

const ifBuilt = process.argv.includes("--if-built");
if (!existsSync("dist")) {
  if (ifBuilt) process.exit(0);
  console.error("dist/ not found. Run `bun run build` first.");
  process.exit(1);
}

const problems: string[] = [];
for await (const file of new Glob("**/*.html").scan("dist")) {
  const html = await Bun.file(`dist/${file}`).text();
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? "";
    const body = (match[2] ?? "").trim();
    if (!/\ssrc=/.test(attrs) || body !== "") problems.push(`${file}: inline <script${attrs}>`);
  }
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("check-dist: no inline scripts");
