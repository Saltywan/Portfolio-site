// Storm or sunny clouds in the sky bands, from the local weather calendar
// (src/lib/weather.ts). The settings come from site.yaml through <body data-weather>.
// Rechecked every few minutes so a long-open tab follows the afternoon storm window and midnight.

import { DEFAULT_WEATHER_CONFIG, validateWeatherConfig, weatherAt, type WeatherConfig } from "../lib/weather";

function readConfig(): WeatherConfig {
  try {
    const config = JSON.parse(document.body.dataset["weather"] ?? "") as WeatherConfig;
    validateWeatherConfig(config);
    return config;
  } catch {
    return DEFAULT_WEATHER_CONFIG;
  }
}

const config = readConfig();
const root = document.documentElement;

function apply(): void {
  root.classList.toggle("wx-storm", weatherAt(new Date(), config).sky === "storm");
}

apply();
window.setInterval(apply, 5 * 60 * 1000);
