// Page scripts own filtering. This disclosure handles selection feedback and keyboard navigation.
export function tagPicker() {
  const root = document.querySelector<HTMLElement>("[data-picker]");
  const toggle = root?.querySelector<HTMLButtonElement>("[data-filters-toggle]");
  const panel = root?.querySelector<HTMLElement>("#tl-tags");
  const label = root?.querySelector("[data-picker-label]");
  const clear = document.querySelector<HTMLButtonElement>("[data-picker-clear]");
  const total = document.querySelector("[data-result-total]");
  if (!root || !toggle || !panel || !label || !clear || !total) throw new Error("Incomplete tag picker");
  const placeholder = label.textContent;
  const results = document.querySelectorAll<HTMLElement>("[data-filter-results]");
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const projects = !!root.closest("[data-project-filters]");
  const options = [...panel.querySelectorAll<HTMLButtonElement>("[data-option]")];

  function close(restore = false): void {
    if (!panel || !toggle) return;
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    if (restore) toggle.focus({ preventScroll: true });
  }

  const open = (): void => {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    const rect = toggle.getBoundingClientRect();
    const below = innerHeight - rect.bottom;
    const above = rect.top;
    const up = below < panel.scrollHeight + 24 && above > below;
    panel.toggleAttribute("data-above", up);
    panel.style.maxHeight = `${Math.max(100, Math.min(456, (up ? above : below) - 20))}px`;
    const selected = options.find((b) => !b.hidden && b.getAttribute("aria-pressed") === "true");
    (selected ?? options.find((b) => !b.hidden))?.focus({ preventScroll: true });
    if (selected) panel.scrollTop = selected.offsetTop - (panel.clientHeight - selected.offsetHeight) / 2;
    else panel.scrollTop = 0;
  };
  toggle.addEventListener("click", () => (panel.hidden ? open() : close()));
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      close(true);
      return;
    }
    const visible = options.filter((b) => !b.hidden);
    const index = visible.findIndex((b) => b === document.activeElement);
    if (!visible.length) return;
    const to: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: visible.length - 1,
    };
    const next = to[event.key];
    if (next === undefined || (panel.hidden && !event.key.startsWith("Arrow"))) return;
    event.preventDefault();
    if (panel.hidden) return open();
    visible[(next + visible.length) % visible.length]?.focus();
  });
  panel.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-option]")) close(true);
  });
  const dismiss = (event: Event): void => {
    if (!panel.hidden && event.target instanceof Node && !root.contains(event.target)) close();
  };
  document.addEventListener("focusin", dismiss);
  document.addEventListener("click", dismiss);
  clear.addEventListener("click", () => close(true));
  return {
    focus: () => toggle.focus(),
    update(tag: string | null, groups: readonly (readonly string[])[], shown: number, reset = tag !== null) {
      label.textContent = tag ?? placeholder;
      toggle.toggleAttribute("data-active", !!tag);
      clear.hidden = !reset;
      // Leave the first paint alone. Fade in the new results without moving the controls.
      if (total.textContent && motion.matches) {
        for (const list of results) {
          if (!list.hidden) list.animate({ opacity: [0.62, 1] }, { duration: 165, easing: "ease-out" });
        }
      }
      const noun = projects ? (shown === 1 ? "project" : "projects") : shown === 1 ? "entry" : "entries";
      total.textContent = `${shown} ${noun}`;
      for (const option of options) {
        const value = option.dataset["option"] ?? "";
        const n = groups.filter((tags) => tags.includes(value)).length;
        option.hidden = n === 0 && value !== tag;
        option.setAttribute("aria-pressed", String(tag === value));
        const number = option.querySelector("[data-option-count]");
        if (number) number.textContent = String(n);
      }
    },
  };
}
