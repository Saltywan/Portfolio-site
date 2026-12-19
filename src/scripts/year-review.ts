// The two views share the same static page. Real entry links always return to the full timeline.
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
  const reviewing =
    params.get("view") === "review" && !!year && !document.querySelector("[data-chronology] :target");
  review.hidden = !reviewing;
  chronology.hidden = reviewing;
  filters.hidden = reviewing;
  for (const view of views) {
    const active = view.dataset["view"] === (reviewing ? "review" : "list");
    view.setAttribute("aria-current", active ? "page" : "false");
  }
  for (const section of years) section.hidden = section !== year;
  for (const link of links) {
    const active = link.dataset["reviewLink"] === year?.dataset["reviewYear"];
    link.setAttribute("aria-current", active ? "page" : "false");
  }
  document.dispatchEvent(new Event("timeline:filtered"));
}

for (const link of [...views, ...links]) {
  link.addEventListener("click", (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.getAttribute("aria-current") === "page") return;
    history.pushState(null, "", link.href);
    update();
  });
}
window.addEventListener("popstate", update);
update();

export {};
