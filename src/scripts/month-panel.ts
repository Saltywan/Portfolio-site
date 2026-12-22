// "Browse by month" (BEHAVIOUR.md "Activity month panel"): pick a month in the chart or
// the panel's menu to list its entries. On phones the panel is a bottom sheet. The open
// month is remembered for the tab, so coming back from the Timeline reopens it.
import { activityLabel, formatEntryDate, type YearMonth } from "../lib/timeline";

interface Row {
  t: string;
  href: string;
  k: string;
  c: string;
}

const STORAGE_KEY = "wan-pk";
const chart = document.querySelector<HTMLElement>("[data-chart]");
const opener = document.querySelector<HTMLButtonElement>("[data-pk-open]");
const acts = document.querySelector<HTMLElement>("[data-acts]");
const panels = [...document.querySelectorAll<HTMLElement>("[data-peek]")];

if (chart && opener && acts && panels.length) {
  let data: Record<string, Row[]> = {};
  try {
    data = JSON.parse(chart.dataset["chart"] ?? "{}") as Record<string, Row[]>;
  } catch {
    data = {};
  }
  const busy = Object.keys(data).sort(); // oldest first
  const sheet = window.matchMedia("(max-width: 759px)");
  let current: string | null = null;

  const panelFor = (): HTMLElement | undefined =>
    panels.find((p) => p.dataset["peek"] === (sheet.matches ? "as-sheet" : "in-zone"));

  // Keep one tab stop for the chart. Arrow keys skip months with no activity.
  const columns = [...acts.querySelectorAll<HTMLButtonElement>("[data-month]:enabled")];
  const newest = columns.at(-1);
  if (newest) newest.tabIndex = 0;
  for (const [index, col] of columns.entries()) {
    const reset = (): void => col.removeAttribute("data-dismissed");
    col.addEventListener("pointerleave", reset);
    col.addEventListener("blur", reset);
    col.addEventListener("focus", () => {
      for (const item of columns) item.tabIndex = item === col ? 0 : -1;
    });
    col.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        col.dataset["dismissed"] = "";
        if (current) close();
        return;
      }
      const to: Record<string, number> = {
        ArrowLeft: index - 1,
        ArrowRight: index + 1,
        Home: 0,
        End: columns.length - 1,
      };
      const next = to[event.key];
      if (next === undefined) return;
      event.preventDefault();
      columns[next]?.focus();
    });
  }

  const save = (month: string | null): void => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ month, y: window.scrollY }));
    } catch {
      // Storage blocked: nothing to restore later.
    }
  };

  const dot = (category: string): HTMLSpanElement => {
    const mark = document.createElement("span");
    mark.className = `pkdot k-${category}`;
    mark.setAttribute("aria-hidden", "true");
    return mark;
  };

  const showYear = (panel: HTMLElement, year: string): void => {
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-pk-era]")) {
      button.setAttribute("aria-pressed", String(button.dataset["pkEra"] === year));
    }
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-pk-choice]")) {
      const key = `${year}-${button.dataset["pkChoice"]}` as YearMonth;
      const rows = data[key] ?? [];
      button.value = key;
      button.disabled = rows.length === 0;
      button.setAttribute("aria-pressed", String(current === key));
      button.setAttribute("aria-label", activityLabel(key, rows.length));
      const count = button.querySelector("[data-pk-total]");
      if (count) count.textContent = rows.length ? String(rows.length) : "";
      button.querySelector("[data-pk-marks]")?.replaceChildren(...rows.map((row) => dot(row.k)));
    }
  };

  const toggleCalendar = (panel: HTMLElement, open: boolean): void => {
    const calendar = panel.querySelector<HTMLElement>("[data-pk-calendar]");
    const results = panel.querySelector<HTMLElement>("[data-pk-results]");
    const trigger = panel.querySelector("[data-pk-select]");
    const title = panel.querySelector("[data-pk-title]");
    if (!calendar || !results || !current || !trigger || !title) return;
    const date = formatEntryDate(current as YearMonth);
    title.textContent = open ? "Choose month" : date;
    trigger.setAttribute("aria-label", open ? `Choose month, back to ${date}` : `${date}, choose month`);
    trigger.setAttribute("aria-expanded", String(open));
    calendar.hidden = !open;
    results.hidden = open;
    panel.scrollTop = 0;
    if (open) {
      showYear(panel, current.slice(0, 4));
      const year = calendar.querySelector<HTMLButtonElement>('[data-pk-era][aria-pressed="true"]');
      year?.focus({ preventScroll: true });
      year?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  const reveal = (): void => {
    const panel = panelFor();
    if (!panel || sheet.matches || panel.hidden) return;
    const rect = panel.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 16) {
      window.scrollBy({
        top: Math.min(rect.top - 76, rect.bottom - window.innerHeight + 16),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  };

  const render = (): void => {
    const active = panelFor();
    for (const panel of panels) {
      const show = current !== null && panel === active;
      if (!show && panel instanceof HTMLDialogElement && panel.open) panel.close();
      panel.hidden = !show;
    }
    acts.classList.toggle("has-pick", current !== null);
    for (const col of acts.querySelectorAll<HTMLElement>("[data-month]")) {
      col.dataset["on"] = String(col.dataset["month"] === current);
    }
    opener.setAttribute("aria-expanded", String(current !== null));
    if (active) opener.setAttribute("aria-controls", active.id);
    if (current === null || !active) return;

    const rows = data[current] ?? [];
    const year = current.slice(0, 4);
    const count = active.querySelector("[data-pk-count]");
    const status = active.querySelector("[data-pk-status]");
    const list = active.querySelector("[data-pk-rows]");
    const yearLink = active.querySelector<HTMLAnchorElement>("[data-pk-year]");
    if (count) count.textContent = rows.length === 1 ? "1 entry" : `${rows.length} entries`;
    if (status) status.textContent = activityLabel(current as YearMonth, rows.length);
    toggleCalendar(active, false);
    for (const step of active.querySelectorAll<HTMLButtonElement>("[data-pk-step]")) {
      const next = busy[busy.indexOf(current) + Number(step.dataset["pkStep"])];
      step.disabled = !next;
      if (next) step.title = formatEntryDate(next as YearMonth);
      else step.removeAttribute("title");
    }
    const monthLink = active.querySelector<HTMLAnchorElement>("[data-pk-month]");
    if (monthLink) {
      monthLink.href = `/timeline?scope=all&month=${current}`;
      monthLink.textContent = `View ${formatEntryDate(current as YearMonth)} →`;
    }
    if (yearLink) {
      yearLink.href = `/timeline#y${year}`;
      yearLink.textContent = `All of ${year} →`;
    }
    list?.replaceChildren(
      ...rows.map((row) => {
        const link = document.createElement("a");
        link.className = "pkrow";
        link.href = row.href;
        link.draggable = false;
        const text = document.createElement("span");
        text.textContent = row.t;
        const cat = document.createElement("span");
        cat.className = "pkc";
        cat.textContent = row.c;
        const arrow = document.createElement("span");
        arrow.className = "pkgo";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "→";
        link.append(dot(row.k), text, cat, arrow);
        link.addEventListener("click", () => save(current));
        return link;
      }),
    );
    if (active instanceof HTMLDialogElement && !active.open) active.showModal();
  };

  const pick = (month: string | null): void => {
    current = month !== null && data[month] ? month : null;
    save(current);
    render();
    if (current) reveal();
  };

  const close = (): void => {
    pick(null);
    opener.focus({ preventScroll: true });
  };

  const focusSelect = (): void => {
    panelFor()?.querySelector<HTMLButtonElement>("[data-pk-select]")?.focus({ preventScroll: true });
  };

  opener.addEventListener("click", () => {
    if (current === null) {
      pick(busy.at(-1) ?? null);
      focusSelect();
    } else {
      close();
    }
  });
  acts.addEventListener("click", (event) => {
    const col = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-month]") : null;
    const month = col?.dataset["month"];
    if (!month) return;
    if (current === month) return close();
    pick(month);
    focusSelect();
  });
  for (const panel of panels) {
    if (panel instanceof HTMLDialogElement) {
      panel.addEventListener("cancel", (event) => {
        event.preventDefault();
        close();
      });
      panel.addEventListener("click", (event) => {
        if (event.target === panel && event.clientY < panel.getBoundingClientRect().top) close();
      });
    }
    const trigger = panel.querySelector<HTMLButtonElement>("[data-pk-select]");
    const choosing = () => trigger?.getAttribute("aria-expanded") === "true";
    trigger?.addEventListener("click", () => {
      toggleCalendar(panel, !choosing());
      reveal();
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (choosing()) {
          toggleCalendar(panel, false);
          focusSelect();
        } else close();
        return;
      }
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const direction = event.key === "ArrowRight" ? 1 : -1;
      if (!choosing() && current && event.target === trigger) {
        event.preventDefault();
        const next = busy[busy.indexOf(current) + direction];
        if (next) pick(next);
      } else if (
        choosing() &&
        event.target instanceof HTMLButtonElement &&
        event.target.matches("[data-pk-choice], [data-pk-era]")
      ) {
        event.preventDefault();
        const options = [
          ...(event.target.parentElement?.querySelectorAll<HTMLButtonElement>("button:enabled") ?? []),
        ];
        options[options.indexOf(event.target) + direction]?.focus();
      }
    });
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-pk-era]")) {
      button.addEventListener("click", () => showYear(panel, button.dataset["pkEra"] ?? ""));
    }
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-pk-choice]")) {
      button.addEventListener("click", () => {
        pick(button.value);
        focusSelect();
      });
    }
    for (const step of panel.querySelectorAll<HTMLButtonElement>("[data-pk-step]")) {
      step.addEventListener("click", () => {
        if (!current) return;
        const next = busy[busy.indexOf(current) + Number(step.dataset["pkStep"])];
        if (next) pick(next);
        if (step.disabled) focusSelect();
      });
    }
  }
  for (const button of document.querySelectorAll<HTMLElement>("[data-pk-close]")) {
    button.addEventListener("click", close);
  }
  sheet.addEventListener("change", () => {
    render();
    if (current) focusSelect();
  });

  // Coming back (for example from the Timeline): reopen the saved month at the same scroll.
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as {
      month?: string;
      y?: number;
    } | null;
    if (saved?.month && data[saved.month]) {
      current = saved.month;
      render();
      window.scrollTo(0, saved.y ?? 0);
      if (sheet.matches) focusSelect();
    }
  } catch {
    // Nothing saved.
  }
}
