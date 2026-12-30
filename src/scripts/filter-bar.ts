import { tagCounts, type FilterGroup } from "../lib/filters";

interface Actions {
  tag: (tag: string) => void;
  scope: (scope: string) => void;
  sort: (order: string) => void;
  clear: () => void;
  removeMonth?: () => void;
}
interface Results {
  tags: readonly string[];
  scope: string;
  totals: Readonly<Record<string, number>>;
  inScope: readonly (readonly string[])[];
  shown: number;
  announce: boolean;
  month?: string;
  announcement?: string;
}

export function filterBar(actions: Actions) {
  const count = document.querySelector<HTMLElement>("[data-filter-count]");
  const empty = document.querySelector<HTMLElement>("[data-filter-empty]");
  const tools = document.querySelector<HTMLElement>("[data-filters]");
  const panel = document.querySelector<HTMLDialogElement>("[data-tag-panel]");
  const toggle = document.querySelector<HTMLButtonElement>("[data-filters-toggle]");
  const sort = document.querySelector<HTMLSelectElement>("[data-sort]");
  if (!tools || !panel || !toggle || !sort) throw new Error("Missing filter controls");
  const options = [...panel.querySelectorAll<HTMLButtonElement>("[data-option]")];
  const tagButtons = document.querySelectorAll<HTMLButtonElement>("[data-filter-tag]");
  for (const button of tagButtons) button.disabled = false;
  const pickerCount = panel.querySelector("[data-picker-count]");
  const widen = tools.querySelectorAll<HTMLButtonElement>("[data-widen]");
  const message = tools.querySelector("[data-empty-message]");
  const clear = panel.querySelector<HTMLButtonElement>("[data-filter-clear]");
  const mobile = matchMedia("(max-width: 759px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const groupList: FilterGroup[] = [...panel.querySelectorAll<HTMLElement>("[data-filter-group]")].map(
    (group) => ({
      label: group.getAttribute("aria-label") ?? "",
      tags: [...group.querySelectorAll<HTMLElement>("[data-option]")].map((el) => el.dataset["option"] ?? ""),
    }),
  );
  const allowed = groupList.flatMap((group) => group.tags);
  const scopes = [...tools.querySelectorAll<HTMLElement>("[data-toolbar] [data-scope-choice]")].map(
    (button) => button.dataset["scopeChoice"] ?? "",
  );
  const page = tools.dataset["filters"];
  if (!page) throw new Error("Missing filter page");
  sort.addEventListener("change", () => actions.sort(sort.value));
  function closePicker(restore = true): void {
    panel?.close();
    toggle?.setAttribute("aria-expanded", "false");
    if (restore) toggle?.focus({ preventScroll: true });
  }
  function openPicker(): void {
    if (!panel || panel.open) return;
    if (mobile.matches) panel.showModal();
    else {
      panel.show();
      if (panel.getBoundingClientRect().bottom > window.innerHeight)
        panel.scrollIntoView({ block: "nearest" });
    }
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
  function dismissOutside(e: Event): void {
    if (!panel?.open || mobile.matches || !(e.target instanceof Node)) return;
    if (!panel.contains(e.target) && !toggle?.contains(e.target)) closePicker(false);
  }
  // A press outside the open desktop panel only closes it, like a native menu: the click
  // that follows is swallowed so the link or button underneath doesn't fire as well.
  let swallowClick = false;
  document.addEventListener(
    "pointerdown",
    (e) => {
      swallowClick = false;
      if (!panel.open || mobile.matches || e.button !== 0 || !(e.target instanceof Node)) return;
      if (panel.contains(e.target) || toggle.contains(e.target)) return;
      swallowClick = true;
      closePicker(false);
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      // detail 0 is a keyboard-triggered click: never swallow those.
      if (!swallowClick || e.detail === 0) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  document.addEventListener("click", dismissOutside);
  document.addEventListener("focusin", dismissOutside);

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
    if (!target) return;
    const { filterTag, scopeChoice, remove } = target.dataset;
    if (filterTag && allowed.includes(filterTag)) {
      const row = target.closest<HTMLElement>("[data-tags]");
      const top = row?.getBoundingClientRect().top;
      actions.tag(filterTag);
      if (row && top !== undefined) {
        if (row.hidden) toggle.focus();
        else window.scrollBy(0, row.getBoundingClientRect().top - top);
      }
    } else if (tools.contains(target)) {
      if (target.hasAttribute("data-widen")) {
        actions.scope("all");
        if (panel.open) closePicker();
        else toggle.focus();
        return;
      }
      if (scopeChoice) actions.scope(scopeChoice);
      if (remove) {
        actions.tag(remove);
        toggle.focus();
      }
      if (target.hasAttribute("data-remove-month")) {
        actions.removeMonth?.();
        toggle.focus();
      }
      if (target.hasAttribute("data-filter-clear")) {
        actions.clear();
        if (!panel.open) toggle.focus();
      }
    }
  });

  return {
    page,
    sort,
    scopes,
    groups: groupList,
    allowed,
    update({ tags, scope, totals, inScope, shown, announce, month, announcement }: Results) {
      const noun =
        page === "projects" ? (shown === 1 ? "project" : "projects") : shown === 1 ? "entry" : "entries";
      for (const button of tagButtons) {
        button.setAttribute("aria-pressed", String(tags.includes(button.dataset["filterTag"] ?? "")));
      }
      for (const button of tools.querySelectorAll<HTMLElement>("[data-scope-choice]")) {
        const choice = button.dataset["scopeChoice"] ?? "";
        button.setAttribute("aria-pressed", String(choice === scope));
        const number = button.querySelector("[data-scope-count]");
        if (number) number.textContent = String(totals[choice] ?? 0);
      }
      const counts = tagCounts(inScope, tags, groupList);
      for (const button of options) {
        const label = button.querySelector("[data-option-count]");
        if (label) label.textContent = String(counts.get(button.dataset["option"] ?? "") ?? 0);
      }
      const selected = tools.querySelector<HTMLElement>("[data-selected]");
      if (selected) selected.hidden = !month && !tags.length;
      for (const chip of tools.querySelectorAll<HTMLElement>("[data-remove]")) {
        const tag = chip.dataset["remove"];
        chip.hidden = tag === undefined || !tags.includes(tag);
      }
      const removeMonth = tools.querySelector<HTMLElement>("[data-remove-month]");
      if (removeMonth) {
        removeMonth.hidden = !month;
        if (month) removeMonth.setAttribute("aria-label", `Remove ${month}`);
      }
      const label = tools.querySelector("[data-month-label]");
      if (label && month) label.textContent = month;
      const badge = tools.querySelector<HTMLElement>("[data-selected-count]");
      const selectedCount = tags.length + Number(!!month);
      if (badge) {
        badge.hidden = selectedCount === 0;
        badge.textContent = selectedCount ? String(selectedCount) : "";
      }
      const total = totals["all"] ?? 0;
      const canWiden = shown === 0 && scope !== "all" && total > 0;
      const plural = scope === "featured" ? "featured projects" : scope;
      const units = scope === "all" ? noun : shown === 1 ? plural.slice(0, -1) : plural;
      const status = shown ? `${shown} ${units}` : canWiden ? `No ${plural}` : "No matches";
      if (pickerCount) pickerCount.textContent = month ? `${month} · ${status}` : status;
      for (const button of widen) {
        button.hidden = !canWiden;
        button.textContent = total === 1 ? "View 1 match" : `View all ${total}`;
      }
      if (clear) {
        const hide = canWiden || (!selectedCount && scope === "all");
        if (hide && document.activeElement === clear) options[0]?.focus();
        clear.hidden = hide;
      }
      if (empty) empty.hidden = shown > 0;
      if (message)
        message.textContent = canWiden
          ? `No ${plural} match these filters.`
          : `No ${noun} match these filters. Try removing a filter.`;
      if (count)
        count.textContent =
          announcement ?? `${shown} ${noun}` + (tags.length ? ` tagged ${tags.join(", ")}` : "");
      if (announce && !reduced.matches) {
        for (const result of document.querySelectorAll<HTMLElement>("[data-filter-results]:not([hidden])")) {
          result.animate({ opacity: [0.65, 1] }, { duration: 160 });
        }
      }
    },
  };
}
