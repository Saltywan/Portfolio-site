// Journal: the All / Posts / Notes switch and the one-at-a-time tag filter.
// A ?tag= link (from a post's tag line) wins over the saved filter. Opening an entry
// saves the scroll position, and coming back from it restores it once.

import {
  EMPTY_JOURNAL_FILTER,
  formatJournalAnnouncement,
  isJournalScope,
  matchesJournalFilter,
  parseJournalFilter,
  setJournalScope,
  tagsInScope,
  toggleJournalTag,
  type JournalFilterState,
  type JournalItem,
} from "../lib/journal";

const STORAGE_KEY = "wan-jr";
const SCROLL_KEY = "wan-jr-y";

const rows = [...document.querySelectorAll<HTMLElement>(".rrow")];
const scopeButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-scope]")];
const chips = [...document.querySelectorAll<HTMLButtonElement>(".fchip[data-filter-tag]")];
const tagClear = document.querySelector<HTMLElement>(".tagbar [data-filter-clear]");
const count = document.querySelector<HTMLElement>("[data-filter-count]");
const empty = document.querySelector<HTMLElement>("[data-filter-empty]");

const items: Pick<JournalItem, "kind" | "tags">[] = rows.map((row) => ({
  kind: row.dataset["kind"] === "note" ? "note" : "post",
  tags: (row.dataset["tags"] ?? "").split("|").filter(Boolean),
}));
const knownTags = new Set(items.flatMap((item) => item.tags));

function load(): JournalFilterState {
  const linked = new URLSearchParams(location.search).get("tag");
  if (linked !== null && knownTags.has(linked)) return { scope: "all", tag: linked };
  try {
    return parseJournalFilter(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return EMPTY_JOURNAL_FILTER;
  }
}

function save(state: JournalFilterState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: the filter lasts for this page only.
  }
}

let state = load();
// A saved tag that no longer exists in its scope would hide everything.
if (state.tag !== null && !tagsInScope(items, state.scope).has(state.tag)) state = { ...state, tag: null };

function apply(announce: boolean): void {
  let shown = 0;
  rows.forEach((row, i) => {
    const item = items[i];
    const visible = item !== undefined && matchesJournalFilter(item, state);
    row.hidden = !visible;
    if (visible) shown += 1;
  });
  for (const button of scopeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset["scope"] === state.scope));
  }
  const available = tagsInScope(items, state.scope);
  for (const chip of chips) {
    const tag = chip.dataset["filterTag"] ?? "";
    chip.hidden = !available.has(tag);
    chip.setAttribute("aria-pressed", String(tag === state.tag));
  }
  if (tagClear) tagClear.hidden = state.tag === null;
  if (empty) empty.hidden = shown > 0;
  if (count && announce) count.textContent = formatJournalAnnouncement(shown, state.tag);
  save(state);
}

function setState(next: JournalFilterState): void {
  state = next;
  apply(true);
}

apply(false);
// The ?tag= link has done its job; drop it so a reload keeps the reader's own choice.
if (location.search) history.replaceState(history.state, "", location.pathname + location.hash);

// Coming back from an entry: restore where the reader was, once.
try {
  const y = Number(sessionStorage.getItem(SCROLL_KEY) ?? "");
  sessionStorage.removeItem(SCROLL_KEY);
  const from = document.referrer ? new URL(document.referrer) : null;
  const fromEntry = from?.origin === location.origin && /^\/(posts|notes)\//.test(from.pathname);
  if (y > 0 && fromEntry) requestAnimationFrame(() => window.scrollTo(0, y));
} catch {
  // Storage blocked or a bad referrer: start at the top.
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const scopeButton = target.closest<HTMLElement>("[data-scope]");
  if (scopeButton) {
    const scope = scopeButton.dataset["scope"];
    if (isJournalScope(scope)) setState(setJournalScope(state, scope));
    return;
  }
  const tagButton = target.closest<HTMLElement>("[data-filter-tag]");
  if (tagButton) {
    const tag = tagButton.dataset["filterTag"] ?? "";
    if (knownTags.has(tag)) setState(toggleJournalTag(state, tag));
    return;
  }
  if (target.closest("[data-filter-clear]")) {
    setState({ ...state, tag: null });
    // Focus goes back to the filter controls (BEHAVIOUR.md "Filters").
    chips.find((chip) => !chip.hidden)?.focus();
    return;
  }
  if (target.closest(".rlink")) {
    try {
      sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
    } catch {
      // Storage blocked: going back starts at the top.
    }
  }
});
