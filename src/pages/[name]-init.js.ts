// /weather-init.js (every page) and /sky-init.js (the Front): files from src/scripts as plain
// scripts for <head>. Astro's own bundles are modules, which run after the first paint.
import type { APIRoute, GetStaticPaths } from "astro";

const SCRIPTS: Record<string, string> = {
  sky: "src/scripts/front-sky.ts",
  weather: "src/scripts/weather-sky.ts",
};

export const getStaticPaths = (() =>
  Object.keys(SCRIPTS).map((name) => ({ params: { name } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const file = SCRIPTS[params["name"] ?? ""];
  if (!file) throw new Error(`No head script called ${params["name"]}`);
  const built = await Bun.build({ entrypoints: [file], target: "browser", format: "iife", minify: true });
  const script = await built.outputs[0]?.text();
  if (!script) throw new Error(`${file} did not bundle`);
  return new Response(script, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
};
