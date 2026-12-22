import { originKey, returnLink, type Origin } from "../lib/return-link";

// Points a detail page's back links at the page the reader came from: the list, Timeline row
// or Home section. The rules are in lib/return-link.ts; the clicks are saved by remember-origin.ts.
const here = location.href.split("#")[0] ?? "";
let origin: Origin | undefined;
try {
  origin = JSON.parse(sessionStorage.getItem(originKey(here)) ?? "null") ?? undefined;
} catch {
  // Storage unavailable or invalid: the referrer still works.
}
for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-collection-back]")) {
  const target = returnLink(origin, here, document.referrer, link.href);
  if (!target) continue;
  link.href = target.href;
  if (target.label) link.textContent = target.label;
}
