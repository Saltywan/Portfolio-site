// The review shares the Timeline URL. History keeps the selected month on a trip to an entry.
const chronology = document.querySelector<HTMLElement>("[data-chronology]");
const review = document.querySelector<HTMLElement>("[data-review]");
const filters = document.querySelector<HTMLElement>("[data-filters]");
const years = [...document.querySelectorAll<HTMLElement>("[data-review-year]")];
const views = document.querySelectorAll<HTMLAnchorElement>("[data-view]");
const links = document.querySelectorAll<HTMLAnchorElement>("[data-review-link]");

function update(): void {
  if (!chronology || !review || !filters) return;
  const params = new URLSearchParams(location.search);
  const year = years.find((item) => item.dataset["reviewYear"] === params.get("year")) ?? years[0];
  // pushState can leave :target pointing at the previous year after the hash is gone.
  const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  const reviewing = params.get("view") === "review" && !!year && !chronology.contains(target);
  review.hidden = !reviewing;
  chronology.hidden = reviewing;
  filters.hidden = reviewing;
  for (const view of views) {
    const active = view.dataset["view"] === (reviewing ? "review" : "list");
    view.setAttribute("aria-current", active ? "page" : "false");
    if (view.dataset["view"] === "list")
      view.href = reviewing
        ? (history.state?.timelineReturn ?? `/timeline#y${year.dataset["reviewYear"]}`)
        : "/timeline";
  }
  for (const section of years) section.hidden = section !== year;
  for (const link of links) {
    const active = link.dataset["reviewLink"] === year?.dataset["reviewYear"];
    link.setAttribute("aria-current", active ? "page" : "false");
  }
  if (reviewing) {
    const months = year.querySelectorAll<HTMLButtonElement>("[data-review-month]");
    const scope = params.get("scope") === "all" ? "all" : "highlights";
    let period: string = scope;
    for (const month of months) {
      const key = month.dataset["reviewMonth"];
      const selected = !month.disabled && key === params.get("month");
      month.setAttribute("aria-pressed", String(selected));
      if (selected && key) period = key;
    }
    const annual = year.querySelector<HTMLElement>("[data-annual-scope]");
    if (annual) annual.hidden = period !== scope;
    for (const button of year.querySelectorAll<HTMLElement>("[data-scope-choice]"))
      button.setAttribute("aria-pressed", String(button.dataset["scopeChoice"] === scope));
    for (const panel of year.querySelectorAll<HTMLElement>("[data-period]")) {
      panel.hidden =
        period === "all" ? panel.dataset["period"] === "highlights" : panel.dataset["period"] !== period;
      const reset = panel.querySelector<HTMLButtonElement>("[data-month-reset]");
      if (reset) reset.hidden = period === "all";
    }
    for (const link of links) {
      const url = new URL(link.href);
      if (scope === "all") url.searchParams.set("scope", "all");
      else url.searchParams.delete("scope");
      link.href = url.href;
    }
  }
  document.dispatchEvent(new Event("timeline:filtered"));
}

for (const link of document.querySelectorAll<HTMLAnchorElement>(
  '[data-view="review"], [data-review-link], [data-open-review]',
)) {
  link.addEventListener("click", (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.getAttribute("aria-current") === "page") return;
    // Keep the list context private to this history entry, even across review years and reloads.
    const timelineReturn = review?.hidden ? location.href : history.state?.timelineReturn;
    history.pushState({ timelineReturn }, "", link.href);
    update();
    if (link.hasAttribute("data-open-review")) {
      document.querySelector<HTMLElement>('[data-view="review"]')?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  });
}
review?.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
  if (!button) return;
  const url = new URL(location.href);
  const choice = button.dataset["scopeChoice"];
  if (choice === "all") url.searchParams.set("scope", "all");
  else if (choice === "highlights") url.searchParams.delete("scope");
  const month = button.dataset["reviewMonth"];
  const active = review.querySelector<HTMLElement>(
    '[data-review-year]:not([hidden]) [data-review-month][aria-pressed="true"]',
  );
  if (month && button !== active) url.searchParams.set("month", month);
  else url.searchParams.delete("month");
  history.replaceState(history.state, "", url);
  update();
  if (!month) active?.focus({ preventScroll: true });
});
window.addEventListener("popstate", update);
update();

export {};
