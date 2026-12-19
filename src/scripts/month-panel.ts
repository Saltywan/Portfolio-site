// "Browse by month" (BEHAVIOUR.md "Activity month panel"): pick a month in the chart or
// the panel's menu to list its entries. On phones the panel is a bottom sheet. The open
// month is remembered for the tab, so coming back from the Timeline reopens it.
import { formatEntryDate, type YearMonth } from "../lib/timeline";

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
    const title = active.querySelector("[data-pk-title]");
    const count = active.querySelector("[data-pk-count]");
    const select = active.querySelector<HTMLSelectElement>("[data-pk-select]");
    const list = active.querySelector("[data-pk-rows]");
    const yearLink = active.querySelector<HTMLAnchorElement>("[data-pk-year]");
    if (title) title.textContent = formatEntryDate(current as YearMonth);
    if (count) count.textContent = rows.length === 1 ? "1 entry" : `${rows.length} entries`;
    if (select) select.value = current;
    if (yearLink) {
      yearLink.href = `/timeline#y${year}`;
      yearLink.textContent = `All of ${year} on the Timeline →`;
    }
    list?.replaceChildren(
      ...rows.map((row) => {
        const link = document.createElement("a");
        link.className = "pkrow";
        link.href = row.href;
        const dot = document.createElement("span");
        dot.className = `pkdot k-${row.k}`;
        dot.setAttribute("aria-hidden", "true");
        const text = document.createElement("span");
        text.textContent = row.t;
        const cat = document.createElement("span");
        cat.className = "pkc";
        cat.textContent = row.c;
        link.append(dot, text, cat);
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
  };

  const close = (): void => {
    pick(null);
    opener.focus({ preventScroll: true });
  };

  const focusSelect = (): void => {
    panelFor()?.querySelector<HTMLSelectElement>("[data-pk-select]")?.focus();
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
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    });
    panel.querySelector<HTMLSelectElement>("[data-pk-select]")?.addEventListener("change", (event) => {
      pick((event.target as HTMLSelectElement).value);
    });
    for (const step of panel.querySelectorAll<HTMLElement>("[data-pk-step]")) {
      step.addEventListener("click", () => {
        const delta = Number(step.dataset["pkStep"]);
        const at = current === null ? busy.length - 1 : busy.indexOf(current);
        pick(busy[(at + delta + busy.length) % busy.length] ?? null);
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
