// Internal links and #anchors in the built site (dist/). External links are not fetched.
import { Glob } from "bun";
import { existsSync } from "node:fs";

if (!existsSync("dist")) {
  console.error("dist/ not found. Run `bun run build` first.");
  process.exit(1);
}

const pages = new Map<string, Set<string>>(); // route -> ids on that page
const links: { from: string; href: string }[] = [];

function routeOf(file: string): string {
  const path = "/" + file.replace(/\.html$/, "");
  return path === "/index" ? "/" : path;
}

for await (const file of new Glob("**/*.html").scan("dist")) {
  const route = routeOf(file);
  const ids = new Set<string>();
  const rewriter = new HTMLRewriter()
    .on("[id]", { element: (el) => void ids.add(el.getAttribute("id") ?? "") })
    .on("a[href]", {
      element: (el) => void links.push({ from: route, href: el.getAttribute("href") ?? "" }),
    });
  await rewriter.transform(new Response(Bun.file(`dist/${file}`))).text();
  pages.set(route, ids);
}

const assetExists = (path: string): boolean => existsSync(`dist${decodeURIComponent(path)}`);
// Pages that are linked but not built yet. Remove each one as its page lands.
const PLANNED = ["/projects", "/toolbox", "/about", "/journal", "/notes/"];
const isPlanned = (route: string): boolean =>
  PLANNED.some((p) => (p.endsWith("/") ? route.startsWith(p) : route === p));

const broken: string[] = [];
for (const { from, href } of links) {
  if (/^(https?:|mailto:|tel:)/.test(href)) continue;
  const url = new URL(href, `https://site.invalid${from}`);
  const route = url.pathname.replace(/\/$/, "") || "/";
  const ids = pages.get(route);
  if (!ids) {
    if (isPlanned(route)) continue;
    if (!assetExists(url.pathname)) broken.push(`${from}: ${href} (no such page)`);
    continue;
  }
  const anchor = decodeURIComponent(url.hash.slice(1));
  if (anchor && !ids.has(anchor)) broken.push(`${from}: ${href} (no #${anchor} on ${route})`);
}

if (broken.length) {
  console.error(broken.join("\n"));
  console.error(`check-links: ${broken.length} broken link(s)`);
  process.exit(1);
}
console.log(
  `check-links: ${links.length} links on ${pages.size} pages OK (links to planned pages skipped: ${PLANNED.join(", ")})`,
);
