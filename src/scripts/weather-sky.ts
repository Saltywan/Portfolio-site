// Storm or sunny clouds in the sky bands, from the local weather calendar
// (src/lib/weather.ts). Rechecked every few minutes so a long-open tab follows
// the afternoon storm window and midnight.

import { DEFAULT_WEATHER_CONFIG, weatherAt } from "../lib/weather";

const root = document.documentElement;

function apply(): void {
  const { sky } = weatherAt(new Date(), DEFAULT_WEATHER_CONFIG);
  root.classList.toggle("wx-storm", sky === "storm");
}

apply();
window.setInterval(apply, 5 * 60 * 1000);
