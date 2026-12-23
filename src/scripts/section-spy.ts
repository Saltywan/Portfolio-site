// Marks the section being read in the section rail (wide screens) and the section bar
// (narrower screens), and in a long post's Contents list. Rail and bar appear once the
// header has scrolled away.
const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-section-link]")];
const rail = document.querySelector<HTMLElement>("[data-srail]");
const bar = document.querySelector<HTMLElement>("[data-secbar]");
const button = document.querySelector<HTMLButtonElement>("[data-secbtn]");
const now = document.querySelector<HTMLElement>("[data-secnow]");
const header = document.querySelector<HTMLElement>("header.top");
const footer = document.querySelector<HTMLElement>("footer");
const ids = [...new Set(links.map((l) => l.dataset["sectionLink"] ?? ""))];
const sections = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);

let queued = false;

const setOpen = (open: boolean): void => {
  bar?.classList.toggle("sec-open", open);
  button?.setAttribute("aria-expanded", String(open));
};

function update(): void {
  queued = false;
  // As the footer scrolls in, the line moves down with it, so a short last section still gets
  // its turn before the rail makes way for the footer.
  const footerTop = footer?.getBoundingClientRect().top ?? Infinity;
  const line = 120 + Math.max(0, window.innerHeight - footerTop);
  // "top" can be the page itself, with no element of its own.
  let current = ids[0];
  for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section.id;
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2)
    current = sections.at(-1)?.id;
  for (const link of links)
    link.setAttribute("aria-current", String(link.dataset["sectionLink"] === current));
  const label = links.find((l) => l.dataset["sectionLink"] === current && l.classList.contains("secitem"));
  if (now && label) now.textContent = label.textContent;

  const pastHeader = header ? header.getBoundingClientRect().bottom < 0 : true;
  const railBottom = rail ? window.innerHeight / 2 + rail.offsetHeight / 2 : window.innerHeight * 0.6;
  const footerIn = footerTop < railBottom + 16;
  const focused = Boolean(rail?.contains(document.activeElement) || bar?.contains(document.activeElement));
  const off = !focused && (!pastHeader || footerIn);
  rail?.classList.toggle("rail-off", off);
  bar?.classList.toggle("rail-off", off);
  if (off) setOpen(false);
}

function queue(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

for (const link of links) {
  link.addEventListener("click", () => {
    const target = document.getElementById(link.hash.slice(1));
    if (target) target.toggleAttribute("data-jump-up", target.getBoundingClientRect().top < 60);
  });
}
button?.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"));
bar?.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest(".secitem")) setOpen(false);
});
bar?.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && button?.getAttribute("aria-expanded") === "true") {
    setOpen(false);
    button.focus();
  }
});
function dismiss(event: Event): void {
  if (bar?.classList.contains("sec-open") && event.target instanceof Node && !bar.contains(event.target))
    setOpen(false);
}
document.addEventListener("click", dismiss);
document.addEventListener("focusin", dismiss);
window.addEventListener("scroll", queue, { passive: true });
window.addEventListener("resize", queue);
update();

export {};
