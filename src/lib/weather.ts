export type SkyCondition = "sunny" | "storm";
export type WeatherMode = "calendar" | "off";

export type WeatherReason =
  | "mode-off"
  | "override"
  | "calendar-sunny"
  | "calendar-storm"
  | "calendar-afternoon-storm"
  | "outside-afternoon-window";

export type MonthlyRainyDays = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface WeatherConfig {
  readonly mode: WeatherMode;
  readonly seed: string;
  readonly afternoonStorms: boolean;
  readonly rainyDays?: readonly number[];
  readonly overrides?: Readonly<Record<string, SkyCondition>>;
}

export interface BangkokDateTime {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly dateKey: string;
  readonly monthKey: string;
}

export interface WeatherResult {
  readonly sky: SkyCondition;
  readonly stormDay: boolean;
  readonly reason: WeatherReason;
  readonly bangkok: BangkokDateTime;
}

export class WeatherConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeatherConfigError";
  }
}

export const BANGKOK_UTC_OFFSET_HOURS = 7;
export const BANGKOK_UTC_OFFSET_MS = BANGKOK_UTC_OFFSET_HOURS * 60 * 60 * 1000;

export const MONSOON_MONTH_START = 5;
export const MONSOON_MONTH_END = 10;

export const AFTERNOON_STORM_START_HOUR = 13;
export const AFTERNOON_STORM_END_HOUR = 21;

export const DEFAULT_RAINY_DAYS: MonthlyRainyDays = [
  1, 3, 4, 7, 16, 17, 18, 20, 21, 17, 6, 1,
];

export const DEFAULT_WEATHER_CONFIG: WeatherConfig = {
  mode: "calendar",
  seed: "saltywan",
  afternoonStorms: true,
  rainyDays: DEFAULT_RAINY_DAYS,
};

const NON_LEAP_MONTH_LENGTHS: MonthlyRainyDays = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const UINT32_RANGE = 0x1_0000_0000;
const SFC32_WARMUP_ROUNDS = 15;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad4(value: number): string {
  return String(value).padStart(4, "0");
}

function validateYear(year: number): void {
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new RangeError(
      `Invalid year "${String(year)}": expected an integer between 1 and 9999.`,
    );
  }
}

function validateMonth(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(
      `Invalid month "${String(month)}": expected an integer between 1 and 12.`,
    );
  }
}

/**
 * Returns true if the given Gregorian year is a leap year.
 */
export function isLeapYear(year: number): boolean {
  validateYear(year);
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Returns the number of calendar days in a given Gregorian year and 1-based month.
 */
export function daysInMonth(year: number, month: number): number {
  validateYear(year);
  validateMonth(month);
  if (month === 2 && isLeapYear(year)) {
    return 29;
  }
  const length = NON_LEAP_MONTH_LENGTHS[month - 1];
  if (length === undefined) {
    throw new RangeError(`Invalid month "${String(month)}".`);
  }
  return length;
}

/**
 * Converts a UTC instant to Bangkok local date and time (fixed UTC+7, no DST).
 * Never reads the host machine's local timezone.
 */
export function toBangkokDateTime(instant: Date): BangkokDateTime {
  if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) {
    throw new RangeError("Invalid Date passed to toBangkokDateTime.");
  }

  const shifted = new Date(instant.getTime() + BANGKOK_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  validateYear(year);

  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const monthKey = `${pad4(year)}-${pad2(month)}`;
  const dateKey = `${monthKey}-${pad2(day)}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey,
    monthKey,
  };
}

function parseOverrideDateKey(
  dateKey: string,
): { year: number; month: number; day: number } | null {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) {
    return null;
  }
  const yearStr = match[1];
  const monthStr = match[2];
  const dayStr = match[3];
  if (
    yearStr === undefined ||
    monthStr === undefined ||
    dayStr === undefined
  ) {
    return null;
  }

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (year < 1 || month < 1 || month > 12) {
    return null;
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return null;
  }
  return { year, month, day };
}

/**
 * Validates a weather configuration object and throws WeatherConfigError on bad input.
 */
export function validateWeatherConfig(config: WeatherConfig): void {
  if (typeof config !== "object" || config === null) {
    throw new WeatherConfigError("Weather config must be a non-null object.");
  }

  if (config.mode !== "calendar" && config.mode !== "off") {
    throw new WeatherConfigError(
      `Invalid weather mode "${String(config.mode)}": expected "calendar" or "off".`,
    );
  }

  if (typeof config.seed !== "string" || config.seed.trim().length === 0) {
    throw new WeatherConfigError(
      "Weather seed must be a non-empty string.",
    );
  }

  if (typeof config.afternoonStorms !== "boolean") {
    throw new WeatherConfigError(
      `Invalid afternoonStorms value "${String(config.afternoonStorms)}": expected a boolean.`,
    );
  }

  if (config.rainyDays !== undefined) {
    if (!Array.isArray(config.rainyDays) || config.rainyDays.length !== 12) {
      const actualLength = Array.isArray(config.rainyDays)
        ? String(config.rainyDays.length)
        : typeof config.rainyDays;
      throw new WeatherConfigError(
        `Invalid rainyDays: expected an array of 12 monthly counts, got ${actualLength}.`,
      );
    }

    for (let i = 0; i < 12; i++) {
      const count = config.rainyDays[i];
      const maxDays = NON_LEAP_MONTH_LENGTHS[i];
      const monthName = MONTH_NAMES[i] ?? `month ${String(i + 1)}`;

      if (
        typeof count !== "number" ||
        !Number.isInteger(count) ||
        count < 0
      ) {
        throw new WeatherConfigError(
          `Invalid rainyDays[${String(i)}] (${monthName}): expected a non-negative integer, got ${String(count)}.`,
        );
      }

      if (maxDays !== undefined && count > maxDays) {
        const leapNote = i === 1 ? " in non-leap years" : "";
        throw new WeatherConfigError(
          `Invalid rainyDays[${String(i)}] (${monthName}): ${String(count)} exceeds the ${String(maxDays)} days in ${monthName}${leapNote}.`,
        );
      }
    }
  }

  if (config.overrides !== undefined) {
    if (
      typeof config.overrides !== "object" ||
      config.overrides === null ||
      Array.isArray(config.overrides)
    ) {
      throw new WeatherConfigError(
        "Invalid overrides: expected a record of YYYY-MM-DD dates to \"sunny\" | \"storm\".",
      );
    }

    for (const [dateKey, sky] of Object.entries(config.overrides)) {
      if (parseOverrideDateKey(dateKey) === null) {
        throw new WeatherConfigError(
          `Invalid override date "${dateKey}": expected a real calendar date in YYYY-MM-DD format.`,
        );
      }
      if (sky !== "sunny" && sky !== "storm") {
        throw new WeatherConfigError(
          `Invalid override value "${String(sky)}" for date "${dateKey}": expected "sunny" or "storm".`,
        );
      }
    }
  }
}

/**
 * 128-bit string hash (cyrb128) with strong avalanche so adjacent YYYY-MM keys
 * seed completely independent PRNG streams.
 */
function hashSeed128(input: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;

  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ code, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ code, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ code, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ code, 2716044179);
  }

  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;

  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * Small Fast Counter (sfc32) deterministic 32-bit PRNG returning unsigned uint32 values.
 */
function createSfc32(
  a: number,
  b: number,
  c: number,
  d: number,
): () => number {
  let s0 = a >>> 0;
  let s1 = b >>> 0;
  let s2 = c >>> 0;
  let s3 = d >>> 0;

  const next = (): number => {
    const t = (s0 + s1 + s3) | 0;
    s3 = (s3 + 1) | 0;
    s0 = s1 ^ (s1 >>> 9);
    s1 = (s2 + (s2 << 3)) | 0;
    s2 = (s2 << 21) | (s2 >>> 11);
    s2 = (s2 + t) | 0;
    return t >>> 0;
  };

  for (let i = 0; i < SFC32_WARMUP_ROUNDS; i++) {
    next();
  }
  return next;
}

/**
 * Unbiased integer in [0, bound - 1] via rejection sampling on uint32.
 */
function nextUintBelow(nextUint32: () => number, bound: number): number {
  const limit = UINT32_RANGE - (UINT32_RANGE % bound);
  let value = nextUint32();
  while (value >= limit) {
    value = nextUint32();
  }
  return value % bound;
}

/**
 * Picks exactly `rainyCount` distinct days in `1..totalDays` using a seeded
 * Fisher-Yates shuffle keyed by `seed` + `"YYYY-MM"`.
 */
function pickCalendarStormDays(
  year: number,
  month: number,
  seed: string,
  rainyCount: number,
): number[] {
  const totalDays = daysInMonth(year, month);
  if (rainyCount <= 0) {
    return [];
  }

  const days: number[] = [];
  for (let day = 1; day <= totalDays; day++) {
    days.push(day);
  }
  if (rainyCount >= totalDays) {
    return days;
  }

  const monthKey = `${pad4(year)}-${pad2(month)}`;
  const [s0, s1, s2, s3] = hashSeed128(`${seed}:${monthKey}`);
  const nextUint32 = createSfc32(s0, s1, s2, s3);

  for (let i = days.length - 1; i > 0; i--) {
    const j = nextUintBelow(nextUint32, i + 1);
    const dayI = days[i];
    const dayJ = days[j];
    if (dayI !== undefined && dayJ !== undefined) {
      days[i] = dayJ;
      days[j] = dayI;
    }
  }

  return days.slice(0, rainyCount).sort((a, b) => a - b);
}

function isMonsoonMonth(month: number): boolean {
  return month >= MONSOON_MONTH_START && month <= MONSOON_MONTH_END;
}

function isInAfternoonWindow(hour: number): boolean {
  return hour >= AFTERNOON_STORM_START_HOUR && hour < AFTERNOON_STORM_END_HOUR;
}

/**
 * Returns the sorted list of 1-based storm days for a given Bangkok year and month.
 * Respects `mode: "off"` (returns `[]`) and any `overrides` falling in that month.
 */
export function stormDaysOf(
  year: number,
  month: number,
  config: WeatherConfig,
): number[] {
  validateYear(year);
  validateMonth(month);
  validateWeatherConfig(config);

  if (config.mode === "off") {
    return [];
  }

  const rainyDays = config.rainyDays ?? DEFAULT_RAINY_DAYS;
  const rainyCount = rainyDays[month - 1] ?? 0;
  const stormSet = new Set(
    pickCalendarStormDays(year, month, config.seed, rainyCount),
  );

  if (config.overrides !== undefined) {
    const monthPrefix = `${pad4(year)}-${pad2(month)}-`;
    for (const [dateKey, sky] of Object.entries(config.overrides)) {
      if (!dateKey.startsWith(monthPrefix)) {
        continue;
      }
      const parsed = parseOverrideDateKey(dateKey);
      if (parsed === null) {
        continue;
      }
      if (sky === "storm") {
        stormSet.add(parsed.day);
      } else {
        stormSet.delete(parsed.day);
      }
    }
  }

  return Array.from(stormSet).sort((a, b) => a - b);
}

/**
 * Computes the deterministic sky condition ("sunny" or "storm") for the given
 * UTC instant in Bangkok time (UTC+7).
 */
export function weatherAt(
  instant: Date,
  config: WeatherConfig,
): WeatherResult {
  validateWeatherConfig(config);
  const bangkok = toBangkokDateTime(instant);

  if (config.mode === "off") {
    return {
      sky: "sunny",
      stormDay: false,
      reason: "mode-off",
      bangkok,
    };
  }

  if (
    config.overrides !== undefined &&
    Object.prototype.hasOwnProperty.call(config.overrides, bangkok.dateKey)
  ) {
    const overrideSky = config.overrides[bangkok.dateKey];
    if (overrideSky === "sunny" || overrideSky === "storm") {
      return {
        sky: overrideSky,
        stormDay: overrideSky === "storm",
        reason: "override",
        bangkok,
      };
    }
  }

  const rainyDays = config.rainyDays ?? DEFAULT_RAINY_DAYS;
  const rainyCount = rainyDays[bangkok.month - 1] ?? 0;
  const stormDays = pickCalendarStormDays(
    bangkok.year,
    bangkok.month,
    config.seed,
    rainyCount,
  );
  const isStormDay = stormDays.includes(bangkok.day);

  if (!isStormDay) {
    return {
      sky: "sunny",
      stormDay: false,
      reason: "calendar-sunny",
      bangkok,
    };
  }

  if (config.afternoonStorms && isMonsoonMonth(bangkok.month)) {
    if (isInAfternoonWindow(bangkok.hour)) {
      return {
        sky: "storm",
        stormDay: true,
        reason: "calendar-afternoon-storm",
        bangkok,
      };
    }
    return {
      sky: "sunny",
      stormDay: true,
      reason: "outside-afternoon-window",
      bangkok,
    };
  }

  return {
    sky: "storm",
    stormDay: true,
    reason: "calendar-storm",
    bangkok,
  };
}
