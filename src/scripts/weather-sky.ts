// Storm or sunny clouds in the sky bands, from the local weather calendar
// (src/lib/weather.ts). The settings come from site.yaml through <html data-weather>.
// Served as /weather-init.js (src/pages/[name]-init.js.ts) and loaded in <head>, so a storm
// day never starts with sunny clouds.
// Rechecked every few minutes so a long-open tab follows the afternoon storm window and midnight.

import { DEFAULT_WEATHER_CONFIG, validateWeatherConfig, weatherAt, type WeatherConfig } from "../lib/weather";

const root = document.documentElement;

function readConfig(): WeatherConfig {
  try {
    const config = JSON.parse(root.dataset["weather"] ?? "") as WeatherConfig;
    validateWeatherConfig(config);
    return config;
  } catch {
    return DEFAULT_WEATHER_CONFIG;
  }
}

const config = readConfig();

function apply(): void {
  root.classList.toggle("wx-storm", weatherAt(new Date(), config).sky === "storm");
}

apply();
window.setInterval(apply, 5 * 60 * 1000);
