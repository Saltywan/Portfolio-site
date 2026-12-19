// Projects tag filter: one chip at a time, Clear, a live count, and the Backlog
// following the filter (alpha-docs/BEHAVIOUR.md "Filters"). Remembered for the tab.

import { formatProjectAnnouncement, matchesProjectTag } from "../lib/projects";

const STORAGE_KEY = "wan-pj";
const bar = document.querySelector<HTMLElement>("[data-project-filters]");
const chips = [...document.querySelectorAll<HTMLButtonElement>("[data-project-tag]")];
const tags = new Set(chips.map((chip) => chip.dataset["projectTag"] ?? ""));
const list = document.querySelector<HTMLElement>("[data-project-list]");
const backlog = document.querySelector<HTMLElement>("[data-project-backlog]");
const count = document.querySelector<HTMLElement>("[data-project-count]");
const empty = document.querySelector<HTMLElement>("[data-project-empty]");
const cards = [...document.querySelectorAll<HTMLElement>("article[data-tags]")];

function load(): string | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const { tag } = saved as Record<string, unknown>;
      if (typeof tag === "string" && tags.has(tag)) return tag;
    }
  } catch {
    // Storage blocked or bad JSON: start unfiltered.
  }
  return null;
}

function save(tag: string | null): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ tag }));
  } catch {
    // Storage blocked: the filter lasts for this page only.
  }
}

let current = load();

function visibleIn(container: HTMLElement | null): number {
  return container ? container.querySelectorAll("article[data-tags]:not([hidden])").length : 0;
}

function apply(announce: boolean): void {
  for (const card of cards) {
    const cardTags = (card.dataset["tags"] ?? "").split("|").filter(Boolean);
    card.hidden = !matchesProjectTag(cardTags, current);
  }
  const shownMain = visibleIn(list);
  const shownBacklog = visibleIn(backlog);
  if (backlog) backlog.hidden = shownBacklog === 0;
  if (empty) empty.hidden = shownMain > 0;
  for (const chip of chips) {
    chip.setAttribute("aria-pressed", String(chip.dataset["projectTag"] === current));
  }
  for (const clear of bar?.querySelectorAll<HTMLElement>("[data-project-clear]") ?? []) {
    clear.hidden = current === null;
  }
  if (count && announce) count.textContent = formatProjectAnnouncement(shownMain + shownBacklog, current);
  save(current);
}

function setTag(next: string | null): void {
  current = next;
  apply(true);
}

apply(false);

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const chip = target?.closest<HTMLElement>("[data-project-tag]");
  if (chip) {
    const tag = chip.dataset["projectTag"] ?? "";
    setTag(current === tag ? null : tag);
    return;
  }
  if (target?.closest("[data-project-clear]")) {
    setTag(null);
    // Focus goes back to the filter controls (BEHAVIOUR.md "Filters").
    chips[0]?.focus();
  }
});
