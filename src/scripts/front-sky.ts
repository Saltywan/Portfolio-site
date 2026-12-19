// The Front's sky follows Bangkok time: colours, sun, moon, stars and meteor nights
// come from src/lib/sky.ts. The build baked in a midday sky; this moves it to now
// and keeps it current while the page is open.
import { skyAt, skyCssVars, skyGradient, type MeteorConfig } from "../lib/sky";

const box = document.querySelector<HTMLElement>("[data-sky]");

if (box) {
  const sun = box.querySelector<HTMLElement>("[data-sun]");
  const moon = box.querySelector<HTMLElement>("[data-moon]");
  const meteor = box.querySelector<HTMLElement>("[data-meteor]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let config: MeteorConfig = { mode: "off" };
  try {
    config = JSON.parse(box.dataset["meteor"] ?? "{}") as MeteorConfig;
  } catch {
    // Bad settings: no meteors.
  }

  const apply = (): void => {
    const state = skyAt(new Date(), { reducedMotion: reduced.matches, meteor: config });
    for (const [name, value] of Object.entries(skyCssVars(state))) box.style.setProperty(name, value);
    box.style.background = skyGradient(state);
    if (sun) sun.hidden = !state.sun.visible;
    if (moon) moon.hidden = !state.moon.visible;
    if (meteor) meteor.hidden = !state.meteor.active;
  };

  apply();
  window.setInterval(apply, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") apply();
  });
}
