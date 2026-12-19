// Phone menu in the header and in the dock: toggle, Escape closes and returns focus.

for (const bar of document.querySelectorAll<HTMLElement>("[data-menu]")) {
  const button = bar.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  if (!button) continue;
  const openClass = bar.hasAttribute("data-dock") ? "dmenu-open" : "menu-open";

  const set = (open: boolean): void => {
    bar.classList.toggle(openClass, open);
    button.setAttribute("aria-expanded", String(open));
  };

  button.addEventListener("click", () => set(button.getAttribute("aria-expanded") !== "true"));
  bar.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
      set(false);
      button.focus();
    }
  });
  bar.addEventListener("menu:close", () => set(false));
}

export {};
