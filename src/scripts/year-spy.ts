// Marks the year being read in the year rail (wide screens) and the sticky year bar,
// hides the rail over the header and footer, and styles the bar once it sticks.

const sections = () => [...document.querySelectorAll<HTMLElement>("[data-year]:not([hidden])")];
const links = [...document.querySelectorAll<HTMLElement>("[data-year-link]")];
const rail = document.querySelector<HTMLElement>("[data-rail]");
const yjump = document.querySelector<HTMLElement>("[data-yjump]");
const header = document.querySelector<HTMLElement>(".hdr");
const footer = document.querySelector<HTMLElement>("footer");

let queued = false;
let lastYear: string | undefined;

function update(): void {
  queued = false;
  const list = sections();
  const barRect = yjump && yjump.offsetParent !== null ? yjump.getBoundingClientRect() : null;
  const stuck = barRect !== null && barRect.top <= 60 && window.scrollY > 0;
  yjump?.setAttribute("data-stuck", String(stuck));
  const dock = document.body.classList.contains("has-dock") ? 57 : 0;
  // During the dock transition the bar is still moving after the final scroll event.
  // Use its destination so a jump immediately marks the right year.
  const line = dock + (stuck && barRect ? barRect.height : 0) + 24;

  let current = list[0]?.dataset["year"];
  if (window.scrollY > 1) {
    for (const section of list)
      if (section.getBoundingClientRect().top <= line) current = section.dataset["year"];
  }
  const doc = document.documentElement;
  if (list.length && window.innerHeight + window.scrollY >= doc.scrollHeight - 2) {
    current = list[list.length - 1]?.dataset["year"];
  }
  if (current !== lastYear) {
    lastYear = current;
    for (const link of links) {
      const active = link.dataset["yearLink"] === current;
      link.setAttribute("aria-current", String(active));
      if (active && yjump?.contains(link) && barRect) {
        const rect = link.getBoundingClientRect();
        if (rect.left < barRect.left || rect.right > barRect.right) {
          yjump.scrollLeft += rect.left - barRect.left - (barRect.width - rect.width) / 2;
        }
      }
    }
  }

  if (rail) {
    const headerGone = header ? header.getBoundingClientRect().bottom < 0 : true;
    const railBottom = window.innerHeight / 2 + rail.offsetHeight / 2;
    const footerIn = footer ? footer.getBoundingClientRect().top < railBottom + 16 : false;
    rail.classList.toggle("rail-off", !headerGone || footerIn || list.length === 0);
  }
}

function queue(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

window.addEventListener("scroll", queue, { passive: true });
window.addEventListener("resize", queue);
document.addEventListener("timeline:filtered", queue);
update();

export {};
