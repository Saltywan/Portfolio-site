// Shared helper for the repo scripts: the files git knows about (tracked plus new,
// minus ignored), or only the staged ones with --staged.
import { $ } from "bun";

export async function repoFiles(staged: boolean): Promise<string[]> {
  const out = staged
    ? await $`git diff --cached --name-only --diff-filter=ACMR`.text()
    : await $`git ls-files -co --exclude-standard`.text();
  return out.split("\n").filter((line) => line !== "");
}

/** Glob list with "!" exclusions, as written in scripts/stale-patterns.json. */
export function matcher(patterns: readonly string[]): (file: string) => boolean {
  const include = patterns.filter((p) => !p.startsWith("!")).map((p) => new Bun.Glob(p));
  const exclude = patterns.filter((p) => p.startsWith("!")).map((p) => new Bun.Glob(p.slice(1)));
  return (file) => include.some((g) => g.match(file)) && !exclude.some((g) => g.match(file));
}
