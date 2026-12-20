// Projects and Journal share the same list controls. The DOM starts in editorial order.
import { compareMonths, matchesTags, readTags, toggleTag, writeTags } from "../lib/filters";
import { filterBar } from "./filter-bar";

const list = document.querySelector<HTMLElement>("[data-filter-results]");
const backlog = document.querySelector<HTMLElement>("[data-project-backlog]");
const backlogGrid = backlog?.querySelector<HTMLElement>("[data-backlog-grid]");
const rows = [...document.querySelectorAll<HTMLElement>("[data-list-item]")].map((el) => ({
  el,
  tags: (el.dataset["tags"] ?? "").split("|").filter(Boolean),
  date: el.dataset["date"],
  bucket: el.dataset["bucket"],
  inBacklog: backlog?.contains(el),
}));
let scope = "all";
let tags: string[] = [];
const bar = filterBar({
  tag(tag) {
    tags = toggleTag(tags, tag);
    apply(true);
  },
  scope(next) {
    scope = next;
    apply(true);
  },
  sort() {
    apply(true);
  },
  clear() {
    scope = "all";
    tags = [];
    apply(true);
  },
});
const key = "wan-filters-" + bar.page;
const defaultSort = bar.sort.options[0]?.value ?? "newest";
let order = defaultSort;

function reorder(): void {
  if (order === bar.sort.value) return;
  order = bar.sort.value;
  const byDate = order !== "featured";
  const sorted = byDate ? [...rows].sort((a, b) => compareMonths(a.date, b.date, order === "oldest")) : rows;
  for (const row of sorted) {
    const destination = !byDate && row.inBacklog ? backlogGrid : list;
    destination?.append(row.el);
    const dateLabel = row.el.querySelector<HTMLElement>("[data-date-label]");
    if (dateLabel) dateLabel.hidden = !byDate;
    if (row.inBacklog) row.el.querySelector("h3")?.setAttribute("aria-level", byDate ? "2" : "3");
  }
}

function apply(announce: boolean): void {
  reorder();
  const matching = new Set(rows.filter((row) => matchesTags(row.tags, tags, bar.groups)));
  const totals = Object.fromEntries(
    bar.scopes.map((choice) => [
      choice,
      rows.filter((row) => matching.has(row) && (choice === "all" || choice === row.bucket)).length,
    ]),
  );
  const inScope = rows.filter((row) => scope === "all" || row.bucket === scope);
  for (const row of rows) row.el.hidden = (scope !== "all" && scope !== row.bucket) || !matching.has(row);
  for (const section of [list, backlog]) {
    if (section) section.hidden = !section.querySelector("[data-list-item]:not([hidden])");
  }
  bar.update({
    tags,
    scope,
    totals,
    inScope: inScope.map((row) => row.tags),
    shown: totals[scope] ?? 0,
    announce,
  });

  const url = new URL(location.href);
  const filters = new URLSearchParams();
  writeTags(filters, tags);
  if (scope !== "all") filters.set("scope", scope);
  if (order !== defaultSort) filters.set("sort", order);
  for (const name of ["tag", "scope", "sort"]) url.searchParams.delete(name);
  filters.forEach((value, name) => url.searchParams.append(name, value));
  if (url.href !== location.href) history.replaceState(history.state, "", url);
  try {
    sessionStorage.setItem(key, filters.toString());
  } catch {
    // The current URL still works with storage disabled.
  }
}

function load(): void {
  let params = new URLSearchParams(location.search);
  // A shared link wins over the last selection in this tab.
  if (!["tag", "scope", "sort"].some((name) => params.has(name)) && history.state?.filterPage !== bar.page) {
    try {
      params = new URLSearchParams(sessionStorage.getItem(key) ?? "");
    } catch {
      // Keep the server defaults.
    }
  }
  history.replaceState({ ...history.state, filterPage: bar.page }, "");
  tags = readTags(params, bar.allowed);
  const requested = params.get("scope") ?? "all";
  scope = bar.scopes.includes(requested) ? requested : "all";
  bar.sort.value = params.get("sort") ?? defaultSort;
  if (!bar.sort.value) bar.sort.value = defaultSort;
  apply(false);
}

load();
window.addEventListener("popstate", load);

// A detail page's own return link creates a new history entry. Restore the list position once.
const scrollKey = key + "-scroll";
document.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link =
    event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("[data-list-item] a") : null;
  if (!link) return;
  try {
    sessionStorage.setItem(
      scrollKey,
      JSON.stringify({ detail: link.href, list: location.href, y: window.scrollY }),
    );
  } catch {
    // Browser Back still has its own scroll restoration.
  }
});
try {
  const saved = sessionStorage.getItem(scrollKey);
  sessionStorage.removeItem(scrollKey);
  if (saved) {
    const { detail, list, y } = JSON.parse(saved);
    if (detail === document.referrer && list === location.href && Number.isFinite(y))
      requestAnimationFrame(() => window.scrollTo(0, y));
  }
} catch {
  // Storage unavailable or invalid.
}
