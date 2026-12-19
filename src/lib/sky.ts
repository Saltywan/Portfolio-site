/**
 * Front hero sky state for Bangkok time (UTC+7).
 *
 * Pure, deterministic TypeScript with zero DOM or Astro imports. Time is always
 * injected as an explicit `Date` instant so build-time SSR, browser updates and
 * unit tests share one exact source of truth.
 *
 * This file is the single permitted code exception for raw hex colour stops
 * (see AGENTS.md and docs/CODING.md).
 */

export type HexColor = `#${string}`;
export type TextTone = "light" | "dark";
export type SkyPhase = "night" | "dawn" | "day" | "sunset" | "dusk";
export type MeteorScheduleMode = "off" | "always" | "showers" | "seeded";

export interface SkyStops {
  readonly sky2: HexColor;
  readonly sky: HexColor;
  readonly far: HexColor;
  readonly mid: HexColor;
  readonly near: HexColor;
  readonly fore: HexColor;
}

export interface SkyTokens {
  readonly text: HexColor;
  readonly muted: HexColor;
  readonly accent: HexColor;
  readonly print: HexColor;
  readonly rule: HexColor;
  readonly tile: HexColor;
  readonly cloud: HexColor;
}

export interface CelestialBody {
  /** Horizontal position as percentage across the sky band (6..94). */
  readonly x: number;
  /** Vertical position as percentage from the top of the sky band (8 zenith..54 horizon). */
  readonly y: number;
  /** Progress along the visible arc in [0, 1]. */
  readonly progress: number;
  /** Sine elevation sin(pi * progress) in [0, 1]. */
  readonly elevation: number;
  /** Whether this body is above the horizon at the given instant. */
  readonly visible: boolean;
}

export interface MeteorShowerWindow {
  readonly name: string;
  readonly month: number;
  readonly startDay: number;
  readonly endDay: number;
}

export interface MeteorConfig {
  /** Schedule strategy. Defaults to "seeded". */
  readonly mode?: MeteorScheduleMode;
  /** Seed string used by "seeded" mode. Defaults to "saltywan-meteors". */
  readonly seed?: string;
  /** Scheduled meteor nights per month in "seeded" mode. Defaults to 4. */
  readonly nightsPerMonth?: number;
  /** Minimum star opacity (0..1) required for meteors to be active. Defaults to 0.6. */
  readonly minStars?: number;
  /** Explicit per-night overrides keyed by Bangkok night date ("YYYY-MM-DD"). */
  readonly overrides?: Readonly<Record<string, boolean>>;
}

export interface MeteorState {
  /** True when tonight is scheduled as a meteor night (ignoring stars and reduced motion). */
  readonly scheduledTonight: boolean;
  /** True when meteors may actually animate right now. */
  readonly active: boolean;
  /** Bangkok night identifier ("YYYY-MM-DD" of the evening the night began). */
  readonly nightKey: string;
  /** Active shower name in "showers" mode, or null. */
  readonly showerName: string | null;
  /** Deterministic cadence in seconds between subtle meteors, or null when inactive. */
  readonly intervalSeconds: number | null;
}

export interface SkyOptions {
  /** When true (prefers-reduced-motion: reduce), suppresses meteors. */
  readonly reducedMotion?: boolean;
  /** Meteor schedule configuration (typically sourced from site.yaml). */
  readonly meteor?: MeteorConfig;
}

export interface BangkokTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  /** Fractional Bangkok hour in [0, 24). */
  readonly hour: number;
  /** Bangkok calendar date as "YYYY-MM-DD". */
  readonly dateKey: string;
  /** Formatted 24-hour clock as "HH:MM". */
  readonly clock: string;
}

export interface SkyState {
  readonly hour: number;
  readonly clock: string;
  readonly bangkokDate: string;
  readonly stops: SkyStops;
  /** Blended sky colour directly behind hero text: mix(stops.sky2, stops.sky, 0.7). */
  readonly background: HexColor;
  /** Photo tint interpolated from PHOTO_TINT_STOPS (--ptint). */
  readonly tint: HexColor;
  /** Foreground vegetation band colour: multiply(#22382a, tint) (--fore). */
  readonly foregroundBand: HexColor;
  /** Cloud tint colour: mix(tint, #ffffff, 0.5 * (1 - stars)) (--ctint). */
  readonly cloudTint: HexColor;
  /** Horizon glow colour interpolated from HORIZON_STOPS (--hz). */
  readonly horizon: HexColor;
  /** Chosen text polarity ("light" or "dark") for maximum contrast against background. */
  readonly text: TextTone;
  /** Contrast-checked foreground and surface tokens for the Front sky band. */
  readonly tokens: SkyTokens;
  /** Star layer opacity in [0, 1]. */
  readonly stars: number;
  /** Daylight factor in [0, 1] (--day). */
  readonly daylight: number;
  readonly sun: CelestialBody;
  readonly moon: CelestialBody;
  readonly phaseLabel: SkyPhase;
  readonly meteor: MeteorState;
}

// ---------------------------------------------------------------------------
// Data tables (Alpha Front board stops + Bangkok astronomical schedule)
// ---------------------------------------------------------------------------

interface KeyStop<T> {
  readonly hour: number;
  readonly value: T;
}

type KeyTable<T> = readonly [KeyStop<T>, KeyStop<T>, ...KeyStop<T>[]];

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const HALF_DAY_MS = 12 * 60 * 60 * 1000;

const SUN_RISE_HOUR = 6.2;
const SUN_SET_HOUR = 18.8;
const DAY_SPAN_HOURS = SUN_SET_HOUR - SUN_RISE_HOUR; // 12.6
const NIGHT_SPAN_HOURS = 24 - DAY_SPAN_HOURS; // 11.4

const FOREGROUND_BASE_COLOR: HexColor = "#22382a";
const LIGHT_POLE: HexColor = "#ffffff";
const DARK_POLE: HexColor = "#000000";
export const MIN_TEXT_CONTRAST = 4.5;

/** Deterministic midday Bangkok instant for Astro static build first frame. */
export const DEFAULT_STATIC_INSTANT = new Date("2026-06-15T12:00:00+07:00");

const NIGHT_STOPS: SkyStops = {
  sky2: "#0b1530",
  sky: "#16264a",
  far: "#1e3254",
  mid: "#172843",
  near: "#111f35",
  fore: "#0a1522",
};

const DAY_HILLS = {
  far: "#a9d0e6",
  mid: "#77aecd",
  near: "#3c7394",
  fore: "#17394d",
} as const satisfies Omit<SkyStops, "sky2" | "sky">;

/**
 * Sky and hill colour stops by Bangkok hour (shifted so 00:00..04:59 maps to 24..29).
 * Matches the Alpha Front board `KEYS` table.
 */
export const SKY_STOPS: KeyTable<SkyStops> = [
  { hour: 5, value: NIGHT_STOPS },
  {
    hour: 6.3,
    value: {
      sky2: "#cbd8ec",
      sky: "#f8d3b8",
      far: "#b3b4cc",
      mid: "#8390b0",
      near: "#4e6286",
      fore: "#22344f",
    },
  },
  { hour: 8, value: { sky2: "#a9d6f0", sky: "#dceff8", ...DAY_HILLS } },
  { hour: 16, value: { sky2: "#8ec6e8", sky: "#cfe8f5", ...DAY_HILLS } },
  {
    hour: 18,
    value: {
      sky2: "#edbda6",
      sky: "#f6a77e",
      far: "#b59aae",
      mid: "#86779a",
      near: "#4f5681",
      fore: "#1f2d49",
    },
  },
  {
    hour: 19.2,
    value: {
      sky2: "#2a2f5e",
      sky: "#6a4e7e",
      far: "#3e4670",
      mid: "#2c3a5c",
      near: "#1c2b46",
      fore: "#0f1b2e",
    },
  },
  { hour: 20.5, value: NIGHT_STOPS },
  { hour: 29, value: NIGHT_STOPS },
];

/** Photo tint stops (`PT` in the Alpha Front board). */
export const PHOTO_TINT_STOPS: KeyTable<HexColor> = [
  { hour: 5, value: "#222c4c" },
  { hour: 6.3, value: "#e8c4b8" },
  { hour: 8, value: "#ffffff" },
  { hour: 16, value: "#ffffff" },
  { hour: 18, value: "#f6b890" },
  { hour: 19.2, value: "#5c5078" },
  { hour: 20.5, value: "#222c4c" },
  { hour: 29, value: "#222c4c" },
];

/**
 * Horizon glow stops (`HZ` in the Alpha Front board).
 * The 05:00 night stop is unified to #1a2a52 (matching 20:30..04:59) so there is
 * no 24-step colour jump across the 04:59 -> 05:00 wrap boundary.
 */
export const HORIZON_STOPS: KeyTable<HexColor> = [
  { hour: 5, value: "#1a2a52" },
  { hour: 6.3, value: "#ffd2a8" },
  { hour: 8, value: "#eaf5fb" },
  { hour: 16, value: "#e6f3fb" },
  { hour: 18, value: "#ffb27a" },
  { hour: 19.2, value: "#b8688a" },
  { hour: 20.5, value: "#1a2a52" },
  { hour: 29, value: "#1a2a52" },
];

const LIGHT_TEXT_TOKENS: SkyTokens = {
  text: "#eef3f7",
  muted: "#b9c8d3",
  accent: "#8ccbee",
  print: "#2a3d4e",
  rule: "#3a4e5e",
  tile: "#24384a",
  cloud: "#3a4a68",
};

const DARK_TEXT_TOKENS: SkyTokens = {
  text: "#13262f",
  muted: "#3f5462",
  accent: "#1f6c9c",
  print: "#ffffff",
  rule: "#d3e2eb",
  tile: "#e4f0f7",
  cloud: "#ffffff",
};

/** Major annual meteor-shower peak nights visible from Bangkok (~13.75°N). */
export const METEOR_SHOWERS: readonly MeteorShowerWindow[] = [
  { name: "Quadrantids", month: 1, startDay: 3, endDay: 4 },
  { name: "Lyrids", month: 4, startDay: 21, endDay: 23 },
  { name: "Eta Aquariids", month: 5, startDay: 5, endDay: 7 },
  { name: "Southern Delta Aquariids", month: 7, startDay: 29, endDay: 31 },
  { name: "Perseids", month: 8, startDay: 11, endDay: 14 },
  { name: "Orionids", month: 10, startDay: 20, endDay: 22 },
  { name: "Leonids", month: 11, startDay: 16, endDay: 18 },
  { name: "Geminids", month: 12, startDay: 13, endDay: 15 },
  { name: "Ursids", month: 12, startDay: 21, endDay: 23 },
];

export const DEFAULT_METEOR_CONFIG = {
  mode: "seeded",
  seed: "saltywan-meteors",
  nightsPerMonth: 4,
  minStars: 0.6,
} as const satisfies Required<Omit<MeteorConfig, "overrides">>;

// ---------------------------------------------------------------------------
// Pure colour maths
// ---------------------------------------------------------------------------

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function toHexByte(channel: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(channel)));
  return clamped.toString(16).padStart(2, "0");
}

function rgbToHex(r: number, g: number, b: number): HexColor {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function parseHex(hex: string): readonly [number, number, number] {
  if (!HEX_PATTERN.test(hex)) {
    throw new RangeError(`Expected 6-digit hex colour (#rrggbb), received "${hex}"`);
  }
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function mixHex(a: HexColor, b: HexColor, fraction: number): HexColor {
  const f = clamp01(fraction);
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return rgbToHex(ar + (br - ar) * f, ag + (bg - ag) * f, ab + (bb - ab) * f);
}

export function multiplyHex(a: HexColor, b: HexColor): HexColor {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return rgbToHex((ar * br) / 255, (ag * bg) / 255, (ab * bb) / 255);
}

function linearizeChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: HexColor): number {
  const [r, g, b] = parseHex(hex);
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

export function contrastRatio(a: HexColor, b: HexColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns `foreground` unchanged when it already meets `minRatio` against
 * `background`. Otherwise blends minimally toward `pole` (#ffffff or #000000)
 * until the contrast ratio meets `minRatio`.
 */
export function ensureContrast(
  foreground: HexColor,
  background: HexColor,
  pole: HexColor,
  minRatio = MIN_TEXT_CONTRAST,
): HexColor {
  const normalized = rgbToHex(...parseHex(foreground));
  if (contrastRatio(normalized, background) >= minRatio) {
    return normalized;
  }

  let lo = 0;
  let hi = 1;
  let best = rgbToHex(...parseHex(pole));
  for (let step = 0; step < 16; step++) {
    const mid = (lo + hi) / 2;
    const candidate = mixHex(normalized, pole, mid);
    if (contrastRatio(candidate, background) >= minRatio) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Explicit UTC+7 Bangkok time helpers
// ---------------------------------------------------------------------------

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function assertValidInstant(instant: Date): void {
  if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) {
    throw new RangeError("Expected a valid Date instant");
  }
}

export function bangkokParts(instant: Date): BangkokTimeParts {
  assertValidInstant(instant);
  const shifted = new Date(instant.getTime() + BANGKOK_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const seconds = shifted.getUTCSeconds();
  const hour = hours + minutes / 60 + seconds / 3600;
  return {
    year,
    month,
    day,
    hours,
    minutes,
    seconds,
    hour,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    clock: `${pad2(hours)}:${pad2(minutes)}`,
  };
}

/**
 * Returns the Bangkok date ("YYYY-MM-DD") of the evening when the current night
 * began (noon-to-noon window), so a night does not flip at 00:00 Bangkok time.
 */
export function bangkokNightKey(instant: Date): string {
  assertValidInstant(instant);
  const nightAnchor = new Date(instant.getTime() + BANGKOK_OFFSET_MS - HALF_DAY_MS);
  const year = nightAnchor.getUTCFullYear();
  const month = nightAnchor.getUTCMonth() + 1;
  const day = nightAnchor.getUTCDate();
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// ---------------------------------------------------------------------------
// Interpolation and celestial arcs
// ---------------------------------------------------------------------------

function findSegment<T>(
  table: KeyTable<T>,
  h5: number,
): { readonly from: KeyStop<T>; readonly to: KeyStop<T>; readonly fraction: number } {
  let from = table[0];
  let to = table[1];
  for (let i = 1; i < table.length - 1; i++) {
    const candidateFrom = table[i];
    const candidateTo = table[i + 1];
    if (candidateFrom !== undefined && candidateTo !== undefined && candidateFrom.hour <= h5) {
      from = candidateFrom;
      to = candidateTo;
    } else {
      break;
    }
  }
  const span = to.hour - from.hour;
  const fraction = span === 0 ? 0 : clamp01((h5 - from.hour) / span);
  return { from, to, fraction };
}

function interpolateStops(h5: number): SkyStops {
  const { from, to, fraction } = findSegment(SKY_STOPS, h5);
  return {
    sky2: mixHex(from.value.sky2, to.value.sky2, fraction),
    sky: mixHex(from.value.sky, to.value.sky, fraction),
    far: mixHex(from.value.far, to.value.far, fraction),
    mid: mixHex(from.value.mid, to.value.mid, fraction),
    near: mixHex(from.value.near, to.value.near, fraction),
    fore: mixHex(from.value.fore, to.value.fore, fraction),
  };
}

function interpolateHex(table: KeyTable<HexColor>, h5: number): HexColor {
  const { from, to, fraction } = findSegment(table, h5);
  return mixHex(from.value, to.value, fraction);
}

function buildArcBody(rawProgress: number, visible: boolean): CelestialBody {
  const progress = clamp01(rawProgress);
  const elevation = Math.sin(Math.PI * progress);
  return {
    x: 6 + 88 * progress,
    y: 54 - 46 * elevation,
    progress,
    elevation,
    visible,
  };
}

function derivePhase(hour: number): SkyPhase {
  if (hour < 5 || hour >= 20.5) return "night";
  if (hour < 8) return "dawn";
  if (hour < 16) return "day";
  if (hour < SUN_SET_HOUR) return "sunset";
  return "dusk";
}

// ---------------------------------------------------------------------------
// Deterministic meteor-night schedule
// ---------------------------------------------------------------------------

const NIGHT_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseNightKey(nightKey: string): {
  readonly year: number;
  readonly month: number;
  readonly day: number;
} {
  const match = NIGHT_KEY_PATTERN.exec(nightKey);
  if (!match || match[1] === undefined || match[2] === undefined || match[3] === undefined) {
    throw new RangeError(`Expected Bangkok night key YYYY-MM-DD, received "${nightKey}"`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12) {
    throw new RangeError(`Invalid month in night key "${nightKey}"`);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new RangeError(`Invalid day in night key "${nightKey}"`);
  }
  return { year, month, day };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks `nightsPerMonth` distinct day numbers for a given month using a
 * deterministic Fisher-Yates shuffle seeded on `seed + ":YYYY-MM"`.
 */
export function seededMeteorDaysForMonth(
  year: number,
  month: number,
  seed: string = DEFAULT_METEOR_CONFIG.seed,
  nightsPerMonth: number = DEFAULT_METEOR_CONFIG.nightsPerMonth,
): ReadonlySet<number> {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Month must be an integer 1..12, received ${month}`);
  }
  if (!Number.isInteger(nightsPerMonth) || nightsPerMonth < 0) {
    throw new RangeError(`nightsPerMonth must be a non-negative integer, received ${nightsPerMonth}`);
  }
  const totalDays = daysInMonth(year, month);
  const count = Math.min(nightsPerMonth, totalDays);
  if (count === 0) return new Set<number>();

  const days: number[] = [];
  for (let d = 1; d <= totalDays; d++) {
    days.push(d);
  }

  const rng = createPrng(hashSeed(`${seed}:${year}-${pad2(month)}`));
  for (let i = days.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const current = days[i];
    const target = days[j];
    if (current !== undefined && target !== undefined) {
      days[i] = target;
      days[j] = current;
    }
  }

  return new Set<number>(days.slice(0, count));
}

function findShowerName(month: number, day: number): string | null {
  for (const shower of METEOR_SHOWERS) {
    if (shower.month === month && day >= shower.startDay && day <= shower.endDay) {
      return shower.name;
    }
  }
  return null;
}

export function evaluateMeteorNight(
  nightKey: string,
  config?: MeteorConfig,
): { readonly scheduled: boolean; readonly showerName: string | null } {
  const { year, month, day } = parseNightKey(nightKey);
  const override = config?.overrides?.[nightKey];
  if (override !== undefined) {
    return {
      scheduled: override,
      showerName: override ? findShowerName(month, day) : null,
    };
  }

  const mode = config?.mode ?? DEFAULT_METEOR_CONFIG.mode;
  switch (mode) {
    case "off":
      return { scheduled: false, showerName: null };
    case "always":
      return { scheduled: true, showerName: null };
    case "showers": {
      const showerName = findShowerName(month, day);
      return { scheduled: showerName !== null, showerName };
    }
    case "seeded": {
      const seed = config?.seed ?? DEFAULT_METEOR_CONFIG.seed;
      const nightsPerMonth = config?.nightsPerMonth ?? DEFAULT_METEOR_CONFIG.nightsPerMonth;
      const picked = seededMeteorDaysForMonth(year, month, seed, nightsPerMonth);
      return { scheduled: picked.has(day), showerName: null };
    }
  }
}

function buildMeteorState(
  instant: Date,
  stars: number,
  reducedMotion: boolean,
  config?: MeteorConfig,
): MeteorState {
  const nightKey = bangkokNightKey(instant);
  const minStars = config?.minStars ?? DEFAULT_METEOR_CONFIG.minStars;
  if (!Number.isFinite(minStars) || minStars < 0 || minStars > 1) {
    throw new RangeError(`minStars must be a finite number in [0, 1], received ${minStars}`);
  }
  const { scheduled, showerName } = evaluateMeteorNight(nightKey, config);
  const active = scheduled && !reducedMotion && stars >= minStars;

  let intervalSeconds: number | null = null;
  if (active) {
    const rng = createPrng(hashSeed(`${nightKey}:meteor-cadence`));
    intervalSeconds = 20 + Math.floor(rng() * 16); // 20..35s
  }

  return {
    scheduledTonight: scheduled,
    active,
    nightKey,
    showerName,
    intervalSeconds,
  };
}

// ---------------------------------------------------------------------------
// Main public API
// ---------------------------------------------------------------------------

export function skyAt(instant: Date, opts?: SkyOptions): SkyState {
  const time = bangkokParts(instant);
  const h5 = time.hour < 5 ? time.hour + 24 : time.hour;

  const stops = interpolateStops(h5);
  const tint = interpolateHex(PHOTO_TINT_STOPS, h5);
  const horizon = interpolateHex(HORIZON_STOPS, h5);
  const background = mixHex(stops.sky2, stops.sky, 0.7);
  const stars = clamp01((0.1 - relativeLuminance(stops.sky2)) / 0.08);
  const daylight = clamp01(Math.min((h5 - 6.3) / 1.7, (18 - h5) / 2));
  const foregroundBand = multiplyHex(FOREGROUND_BASE_COLOR, tint);
  const cloudTint = mixHex(tint, LIGHT_POLE, 0.5 * (1 - stars));

  const isLightText =
    contrastRatio(LIGHT_POLE, background) >= contrastRatio(DARK_POLE, background);
  const text: TextTone = isLightText ? "light" : "dark";
  const pole = isLightText ? LIGHT_POLE : DARK_POLE;
  const baseTokens = isLightText ? LIGHT_TEXT_TOKENS : DARK_TEXT_TOKENS;

  const tokens: SkyTokens = {
    ...baseTokens,
    text: ensureContrast(baseTokens.text, background, pole, MIN_TEXT_CONTRAST),
    muted: ensureContrast(baseTokens.muted, background, pole, MIN_TEXT_CONTRAST),
    accent: ensureContrast(baseTokens.accent, background, pole, MIN_TEXT_CONTRAST),
  };

  const isSunVisible = time.hour >= SUN_RISE_HOUR && time.hour < SUN_SET_HOUR;
  const sunProgress = (time.hour - SUN_RISE_HOUR) / DAY_SPAN_HOURS;
  const sun = buildArcBody(sunProgress, isSunVisible);

  const isMoonVisible = !isSunVisible;
  const moonHour = time.hour < SUN_RISE_HOUR ? time.hour + 24 : time.hour;
  const moonProgress = (moonHour - SUN_SET_HOUR) / NIGHT_SPAN_HOURS;
  const moon = buildArcBody(moonProgress, isMoonVisible);

  const reducedMotion = opts?.reducedMotion ?? false;
  const meteor = buildMeteorState(instant, stars, reducedMotion, opts?.meteor);

  return {
    hour: time.hour,
    clock: time.clock,
    bangkokDate: time.dateKey,
    stops,
    background,
    tint,
    foregroundBand,
    cloudTint,
    horizon,
    text,
    tokens,
    stars,
    daylight,
    sun,
    moon,
    phaseLabel: derivePhase(time.hour),
    meteor,
  };
}

/** Formats the CSS background gradient for the Front sky band. */
export function skyGradient(state: SkyState): string {
  return `linear-gradient(to bottom, ${state.stops.sky2} 0%, ${state.stops.sky} 55%)`;
}

/**
 * Converts a computed `SkyState` into the CSS custom properties consumed by
 * the Front hero sky band (used at Astro build time and in `src/scripts/sky.ts`).
 */
export function skyCssVars(state: SkyState): Readonly<Record<string, string>> {
  return {
    "--sky": state.stops.sky,
    "--s1": state.stops.sky,
    "--s2": state.stops.sky2,
    "--far": state.stops.far,
    "--mid": state.stops.mid,
    "--near": state.stops.near,
    "--fore": state.foregroundBand,
    "--fore-stop": state.stops.fore,
    "--ptint": state.tint,
    "--ctint": state.cloudTint,
    "--hz": state.horizon,
    "--text": state.tokens.text,
    "--muted": state.tokens.muted,
    "--accent": state.tokens.accent,
    "--print": state.tokens.print,
    "--rule": state.tokens.rule,
    "--tile": state.tokens.tile,
    "--cloud": state.tokens.cloud,
    "--stars": state.stars.toFixed(2),
    "--day": state.daylight.toFixed(2),
    "--sun-x": `${state.sun.x.toFixed(1)}%`,
    "--sun-y": `${state.sun.y.toFixed(1)}%`,
    "--moon-x": `${state.moon.x.toFixed(1)}%`,
    "--moon-y": `${state.moon.y.toFixed(1)}%`,
    "--moon-f": state.moon.progress.toFixed(3),
    "--moon-s": state.moon.elevation.toFixed(3),
  };
}
