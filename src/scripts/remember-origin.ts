// Remembers which page, and which row on it, opened a project, Timeline entry, post or note, so that page's
// back link can return there (collection-back.ts). Projects and Journal also save their own
// filters and scroll position in collection-filters.ts.
import { isDetailPath, originKey, type Origin } from "../lib/return-link";

document.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.origin !== location.origin || !isDetailPath(link.pathname)) return;
  const detail = link.href.split("#")[0] ?? "";
  try {
    // A search result or "Next project" is a fresh start, not a step into a list.
    if (link.closest("dialog, [data-search]") || link.rel === "next") {
      sessionStorage.removeItem(originKey(detail));
      return;
    }
    const origin: Origin = {
      detail,
      from: location.href.split("#")[0] ?? "",
      anchor: link.closest("[data-entry], section[id]")?.id ?? "",
    };
    sessionStorage.setItem(originKey(detail), JSON.stringify(origin));
  } catch {
    // Storage unavailable: the back link keeps its default.
  }
});
