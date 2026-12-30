// Dock: once the header has scrolled away, a compact header slides in on scroll up
// and hides on scroll down (BEHAVIOUR.md "Header on scroll").

const dock = document.querySelector<HTMLElement>("[data-dock]");
const header = document.querySelector<HTMLElement>("header.top");

if (dock && header) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href="#top"]')) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
      header.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    });
  }
  let lastY = window.scrollY;
  let on = false;

  const set = (next: boolean): void => {
    if (next === on) return;
    on = next;
    dock.classList.toggle("dock-on", on);
    document.body.classList.toggle("has-dock", on);
    if (!on) {
      dock.dispatchEvent(new Event("menu:close"));
      moveFocusToHeader();
    }
  };

  // Hiding the dock would drop keyboard focus, so hand it to the same control in the header.
  const moveFocusToHeader = (): void => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !dock.contains(active)) return;
    const href = active.getAttribute("href");
    const twin = href
      ? header.querySelector<HTMLElement>(`a[href="${href}"]`)
      : header.querySelector<HTMLElement>(
          ["data-search-open", "data-theme-toggle", "data-menu-toggle"]
            .filter((name) => active.hasAttribute(name))
            .map((name) => `[${name}]`)
            .join(",") || "a",
        );
    twin?.focus({ preventScroll: true });
  };

  const update = (): void => {
    const y = window.scrollY;
    const past = header.getBoundingClientRect().bottom < 0;
    const menuOpen = dock.classList.contains("dmenu-open");
    if (!past) set(false);
    else if (y < lastY - 4) set(true);
    else if (y > lastY + 4 && !menuOpen && !dock.contains(document.activeElement)) set(false);
    lastY = y;
  };

  window.addEventListener("scroll", update, { passive: true });
}

export {};
