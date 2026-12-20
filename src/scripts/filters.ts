// Timeline filters and #<id> landing, in one module on purpose (docs/CODING.md §5):
// a direct link to an entry must be checked before applying the filters in the URL.

import { listParams, rememberFilters } from "./filter-memory";
import { filterBar } from "./filter-bar";
import { readTags, writeTags } from "../lib/filters";
import {
  EMPTY_TIMELINE_FILTER,
  formatEntryDate,
  type YearMonth,
  formatFilterAnnouncement,
  isFilterActive,
  isTimelineTag,
  matchesTimelineFilter,
  resolveFilterForHash,
  toggleHighlightsFilter,
  toggleTagFilter,
  type FilterableEntry,
  type TimelineFilterState,
} from "../lib/timeline";

const rows = [...document.querySelectorAll<HTMLElement>("[data-entry]")];
const sections = [...document.querySelectorAll<HTMLElement>("[data-year]")];
const yearLinks = [...document.querySelectorAll<HTMLElement>("[data-year-link]")];
const groups = sections.map((section) => ({ section, items: rows.filter((row) => section.contains(row)) }));
const rails = [document.querySelector("[data-rail]"), document.querySelector("[data-yjump]")];
let order = "newest";
let month: string | null = null;
let state: TimelineFilterState = EMPTY_TIMELINE_FILTER;

const entries: FilterableEntry[] = rows.map((row) => ({
  id: row.id,
  tags: (row.dataset["tags"] ?? "").split("|").filter(isTimelineTag),
  star: row.dataset["star"] === "true",
}));

const bar = filterBar({
  tag(tag) {
    if (isTimelineTag(tag)) setState(toggleTagFilter(state, tag));
  },
  scope(scope) {
    if ((scope === "highlights") === state.highlightsOnly) return;
    setState(toggleHighlightsFilter(state));
  },
  sort() {
    setState(state);
  },
  removeMonth() {
    month = null;
    setState(state);
  },
  clear() {
    month = null;
    setState(EMPTY_TIMELINE_FILTER);
  },
});
const { sort } = bar;
const highlightsFirst = sort.querySelector<HTMLOptionElement>('option[value="featured"]');

// The URL belongs to this history entry, so Back restores the reader's own view.
function load(): void {
  if (new URLSearchParams(location.search).get("view") === "review") return;
  const params = listParams("timeline");
  const period = params.get("month");
  month = period && rows.some((row) => row.dataset["date"] === period) ? period : null;
  const tags = readTags(params, bar.allowed).filter(isTimelineTag);
  const yearLink = sections.some((section) => location.hash === "#" + section.id);
  state = {
    tags,
    highlightsOnly: params.get("scope") !== "all" && (!yearLink || params.has("scope") || tags.length > 0),
  };
  sort.value = params.get("sort") ?? "newest";
  if (!sort.value) sort.value = "newest";
  apply(false);
  if (
    !location.hash &&
    (params.has("scope") || params.has("tag") || params.has("month") || params.has("sort"))
  )
    save();
}

function save(): void {
  const url = new URL(location.href);
  const params = url.searchParams;
  writeTags(params, state.tags);
  params.set("scope", state.highlightsOnly ? "highlights" : "all");
  if (order !== "newest") params.set("sort", order);
  else params.delete("sort");
  if (month) params.set("month", month);
  else params.delete("month");
  if (location.hash && document.getElementById(location.hash.slice(1))?.closest("[hidden]")) url.hash = "";
  rememberFilters("timeline", params);
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

function reorder(next: string): void {
  if (next === order) return;
  order = next;
  const oldest = order === "oldest";
  for (const { section, items } of oldest ? [...groups].reverse() : groups) {
    section.parentElement?.append(section);
    const sorted = [...items];
    if (oldest) sorted.reverse();
    if (order === "featured")
      sorted.sort((a, b) => Number(b.dataset["star"] === "true") - Number(a.dataset["star"] === "true"));
    const divider = section.querySelector<HTMLElement>("[data-divider]");
    if (divider && !divider.dataset["before"])
      divider.dataset["before"] = divider.nextElementSibling?.id ?? "";
    for (const item of sorted) {
      if (divider?.dataset["before"] === item.id) section.append(divider);
      section.append(item);
    }
  }
  for (const rail of rails) {
    const links = yearLinks.filter((link) => rail?.contains(link));
    rail?.append(...(oldest ? links.reverse() : links));
  }
}

function inMonth(i: number): boolean {
  return !month || rows[i]?.dataset["date"] === month;
}
function apply(announce: boolean): void {
  // Prioritising highlights only changes the order when the list includes other entries.
  if (highlightsFirst) highlightsFirst.disabled = state.highlightsOnly;
  if (state.highlightsOnly && sort.value === "featured") sort.value = "newest";
  reorder(sort.value);
  let shown = 0;
  let total = 0;
  let starred = 0;
  const all = { ...state, highlightsOnly: false };
  rows.forEach((row, i) => {
    const entry = entries[i];
    const match = entry !== undefined && inMonth(i) && matchesTimelineFilter(entry, all);
    if (match) {
      total++;
      if (entry.star) starred++;
    }
    const visible = match && (!state.highlightsOnly || entry.star);
    row.hidden = !visible;
    if (visible) shown += 1;
  });
  for (const section of sections) {
    const any = section.querySelector("[data-entry]:not([hidden])") !== null;
    section.hidden = !any;
    const divider = section.querySelector<HTMLElement>("[data-divider]");
    if (divider) divider.hidden = isFilterActive(state) || order !== "newest" || !!month;
    for (const link of yearLinks) {
      if (link.dataset["yearLink"] === section.dataset["year"]) link.hidden = !any;
    }
  }
  bar.update({
    tags: state.tags,
    scope: state.highlightsOnly ? "highlights" : "all",
    totals: { all: total, highlights: starred },
    inScope: entries
      .filter((entry, i) => inMonth(i) && (!state.highlightsOnly || entry.star))
      .map((entry) => entry.tags),
    shown,
    announce,
    announcement: formatFilterAnnouncement(shown, state),
    ...(month ? { month: formatEntryDate(month as YearMonth) } : {}),
  });
  document.dispatchEvent(new Event("timeline:filtered"));
}

function setState(next: TimelineFilterState): void {
  state = next;
  apply(true);
  save();
}

function land(hash: string, smooth: boolean): void {
  const year = sections.find((section) => hash === `#${section.id}`);
  if (year) {
    // Incoming "All of ..." links show a complete year. In-page rail jumps keep the filter.
    if (year.hidden) {
      month = null;
      setState(EMPTY_TIMELINE_FILTER);
    }
    for (const other of document.querySelectorAll(".trow.hit")) other.classList.remove("hit");
    year.scrollIntoView({ block: "start" });
    return;
  }
  const result = resolveFilterForHash(entries, state, hash);
  if (!result.targetEntry) return;

  const row = document.getElementById(result.targetEntry.id);
  if (!row) return;
  for (const other of document.querySelectorAll(".trow.hit")) other.classList.remove("hit");
  if (result.clearedFilter || row.hidden) {
    month = null;
    state = result.filter;
    apply(false);
  }
  row.classList.add("hit");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ block: "start", behavior: smooth && !reduce ? "smooth" : "auto" });
}

load();
if (location.hash) land(location.hash, false);
window.addEventListener("hashchange", () => land(location.hash, true));
window.addEventListener("popstate", load);
document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const jump = target?.closest<HTMLAnchorElement>("[data-year-link]");
  if (jump) {
    if (!new URLSearchParams(location.search).has("scope")) save();
    // On an upward jump the compact header slides back in after native anchor positioning.
    const section = document.getElementById(jump.hash.slice(1));
    if (section) {
      const gap = parseFloat(getComputedStyle(section).getPropertyValue("--year-gap"));
      section.toggleAttribute("data-jump-up", section.getBoundingClientRect().top < gap);
    }
    return;
  }
});
