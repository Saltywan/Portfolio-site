// Outdated APIs and forbidden files, from scripts/stale-patterns.json.
// "error" rules and forbidden files fail; "warn" rules only print.
// Usage: bun run scripts/check-stale.ts [--staged]
import { existsSync } from "node:fs";
import { matcher, repoFiles } from "./repo-files";

interface Pattern {
  id: string;
  regex: string;
  files: string[];
  message: string;
  docs?: string;
  level: "error" | "warn";
}
interface Config {
  patterns: Pattern[];
  forbiddenFiles: { path: string; message: string }[];
}

const config = (await Bun.file("scripts/stale-patterns.json").json()) as Config;
const files = (await repoFiles(process.argv.includes("--staged"))).filter(
  (f) => f !== "scripts/stale-patterns.json" && existsSync(f),
);
let errors = 0;
let warnings = 0;

for (const forbidden of config.forbiddenFiles) {
  if (existsSync(forbidden.path)) {
    console.error(`error  ${forbidden.path}: ${forbidden.message}`);
    errors += 1;
  }
}

for (const pattern of config.patterns) {
  const matches = matcher(pattern.files);
  const regex = new RegExp(pattern.regex, "gm");
  for (const file of files.filter(matches)) {
    const text = await Bun.file(file).text();
    for (const hit of text.matchAll(regex)) {
      const line = text.slice(0, hit.index).split("\n").length;
      const where = `${file}:${line}`;
      const docs = pattern.docs ? ` (${pattern.docs})` : "";
      if (pattern.level === "error") {
        console.error(`error  ${where} [${pattern.id}] ${pattern.message}${docs}`);
        errors += 1;
      } else {
        console.warn(`warn   ${where} [${pattern.id}] ${pattern.message}${docs}`);
        warnings += 1;
      }
    }
  }
}

console.log(`check-stale: ${errors} error(s), ${warnings} warning(s)`);
if (errors > 0) process.exit(1);
