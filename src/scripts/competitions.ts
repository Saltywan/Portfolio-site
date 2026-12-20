// Competitions on the Front: sort by featured or date, scroll the photo fan on narrow
// screens, light up a photo and its row together on hover or focus, and dock a strip of
// small photos at the top once the fan has scrolled away.
const section = document.querySelector<HTMLElement>("[data-competitions]");

if (section) {
  const fan = section.querySelector<HTMLElement>("[data-cfan]");
  const list = section.querySelector<HTMLElement>("[data-clist]");
  const mini = section.querySelector<HTMLElement>("[data-cmini]");
  const TILT = ["-6deg", "3deg", "-2deg", "5deg", "-4deg", "2deg"];
  const DY = ["6px", "0px", "10px", "2px", "8px", "0px"];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const previous = section.querySelector<HTMLButtonElement>('[data-cscroll="-1"]');
  const next = section.querySelector<HTMLButtonElement>('[data-cscroll="1"]');
  function updateArrows(): void {
    if (!fan || !previous || !next) return;
    const limit = fan.scrollWidth - fan.clientWidth;
    const prevDisabled = fan.scrollLeft <= 1;
    const nextDisabled = fan.scrollLeft >= limit - 1;
    if (document.activeElement === previous && prevDisabled && !nextDisabled) {
      next.focus({ preventScroll: true });
    } else if (document.activeElement === next && nextDisabled && !prevDisabled) {
      previous.focus({ preventScroll: true });
    }
    previous.disabled = prevDisabled;
    next.disabled = nextDisabled;
    fan.toggleAttribute("data-end", nextDisabled);
    if (previous.parentElement) previous.parentElement.hidden = limit <= 1;
  }
  fan?.addEventListener("scroll", updateArrows, { passive: true });
  window.addEventListener("resize", updateArrows);
  updateArrows();

  const order = (container: HTMLElement | null, by: "featured" | "date"): void => {
    if (!container) return;
    const items = [...container.children].filter((el): el is HTMLElement => el instanceof HTMLElement);
    items.sort((a, b) =>
      by === "date"
        ? (b.dataset["date"] ?? "").localeCompare(a.dataset["date"] ?? "")
        : Number(a.dataset["featured"]) - Number(b.dataset["featured"]) ||
          (b.dataset["date"] ?? "").localeCompare(a.dataset["date"] ?? ""),
    );
    items.forEach((item, i) => {
      if (item.classList.contains("fp")) item.style.setProperty("--dy", DY[i % DY.length] ?? "0px");
      if (item.classList.contains("fp") || item.classList.contains("mp")) {
        item.style.setProperty("--r", TILT[i % TILT.length] ?? "0deg");
      }
      container.append(item);
    });
  };

  for (const button of section.querySelectorAll<HTMLButtonElement>("[data-csort]")) {
    button.addEventListener("click", () => {
      const by = button.dataset["csort"] === "date" ? "date" : "featured";
      for (const other of section.querySelectorAll("[data-csort]")) {
        other.setAttribute("aria-pressed", String(other === button));
      }
      order(fan, by);
      order(mini, by);
      order(list, by);
      // Replace any in-flight arrow scroll, including its remaining momentum.
      fan?.scrollTo({ left: 0, behavior: reduced.matches ? "instant" : "smooth" });
      updateArrows();
    });
  }

  for (const button of section.querySelectorAll<HTMLButtonElement>("[data-cscroll]")) {
    button.addEventListener("click", () => {
      if (!fan) return;
      const direction = Number(button.dataset["cscroll"]);
      fan.scrollBy({
        left: direction * fan.clientWidth * 0.8,
        behavior: reduced.matches ? "auto" : "smooth",
      });
    });
  }

  // Docked while the fan is above the screen and the list is still on it (Front board).
  let queued = false;
  const dock = (): void => {
    queued = false;
    if (!fan) return;
    const docked = fan.getBoundingClientRect().bottom < 40 && section.getBoundingClientRect().bottom > 160;
    section.toggleAttribute("data-docked", docked);
  };
  const queueDock = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(dock);
  };
  window.addEventListener("scroll", queueDock, { passive: true });
  window.addEventListener("resize", queueDock);
  dock();

  const light = (key: string | null): void => {
    for (const el of section.querySelectorAll<HTMLElement>("[data-k]")) {
      el.toggleAttribute("data-on", key !== null && el.dataset["k"] === key);
    }
  };
  for (const el of section.querySelectorAll<HTMLElement>("[data-k]")) {
    el.addEventListener("pointerenter", () => light(el.dataset["k"] ?? null));
    el.addEventListener("pointerleave", () => light(null));
    el.addEventListener("focus", () => light(el.dataset["k"] ?? null));
    el.addEventListener("blur", () => light(null));
  }
}

export {};
