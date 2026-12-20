// Keep the standard list links when storage is unavailable or there is no saved filter.
for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-collection-back]")) {
  const page = link.pathname.slice(1);
  try {
    const params = new URLSearchParams(sessionStorage.getItem("wan-filters-" + page) ?? "");
    if (!params.size) continue;
    link.search = params.toString();
    const scope = params.get("scope");
    const labels = params.getAll("tag");
    if (scope) labels.unshift(scope.charAt(0).toUpperCase() + scope.slice(1));
    if (labels.length)
      link.textContent = (page === "projects" ? "← Projects" : "← Journal") + " · " + labels.join(", ");
  } catch {
    // Keep the unfiltered link.
  }
}
