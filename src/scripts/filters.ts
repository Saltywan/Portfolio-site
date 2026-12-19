// Timeline filters and #<id> landing, in one module on purpose (docs/CODING.md §5):
// a direct link to an entry must be checked before a saved filter is restored.

import {
  EMPTY_TIMELINE_FILTER,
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

import { tagPicker } from "./tag-picker";

const picker = tagPicker();
const STORAGE_KEY = "wan-tl";
const rows = [...document.querySelectorAll<HTMLElement>(".trow")];
const sections = [...document.querySelectorAll<HTMLElement>("[data-year]")];
const yearLinks = [...document.querySelectorAll<HTMLElement>("[data-year-link]")];
const count = document.querySelector<HTMLElement>("[data-filter-count]");
const empty = document.querySelector<HTMLElement>("[data-filter-empty]");
const highlights = document.querySelector<HTMLButtonElement>("[data-filter-highlights]");

const entries: FilterableEntry[] = rows.map((row) => ({
  id: row.id,
  tags: (row.dataset["tags"] ?? "").split("|").filter(isTimelineTag),
  star: row.dataset["star"] === "true",
}));

function load(): TimelineFilterState {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const { tag, highlightsOnly } = saved as Record<string, unknown>;
      return {
        tag: typeof tag === "string" && isTimelineTag(tag) ? tag : null,
        highlightsOnly: highlightsOnly === true,
      };
    }
  } catch {
    // Storage blocked or bad JSON: start unfiltered.
  }
  return EMPTY_TIMELINE_FILTER;
}

function save(state: TimelineFilterState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: the filter lasts for this page only.
  }
}

let state = load();

function apply(announce: boolean): void {
  let shown = 0;
  rows.forEach((row, i) => {
    const entry = entries[i];
    const visible = entry !== undefined && matchesTimelineFilter(entry, state);
    row.hidden = !visible;
    if (visible) shown += 1;
  });
  for (const section of sections) {
    const any = section.querySelector(".trow:not([hidden])") !== null;
    section.hidden = !any;
    const divider = section.querySelector<HTMLElement>("[data-divider]");
    if (divider) divider.hidden = isFilterActive(state);
    for (const link of yearLinks) {
      if (link.dataset["yearLink"] === section.dataset["year"]) link.hidden = !any;
    }
  }
  for (const tag of document.querySelectorAll<HTMLElement>("[data-year] [data-filter-tag]")) {
    tag.setAttribute("aria-pressed", String(tag.dataset["filterTag"] === state.tag));
  }
  highlights?.setAttribute("aria-pressed", String(state.highlightsOnly));
  const active = isFilterActive(state);
  picker.update(
    state.tag,
    entries.filter((e) => !state.highlightsOnly || e.star).map((e) => e.tags),
    shown,
    active,
  );
  if (empty) empty.hidden = shown > 0;
  if (count && announce) count.textContent = active ? formatFilterAnnouncement(shown, state) : "";
  save(state);
  document.dispatchEvent(new Event("timeline:filtered"));
}

function setState(next: TimelineFilterState): void {
  state = next;
  apply(true);
}

function land(hash: string, smooth: boolean): void {
  const year = sections.find((section) => hash === `#${section.id}`);
  if (year) {
    // Incoming "All of ..." links show a complete year. In-page rail jumps keep the filter.
    if (year.hidden) setState(EMPTY_TIMELINE_FILTER);
    for (const other of document.querySelectorAll(".trow.hit")) other.classList.remove("hit");
    year.scrollIntoView({ block: "start" });
    return;
  }
  const result = resolveFilterForHash(entries, state, hash);
  if (!result.targetEntry) return;
  if (result.clearedFilter) setState(result.filter);
  const row = document.getElementById(result.targetEntry.id);
  if (!row) return;
  for (const other of document.querySelectorAll(".trow.hit")) other.classList.remove("hit");
  row.classList.add("hit");
  const detail = row.querySelector<HTMLDetailsElement>("[data-entry]");
  if (detail) detail.open = true;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ block: "start", behavior: smooth && !reduce ? "smooth" : "auto" });
}

// A fresh year link takes precedence even when only some of its entries would be hidden.
if (sections.some((section) => location.hash === `#${section.id}`)) state = EMPTY_TIMELINE_FILTER;
apply(false);
if (location.hash) land(location.hash, false);
window.addEventListener("hashchange", () => land(location.hash, true));

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const jump = target?.closest<HTMLAnchorElement>("[data-year-link]");
  if (jump) {
    // On an upward jump the compact header slides back in after native anchor positioning.
    const section = document.getElementById(jump.hash.slice(1));
    if (section) {
      const gap = parseFloat(getComputedStyle(section).getPropertyValue("--year-gap"));
      section.toggleAttribute("data-jump-up", section.getBoundingClientRect().top < gap);
    }
    return;
  }
  const tagButton = target?.closest<HTMLElement>("[data-filter-tag]");
  if (tagButton) {
    const tag = tagButton.dataset["filterTag"] ?? "";
    if (isTimelineTag(tag)) {
      // Keep the tapped row under the reader's finger as earlier years disappear.
      const row = tagButton.closest<HTMLElement>("[data-year] [data-tags]");
      const top = row?.getBoundingClientRect().top;
      setState(toggleTagFilter(state, tag));
      if (row && top !== undefined) window.scrollBy(0, row.getBoundingClientRect().top - top);
    }
    return;
  }
  if (target?.closest("[data-filter-highlights]")) {
    setState(toggleHighlightsFilter(state));
    return;
  }
  if (target?.closest("[data-filter-clear]")) {
    setState(EMPTY_TIMELINE_FILTER);
    picker.focus();
  }
});

// When clipboard access is unavailable the same anchor remains a normal permalink.
if (navigator.clipboard) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-copy-entry]")) {
    link.textContent = "Copy link";
    let timer = 0;
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void navigator.clipboard.writeText(link.href).then(
        () => {
          link.textContent = "Copied";
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            link.textContent = "Copy link";
          }, 1600);
        },
        () => {
          location.href = link.href;
        },
      );
    });
  }
}
