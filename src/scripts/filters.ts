// Timeline filters and #<id> landing, in one module on purpose (docs/CODING.md §5):
// a direct link to an entry must be checked before applying the filters in the URL.

import { listParams, rememberFilters } from "./filter-memory";
import { filterBar } from "./filter-bar";
import { readTags, writeTags } from "../lib/filters";
import {
  EMPTY_TIMELINE_FILTER,
  entryFilters,
  formatEntryDate,
  inScope,
  isBeforeUni,
  type YearMonth,
  formatFilterAnnouncement,
  isTimelineFilter,
  isTimelineTag,
  matchesTimelineFilter,
  orderEntries,
  resolveFilterForHash,
  STAR_LEVELS,
  TIMELINE_ORDERS,
  TIMELINE_SCOPES,
  toggleTagFilter,
  type FilterableEntry,
  type TimelineFilterState,
  type TimelineOrder,
  type TimelineScope,
} from "../lib/timeline";

const rows = [...document.querySelectorAll<HTMLElement>("[data-entry]")];
const sections = [...document.querySelectorAll<HTMLElement>("[data-year]")];
const yearLinks = [...document.querySelectorAll<HTMLElement>("[data-year-link]")];
const overall = document.querySelector<HTMLElement>("[data-best-overall]");
const divider = document.querySelector<HTMLElement>("[data-divider]");
const dividerLabel = divider?.querySelector<HTMLElement>("[data-divider-label]");
const uniLabel = dividerLabel?.textContent ?? "";
const rails = [
  document.querySelector<HTMLElement>("[data-rail]"),
  document.querySelector<HTMLElement>("[data-yjump]"),
];
let order: TimelineOrder = "newest";
let month: string | null = null;
let state: TimelineFilterState = EMPTY_TIMELINE_FILTER;

const entries = rows.map((row) => {
  const star = STAR_LEVELS.find((level) => level === row.dataset["star"]);
  const placing = row.dataset["placing"];
  return {
    row,
    id: row.id,
    tags: (row.dataset["tags"] ?? "").split("|").filter(isTimelineTag),
    ...(star ? { star } : {}),
    ...(placing ? { placing } : {}),
  } satisfies FilterableEntry & { row: HTMLElement };
});
const years = sections.map((section) => ({
  section,
  items: entries.filter(({ row }) => section.contains(row)),
}));

const bar = filterBar({
  tag(tag) {
    if (isTimelineFilter(tag)) setState(toggleTagFilter(state, tag));
  },
  scope(choice) {
    const scope = readScope(choice);
    if (scope && scope !== state.scope) setState({ ...state, scope });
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

function readScope(value: string | null): TimelineScope | undefined {
  return TIMELINE_SCOPES.find((scope) => scope === value);
}

// The URL belongs to this history entry, so Back restores the reader's own view.
function load(): void {
  if (new URLSearchParams(location.search).get("view") === "review") return;
  const params = listParams("timeline");
  const period = params.get("month");
  month = period && rows.some((row) => row.dataset["date"] === period) ? period : null;
  const tags = readTags(params, bar.allowed).filter(isTimelineFilter);
  const yearLink = sections.some((section) => location.hash === "#" + section.id);
  state = {
    tags,
    // A bare year link shows that whole year; any other visit starts on Highlights.
    scope:
      readScope(params.get("scope")) ??
      (yearLink && !params.has("scope") && !tags.length ? "all" : "highlights"),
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
  params.set("scope", state.scope);
  if (order !== "newest") params.set("sort", order);
  else params.delete("sort");
  if (month) params.set("month", month);
  else params.delete("month");
  if (location.hash && document.getElementById(location.hash.slice(1))?.closest("[hidden]")) url.hash = "";
  rememberFilters("timeline", params);
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

function reorder(next: TimelineOrder): void {
  if (next === order) return;
  order = next;
  if (order === "best") {
    overall?.append(...orderEntries(entries, order).map(({ row }) => row));
    return;
  }
  const oldest = order === "oldest";
  for (const { section, items } of oldest ? [...years].reverse() : years) {
    section.parentElement?.append(section);
    section.append(...orderEntries(items, order).map(({ row }) => row));
  }
  for (const rail of rails) {
    const links = yearLinks.filter((link) => rail?.contains(link));
    rail?.append(...(oldest ? links.reverse() : links));
  }
}

/** Puts the uni line where the visible entries switch between uni and before uni, if they do. */
function placeDivider(): void {
  if (!divider || !dividerLabel) return;
  const shown = [...document.querySelectorAll<HTMLElement>("[data-entry]:not([hidden])")];
  const before = new Set(entries.filter(isBeforeUni).map(({ row }) => row));
  const next = shown.findIndex((row, i) => {
    const previous = shown[i - 1];
    return previous !== undefined && before.has(row) !== before.has(previous);
  });
  const row = shown[next];
  divider.hidden = !row;
  if (!row) return;
  dividerLabel.textContent = order === "best" ? (dividerLabel.dataset["bestLabel"] ?? uniLabel) : uniLabel;
  // Between two years the line goes above the year heading, not under it.
  const section = row.parentElement;
  const opensSection = section !== shown[next - 1]?.parentElement;
  (opensSection && section ? section : row).before(divider);
}

function apply(announce: boolean): void {
  reorder(TIMELINE_ORDERS.find((choice) => choice === sort.value) ?? "newest");
  const inPeriod = entries.filter(({ row }) => !month || row.dataset["date"] === month);
  const matching = inPeriod.filter((entry) => matchesTimelineFilter(entry, { ...state, scope: "all" }));
  const visible = new Set(matching.filter((entry) => inScope(entry, state.scope)));
  for (const entry of entries) entry.row.hidden = !visible.has(entry);
  for (const section of sections) {
    const any = section.querySelector("[data-entry]:not([hidden])") !== null;
    section.hidden = !any;
    for (const link of yearLinks) {
      if (link.dataset["yearLink"] === section.dataset["year"]) link.hidden = !any;
    }
  }
  if (overall) overall.hidden = order !== "best" || visible.size === 0;
  for (const rail of rails) if (rail) rail.hidden = order === "best";
  placeDivider();
  bar.update({
    tags: state.tags,
    scope: state.scope,
    totals: Object.fromEntries(
      TIMELINE_SCOPES.map((scope) => [scope, matching.filter((entry) => inScope(entry, scope)).length]),
    ),
    inScope: inPeriod.filter((entry) => inScope(entry, state.scope)).map(entryFilters),
    shown: visible.size,
    announce,
    announcement: formatFilterAnnouncement(visible.size, state),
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
      // "Best overall" has no years to land on.
      if (order === "best") sort.value = "newest";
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
