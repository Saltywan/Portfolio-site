// Search overlay (BEHAVIOUR.md "Search"). The index is a static JSON file built from
// the content (src/pages/search-index.json.ts). It is fetched the first time someone
// hovers, focuses or clicks a Search button, so normal page loads download nothing.

import {
  search,
  splitHighlightSegments,
  type SearchGroup,
  type SearchHit,
  type SearchIndex,
} from "../lib/search";

const dialog = document.querySelector<HTMLDialogElement>("[data-search]");
const input = dialog?.querySelector<HTMLInputElement>("#srq");
const list = dialog?.querySelector<HTMLElement>("#srlist");
const hint = dialog?.querySelector<HTMLElement>("[data-search-hint]");
const none = dialog?.querySelector<HTMLElement>("[data-search-none]");
const noneQuery = dialog?.querySelector<HTMLElement>("[data-search-q]");
const count = dialog?.querySelector<HTMLElement>("[data-search-count]");

if (dialog && input && list && hint && none && noneQuery && count) {
  let indexPromise: Promise<SearchIndex> | null = null;
  let flat: readonly SearchHit[] = [];
  let active = -1;
  let opener: HTMLElement | null = null;
  const expanded = new Set<SearchGroup>();

  const loadIndex = (): Promise<SearchIndex> => {
    indexPromise ??= fetch("/search-index.json").then((response) => {
      if (!response.ok) throw new Error(`Search index: HTTP ${response.status}`);
      return response.json() as Promise<SearchIndex>;
    });
    return indexPromise;
  };

  const select = (next: number): void => {
    active = flat.length === 0 ? -1 : (next + flat.length) % flat.length;
    for (const option of list.querySelectorAll<HTMLElement>("[role=option]")) {
      option.setAttribute("aria-selected", String(option.id === flat[active]?.id));
    }
    const current = flat[active];
    if (current) {
      input.setAttribute("aria-activedescendant", current.id);
      document.getElementById(current.id)?.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  };

  const renderHit = (hit: SearchHit): HTMLAnchorElement => {
    const link = document.createElement("a");
    link.className = "sritem";
    link.id = hit.id;
    link.href = hit.href;
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", "false");
    link.tabIndex = -1;
    const title = document.createElement("span");
    title.className = "srt";
    for (const part of splitHighlightSegments(hit.title, hit.highlights)) {
      if (part.matched) {
        const mark = document.createElement("mark");
        mark.textContent = part.text;
        title.append(mark);
      } else {
        title.append(part.text);
      }
    }
    link.append(title);
    const metaText = hit.meta ?? hit.date;
    if (metaText) {
      const meta = document.createElement("span");
      meta.className = "srm";
      meta.textContent = metaText;
      link.append(meta);
    }
    link.addEventListener("mouseenter", () => select(hit.flatIndex));
    link.addEventListener("click", () => close(false));
    return link;
  };

  let revision = 0;
  const render = async (): Promise<void> => {
    const request = ++revision;
    const query = input.value.trim();
    list.replaceChildren();
    flat = [];
    active = -1;
    input.removeAttribute("aria-activedescendant");
    hint.hidden = query !== "";
    none.hidden = true;
    input.setAttribute("aria-expanded", "false");
    if (query === "") {
      count.textContent = "";
      return;
    }
    let index: SearchIndex;
    try {
      index = await loadIndex();
    } catch {
      count.textContent = "Search is not available right now.";
      return;
    }
    if (request !== revision) return; // a newer keystroke won
    const result = search(index, query, { perGroup: 4, expanded });
    flat = result.flat;
    for (const group of result.groups) {
      const block = document.createElement("div");
      block.setAttribute("role", "group");
      const headingId = `srg-${group.group.toLowerCase()}`;
      block.setAttribute("aria-labelledby", headingId);
      const heading = document.createElement("p");
      heading.className = "srg";
      heading.id = headingId;
      const total = document.createElement("span");
      total.textContent = String(group.total);
      heading.append(`${group.group} `, total);
      block.append(heading, ...group.items.map(renderHit));
      if (group.hasMore) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "srmore";
        more.textContent = `Show all ${group.total}`;
        more.addEventListener("click", () => {
          expanded.add(group.group);
          void render().then(() => input.focus());
        });
        block.append(more);
      }
      list.append(block);
    }
    const n = result.total;
    count.textContent = n === 0 ? "No results" : n === 1 ? "1 result" : `${n} results`;
    input.setAttribute("aria-expanded", String(n > 0));
    if (n === 0) {
      noneQuery.textContent = query;
      none.hidden = false;
    } else {
      select(0);
    }
  };

  const open = (from: HTMLElement): void => {
    opener = from;
    document.querySelectorAll("[data-menu]").forEach((bar) => bar.dispatchEvent(new Event("menu:close")));
    void loadIndex().catch(() => undefined);
    dialog.showModal();
    input.focus();
    input.select();
  };

  const close = (restoreFocus = true): void => {
    if (dialog.open) dialog.close();
    if (restoreFocus) opener?.focus();
  };

  for (const button of document.querySelectorAll<HTMLElement>("[data-search-open]")) {
    const warm = (): void => void loadIndex().catch(() => undefined);
    button.addEventListener("pointerenter", warm, { once: true });
    button.addEventListener("focus", warm, { once: true });
    button.addEventListener("click", () => open(button));
  }
  dialog.querySelector("[data-search-close]")?.addEventListener("click", () => close());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close(); // click on the backdrop
  });

  let pending = Promise.resolve();
  input.addEventListener("input", () => {
    expanded.clear();
    // Clear stale options synchronously. Enter waits for the current index lookup.
    pending = render();
  });
  input.addEventListener("keydown", (event) => {
    // A search-type field would use the first Escape to clear its text; Escape closes instead.
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      const request = revision;
      void pending.then(() => {
        const hit = flat[active];
        if (!hit || !dialog.open || request !== revision) return;
        close(false);
        window.location.assign(hit.href);
      });
    }
  });
}
