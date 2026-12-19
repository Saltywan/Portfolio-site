// Competitions on the Front: sort by featured or date, scroll the photo fan on narrow
// screens, and light up a photo and its row together on hover or focus.
const section = document.querySelector<HTMLElement>("[data-competitions]");

if (section) {
  const fan = section.querySelector<HTMLElement>("[data-cfan]");
  const list = section.querySelector<HTMLElement>("[data-clist]");
  const TILT = ["-6deg", "3deg", "-2deg", "5deg", "-4deg", "2deg"];
  const DY = ["6px", "0px", "10px", "2px", "8px", "0px"];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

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
      if (item.classList.contains("fp")) {
        item.style.setProperty("--r", TILT[i % TILT.length] ?? "0deg");
        item.style.setProperty("--dy", DY[i % DY.length] ?? "0px");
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
      order(list, by);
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
