// Both phone menus are disclosures. Keep only the visible one open, and hand keyboard
// focus to the links because the in-sky links come before the button in the DOM.
const compact = window.matchMedia("(max-width: 759px)");

for (const bar of document.querySelectorAll<HTMLElement>("[data-menu]")) {
  const button = bar.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  if (!button) continue;
  const list = document.getElementById(button.getAttribute("aria-controls") ?? "");
  const openClass = bar.hasAttribute("data-dock") ? "dmenu-open" : "menu-open";

  const set = (open: boolean): void => {
    bar.classList.toggle(openClass, open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close menu" : "Menu");
  };

  button.addEventListener("click", (event) => {
    const open = !bar.classList.contains(openClass);
    set(open);
    if (open && event.detail === 0) list?.querySelector("a")?.focus();
  });
  bar.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && bar.classList.contains(openClass)) {
      set(false);
      button.focus({ preventScroll: true });
    }
  });
  const dismiss = (event: Event): void => {
    if (bar.classList.contains(openClass) && event.target instanceof Node && !bar.contains(event.target)) {
      set(false);
    }
  };
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
  compact.addEventListener("change", () => set(false));
  bar.addEventListener("menu:close", () => set(false));
}

export {};
