import { originKey, returnLink, type Origin } from "../lib/return-link";

// Only an actual click earns a contextual return link: back to the filtered list, or to the
// Timeline row or Home section that was clicked. A search or adjacent item keeps the default.
function restoreReturnLinks(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>("[data-collection-back]");
  const path = links[0]?.pathname;
  if (!path || !document.referrer) return;
  const from = new URL(document.referrer);
  if (from.origin !== location.origin) return;
  // The Timeline returns to the clicked row; Projects and Journal restore their own list below.
  if (path === "/timeline" || from.pathname.replace(/\/$/, "") !== path) {
    try {
      const here = location.href.split("#")[0] ?? "";
      const saved = sessionStorage.getItem(originKey(here));
      const origin = saved ? (JSON.parse(saved) as Origin) : undefined;
      const target = returnLink(origin, here, document.referrer);
      if (!target) return;
      for (const link of links) {
        link.href = target.href;
        link.textContent = target.label;
      }
    } catch {
      // Storage unavailable or invalid: keep the default link.
    }
    return;
  }
  try {
    const saved = sessionStorage.getItem("wan-filters-" + path.slice(1) + "-scroll");
    if (!saved) return;
    const { detail, list } = JSON.parse(saved);
    if (detail !== location.href || list !== from.href) return;
  } catch {
    return;
  }

  const params = from.searchParams;
  const scope = params.get("scope");
  const labels = params.getAll("tag");
  if (scope && scope !== "all") labels.unshift(scope.charAt(0).toUpperCase() + scope.slice(1));
  if (!labels.length && !params.has("sort")) return;
  for (const link of links) {
    link.href = from.href;
    if (labels.length)
      link.textContent = (path === "/projects" ? "← Projects" : "← Journal") + " · " + labels.join(", ");
  }
}

restoreReturnLinks();
