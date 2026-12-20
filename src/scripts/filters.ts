// Timeline filters and #<id> landing, in one module on purpose (docs/CODING.md §5):
// a direct link to an entry must be checked before applying the filters in the URL.

import {
  EMPTY_TIMELINE_FILTER,
  FILTER_GROUPS,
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
const count = document.querySelector<HTMLElement>("[data-filter-count]");
const empty = document.querySelector<HTMLElement>("[data-filter-empty]");
const tools = document.querySelector<HTMLElement>("[data-filters]");
const panel = document.querySelector<HTMLDialogElement>("[data-tag-panel]");
const toggle = document.querySelector<HTMLButtonElement>("[data-filters-toggle]");
const sort = document.querySelector<HTMLSelectElement>("[data-sort]");
if (!tools || !panel || !toggle || !sort) throw new Error("Missing timeline controls");
const options = [...panel.querySelectorAll<HTMLButtonElement>("[data-option]")];
const mobile = matchMedia("(max-width: 759px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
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

// The URL belongs to this history entry, so Back restores the reader's own view.
function load(): void {
  const params = new URLSearchParams(location.search);
  if (params.get("view") === "review") return;
  const period = params.get("month");
  month = period && rows.some((row) => row.dataset["date"] === period) ? period : null;
  const tags = [...new Set(params.getAll("tag").filter(isTimelineTag))];
  const yearLink = sections.some((section) => location.hash === "#" + section.id);
  state = {
    tags,
    highlightsOnly: params.get("scope") !== "all" && (!yearLink || params.has("scope") || tags.length > 0),
  };
  if (sort) {
    sort.value = params.get("sort") ?? "newest";
    if (!sort.value) sort.value = "newest";
  }
  apply(false);
}

function save(): void {
  const url = new URL(location.href);
  const params = url.searchParams;
  params.delete("tag");
  for (const tag of state.tags) params.append("tag", tag);
  params.set("scope", state.highlightsOnly ? "highlights" : "all");
  if (order !== "newest") params.set("sort", order);
  else params.delete("sort");
  if (month) params.set("month", month);
  else params.delete("month");
  if (location.hash && document.getElementById(location.hash.slice(1))?.closest("[hidden]")) url.hash = "";
  history.replaceState(history.state, "", url);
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
  reorder(sort?.value ?? "newest");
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
  for (const button of document.querySelectorAll<HTMLElement>("[data-filter-tag]")) {
    const tag = button.dataset["filterTag"];
    button.setAttribute("aria-pressed", String(isTimelineTag(tag) && state.tags.includes(tag)));
  }
  for (const button of tools?.querySelectorAll<HTMLElement>("[data-scope-choice]") ?? []) {
    const number = button.querySelector("[data-scope-count]");
    if (number) number.textContent = String(button.dataset["scopeChoice"] === "highlights" ? starred : total);
    button.setAttribute(
      "aria-pressed",
      String((button.dataset["scopeChoice"] === "highlights") === state.highlightsOnly),
    );
  }
  for (const group of FILTER_GROUPS) {
    // Counts apply the other groups, so adding a second field can widen the result.
    const other = state.tags.filter((tag) => !group.tags.includes(tag));
    for (const option of options) {
      const tag = option.dataset["option"];
      if (!isTimelineTag(tag) || !group.tags.includes(tag)) continue;
      const n = entries.filter(
        (entry, i) => inMonth(i) && matchesTimelineFilter(entry, { ...state, tags: [...other, tag] }),
      ).length;
      const label = option.querySelector("[data-option-count]");
      if (label) label.textContent = String(n);
    }
  }
  const selected = tools?.querySelector<HTMLElement>("[data-selected]");
  if (selected) selected.hidden = !month && !state.tags.length;
  for (const chip of tools?.querySelectorAll<HTMLElement>("[data-remove]") ?? []) {
    const tag = chip.dataset["remove"];
    chip.hidden = !isTimelineTag(tag) || !state.tags.includes(tag);
  }
  const removeMonth = tools?.querySelector<HTMLElement>("[data-remove-month]");
  if (removeMonth) removeMonth.hidden = !month;
  const label = tools?.querySelector("[data-month-label]");
  if (label && month) label.textContent = formatEntryDate(month as YearMonth);
  const badge = tools?.querySelector<HTMLElement>("[data-selected-count]");
  if (badge) {
    badge.hidden = !state.tags.length;
    badge.textContent = state.tags.length ? String(state.tags.length) : "";
  }
  const show = tools?.querySelector("[data-show]");
  if (show) show.textContent = shown ? `Show ${shown} ${shown === 1 ? "entry" : "entries"}` : "Done";
  if (empty) empty.hidden = shown > 0;
  if (count && announce) count.textContent = formatFilterAnnouncement(shown, state);
  if (announce && !reduced.matches)
    document.querySelector("[data-filter-results]")?.animate({ opacity: [0.65, 1] }, { duration: 160 });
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
sort.addEventListener("change", () => {
  if (sort.value === "featured") setState({ ...state, highlightsOnly: false });
  else setState(state);
});

function closePicker(restore = true): void {
  panel?.close();
  toggle?.setAttribute("aria-expanded", "false");
  if (restore) toggle?.focus({ preventScroll: true });
}
function openPicker(): void {
  if (!panel || panel.open) return;
  if (mobile.matches) panel.showModal();
  else panel.show();
  toggle?.setAttribute("aria-expanded", "true");
  options[0]?.focus({ preventScroll: true });
}
mobile.addEventListener("change", () => {
  if (panel.open) closePicker();
});
toggle.addEventListener("click", () => (panel.open ? closePicker() : openPicker()));
panel.addEventListener("cancel", (e) => {
  e.preventDefault();
  closePicker();
});
panel.addEventListener("click", (e) => {
  if (e.target === panel || (e.target instanceof Element && e.target.closest("[data-done]"))) closePicker();
});
tools.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && panel.open) {
    e.preventDefault();
    closePicker();
    return;
  }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  if (e.target === toggle) {
    e.preventDefault();
    openPicker();
    return;
  }
  const i = options.findIndex((option) => option === e.target);
  if (i < 0) return;
  e.preventDefault();
  options[(i + options.length + (e.key === "ArrowDown" ? 1 : -1)) % options.length]?.focus();
});
document.addEventListener("click", (e) => {
  if (panel.open && !mobile.matches && e.target instanceof Node && !tools.contains(e.target))
    closePicker(false);
});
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
  const scope = target?.closest<HTMLElement>("[data-scope-choice]")?.dataset["scopeChoice"];
  if (scope && tools.contains(target) && (scope === "highlights") !== state.highlightsOnly) {
    if (scope === "highlights" && sort.value === "featured") sort.value = "newest";
    setState(toggleHighlightsFilter(state));
  }
  const remove = target?.closest<HTMLElement>("[data-remove]")?.dataset["remove"];
  if (isTimelineTag(remove)) {
    setState(toggleTagFilter(state, remove));
    toggle.focus();
  }
  if (target?.closest("[data-remove-month]")) {
    month = null;
    setState(state);
    toggle.focus();
  }
  if (target?.closest("[data-filter-clear]")) {
    month = null;
    setState(EMPTY_TIMELINE_FILTER);
    if (!panel.open) toggle.focus();
  }
});
