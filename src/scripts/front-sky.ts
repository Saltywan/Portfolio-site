// The Front's sky follows Bangkok time: colours, sun, moon, stars and meteor nights
// come from src/lib/sky.ts. The build baked in a midday sky; this moves it to now
// and keeps it current while the page is open.
// Served as /sky-init.js (src/pages/[name]-init.js.ts) and loaded in <head>, so the real
// sky is set while the page is still being read and the midday one never shows.
import { skyAt, skyCssVars, skyGradient, type MeteorConfig } from "../lib/sky";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function readMeteorConfig(box: HTMLElement): MeteorConfig {
  try {
    return JSON.parse(box.dataset["meteor"] ?? "") as MeteorConfig;
  } catch {
    return { mode: "off" }; // Bad settings: no meteors.
  }
}

/** Moves the sky to the current time. False while the page hasn't reached all of it yet. */
function apply(): boolean {
  const box = document.querySelector<HTMLElement>("[data-sky]");
  if (!box) return false;
  const state = skyAt(new Date(), { reducedMotion: reduced.matches, meteor: readMeteorConfig(box) });
  for (const [name, value] of Object.entries(skyCssVars(state))) box.style.setProperty(name, value);
  box.style.background = skyGradient(state);
  const sun = box.querySelector<HTMLElement>("[data-sun]");
  const moon = box.querySelector<HTMLElement>("[data-moon]");
  const meteor = box.querySelector<HTMLElement>(".meteor");
  if (sun) sun.hidden = !state.sun.visible;
  if (moon) moon.hidden = !state.moon.visible;
  if (meteor) meteor.hidden = !state.meteor.active;
  return Boolean(sun && moon && meteor);
}

// Runs before the browser draws whatever was just added to the page.
const observer = new MutationObserver(() => {
  if (apply()) observer.disconnect();
});
if (!apply()) observer.observe(document.documentElement, { childList: true, subtree: true });

window.setInterval(apply, 60_000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") apply();
});
