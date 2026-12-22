// Remembers which page, and which row on it, opened a project, Timeline entry, post or note, so that page's
// back link can return there (collection-back.ts). Projects and Journal also save their own
// filters and scroll position in collection-filters.ts.
import { isDetailPath, originKey, type Origin } from "../lib/return-link";

function read(page: string): Origin | undefined {
  return JSON.parse(sessionStorage.getItem(originKey(page)) ?? "null") ?? undefined;
}

document.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.origin !== location.origin || !isDetailPath(link.pathname)) return;
  const detail = link.href.split("#")[0] ?? "";
  const here = location.href.split("#")[0] ?? "";
  try {
    let origin: Origin = {
      detail,
      from: here,
      anchor: link.closest("[data-entry], details[id], section[id]")?.id ?? "",
    };
    if (link.closest("dialog, [data-search]") || link.rel === "next") {
      // A search result or "Next project" is a fresh start, not a step into a list.
      origin = { detail, from: "", anchor: "" };
    } else if (read(here)?.from === detail) {
      // Stepping back to the page that opened this one: it keeps its own way back.
      const first = read(detail);
      if (!first) return;
      origin = { ...first, via: here };
    }
    sessionStorage.setItem(originKey(detail), JSON.stringify(origin));
  } catch {
    // Storage unavailable: the back link falls back to the referrer.
  }
});
