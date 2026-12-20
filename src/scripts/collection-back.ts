// Only an actual click from the matching list earns a contextual return link.
// A search, Home or adjacent item keeps the explicit unfiltered destination.
function restoreReturnLinks(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>("[data-collection-back]");
  const path = links[0]?.pathname;
  if (!path || !document.referrer) return;
  const from = new URL(document.referrer);
  if (from.origin !== location.origin || from.pathname.replace(/\/$/, "") !== path) return;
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
