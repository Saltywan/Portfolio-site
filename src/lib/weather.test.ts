import { describe, expect, test } from "bun:test";
import type { WeatherConfig } from "./weather";
import {
  DEFAULT_RAINY_DAYS,
  DEFAULT_WEATHER_CONFIG,
  WeatherConfigError,
  daysInMonth,
  isLeapYear,
  stormDaysOf,
  toBangkokDateTime,
  validateWeatherConfig,
  weatherAt,
} from "./weather";

/**
 * Builds a UTC Date representing a specific Bangkok (UTC+7) wall-clock time.
 */
function bangkokInstant(
  year: number,
  month: number,
  day: number,
  hour = 12,
  minute = 0,
  second = 0,
): Date {
  const pad2 = (n: number): string => String(n).padStart(2, "0");
  const pad4 = (n: number): string => String(n).padStart(4, "0");
  const iso = `${pad4(year)}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}+07:00`;
  return new Date(iso);
}

function firstOrThrow(values: readonly number[], label: string): number {
  const first = values[0];
  if (first === undefined) {
    throw new Error(`Expected non-empty array for ${label}.`);
  }
  return first;
}

describe("Bangkok date helpers", () => {
  test("isLeapYear follows Gregorian leap-year rules", () => {
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2400)).toBe(true);
  });

  test("daysInMonth returns accurate month lengths for leap and non-leap years", () => {
    const nonLeap = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
    const leap = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

    for (let month = 1; month <= 12; month++) {
      const expectedNonLeap = nonLeap[month - 1];
      const expectedLeap = leap[month - 1];
      expect(daysInMonth(2026, month)).toBe(expectedNonLeap ?? -1);
      expect(daysInMonth(2024, month)).toBe(expectedLeap ?? -1);
      expect(daysInMonth(2100, month)).toBe(expectedNonLeap ?? -1);
      expect(daysInMonth(2000, month)).toBe(expectedLeap ?? -1);
    }
  });

  test("daysInMonth rejects invalid years and months", () => {
    expect(() => daysInMonth(2026, 0)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 1.5)).toThrow(RangeError);
    expect(() => daysInMonth(0, 1)).toThrow(RangeError);
    expect(() => daysInMonth(10000, 1)).toThrow(RangeError);
  });

  test("toBangkokDateTime crosses midnight cleanly from UTC instants", () => {
    const beforeMidnight = toBangkokDateTime(
      new Date("2026-05-10T16:59:59.999Z"),
    );
    expect(beforeMidnight).toEqual({
      year: 2026,
      month: 5,
      day: 10,
      hour: 23,
      minute: 59,
      second: 59,
      dateKey: "2026-05-10",
      monthKey: "2026-05",
    });

    const atMidnight = toBangkokDateTime(new Date("2026-05-10T17:00:00.000Z"));
    expect(atMidnight).toEqual({
      year: 2026,
      month: 5,
      day: 11,
      hour: 0,
      minute: 0,
      second: 0,
      dateKey: "2026-05-11",
      monthKey: "2026-05",
    });
  });

  test("toBangkokDateTime handles month, year, and leap-day boundaries from UTC", () => {
    // Month rollover
    expect(toBangkokDateTime(new Date("2026-05-31T17:00:00Z")).dateKey).toBe(
      "2026-06-01",
    );

    // Year rollover
    expect(toBangkokDateTime(new Date("2026-12-31T16:59:59Z")).dateKey).toBe(
      "2026-12-31",
    );
    expect(toBangkokDateTime(new Date("2026-12-31T17:00:00Z")).dateKey).toBe(
      "2027-01-01",
    );

    // Leap year Feb 28 -> Feb 29 -> Mar 1
    expect(toBangkokDateTime(new Date("2024-02-28T17:00:00Z")).dateKey).toBe(
      "2024-02-29",
    );
    expect(toBangkokDateTime(new Date("2024-02-29T17:00:00Z")).dateKey).toBe(
      "2024-03-01",
    );

    // Non-leap year Feb 28 -> Mar 1
    expect(toBangkokDateTime(new Date("2026-02-28T17:00:00Z")).dateKey).toBe(
      "2026-03-01",
    );
  });

  test("toBangkokDateTime and weatherAt reject invalid Date instances", () => {
    expect(() => toBangkokDateTime(new Date("not-a-date"))).toThrow(RangeError);
    expect(() =>
      weatherAt(new Date("not-a-date"), DEFAULT_WEATHER_CONFIG),
    ).toThrow(RangeError);
  });
});

describe("determinism and monthly counts", () => {
  test("same inputs always return identical storm days and weather results without mutating config", () => {
    const frozenConfig: WeatherConfig = Object.freeze({
      mode: "calendar",
      seed: "saltywan",
      afternoonStorms: true,
      rainyDays: Object.freeze([...DEFAULT_RAINY_DAYS]),
      overrides: Object.freeze({}),
    });

    const firstDays = stormDaysOf(2026, 8, frozenConfig);
    const secondDays = stormDaysOf(2026, 8, frozenConfig);
    expect(firstDays).toEqual(secondDays);

    const stormDay = firstOrThrow(firstDays, "August 2026 storm days");
    const instant = bangkokInstant(2026, 8, stormDay, 15, 30);
    const firstResult = weatherAt(instant, frozenConfig);
    const secondResult = weatherAt(instant, frozenConfig);
    expect(firstResult).toEqual(secondResult);

    // Mutating the returned array does not affect subsequent calls
    firstDays.push(99);
    expect(stormDaysOf(2026, 8, frozenConfig)).toEqual(secondDays);
  });

  test("exact storm day count every month across 120 years (1,440 months)", () => {
    const startYear = 2000;
    const endYear = 2119;
    const janDayHits = new Set<number>();
    const leapFebDayHits = new Set<number>();
    const mayPatterns = new Set<string>();

    for (let year = startYear; year <= endYear; year++) {
      for (let month = 1; month <= 12; month++) {
        const expectedCount = DEFAULT_RAINY_DAYS[month - 1] ?? -1;
        const totalDays = daysInMonth(year, month);
        const days = stormDaysOf(year, month, DEFAULT_WEATHER_CONFIG);

        // Exact count
        expect(days.length).toBe(expectedCount);

        // Distinct, sorted ascending, within valid range
        const unique = new Set(days);
        expect(unique.size).toBe(expectedCount);
        for (let i = 0; i < days.length; i++) {
          const day = days[i];
          expect(day).toBeDefined();
          if (day !== undefined) {
            expect(day).toBeGreaterThanOrEqual(1);
            expect(day).toBeLessThanOrEqual(totalDays);
            if (i > 0) {
              const prev = days[i - 1];
              if (prev !== undefined) {
                expect(day).toBeGreaterThan(prev);
              }
            }
          }
        }

        // Never all-storm or all-sunny because 0 < default N < totalDays
        expect(days.length).toBeGreaterThan(0);
        expect(days.length).toBeLessThan(totalDays);

        if (month === 1) {
          for (const d of days) janDayHits.add(d);
        }
        if (month === 2 && isLeapYear(year)) {
          for (const d of days) leapFebDayHits.add(d);
        }
        if (month === 5) {
          mayPatterns.add(days.join(","));
        }
      }
    }

    // Over 120 years, January picks should spread across the calendar
    expect(janDayHits.size).toBeGreaterThanOrEqual(25);
    // Over 29 leap Februaries (87 picks across 29 days), day 29 is reachable
    expect(leapFebDayHits.has(29)).toBe(true);
    // Every May across 120 years gets a distinct schedule (C(31,16) > 3e8)
    expect(mayPatterns.size).toBe(120);
  });

  test("May 2027 (the old per-day hash failure case) gets exactly 16 storm days", () => {
    const days = stormDaysOf(2027, 5, DEFAULT_WEATHER_CONFIG);
    expect(days.length).toBe(16);
  });

  test("month is all-sunny only when N = 0, and all-storm only when N = daysInMonth", () => {
    const allZero: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      rainyDays: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    };
    for (let month = 1; month <= 12; month++) {
      expect(stormDaysOf(2026, month, allZero)).toEqual([]);
    }

    const maxConfig: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      rainyDays: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
    };
    // Non-leap year: every month is 100% storms
    for (let month = 1; month <= 12; month++) {
      const days = stormDaysOf(2026, month, maxConfig);
      expect(days.length).toBe(daysInMonth(2026, month));
    }
    // Leap February has 29 days while config caps Feb at 28: leaves 1 sunny day
    expect(stormDaysOf(2024, 2, maxConfig).length).toBe(28);
  });

  test("different seeds produce different patterns", () => {
    const configA: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      seed: "saltywan",
    };
    const configB: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      seed: "different-seed",
    };

    let differingMonths = 0;
    for (let month = 1; month <= 12; month++) {
      const a = stormDaysOf(2026, month, configA);
      const b = stormDaysOf(2026, month, configB);
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        differingMonths++;
      }
    }
    expect(differingMonths).toBeGreaterThanOrEqual(10);
  });
});

describe("afternoon storm window", () => {
  test("May-October storm days show storm only from 13:00 to 20:59 Bangkok time", () => {
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      afternoonStorms: true,
    };

    // Check boundary monsoon months (May = 5, October = 10) and mid-monsoon (August = 8)
    for (const month of [5, 8, 10]) {
      const stormDay = firstOrThrow(
        stormDaysOf(2026, month, config),
        `month ${String(month)}`,
      );

      const at0000 = weatherAt(
        bangkokInstant(2026, month, stormDay, 0, 0),
        config,
      );
      expect(at0000.sky).toBe("sunny");
      expect(at0000.stormDay).toBe(true);
      expect(at0000.reason).toBe("outside-afternoon-window");

      const at1259 = weatherAt(
        bangkokInstant(2026, month, stormDay, 12, 59, 59),
        config,
      );
      expect(at1259.sky).toBe("sunny");
      expect(at1259.stormDay).toBe(true);
      expect(at1259.reason).toBe("outside-afternoon-window");

      const at1300 = weatherAt(
        bangkokInstant(2026, month, stormDay, 13, 0, 0),
        config,
      );
      expect(at1300.sky).toBe("storm");
      expect(at1300.stormDay).toBe(true);
      expect(at1300.reason).toBe("calendar-afternoon-storm");

      const at2059 = weatherAt(
        bangkokInstant(2026, month, stormDay, 20, 59, 59),
        config,
      );
      expect(at2059.sky).toBe("storm");
      expect(at2059.stormDay).toBe(true);
      expect(at2059.reason).toBe("calendar-afternoon-storm");

      const at2100 = weatherAt(
        bangkokInstant(2026, month, stormDay, 21, 0, 0),
        config,
      );
      expect(at2100.sky).toBe("sunny");
      expect(at2100.stormDay).toBe(true);
      expect(at2100.reason).toBe("outside-afternoon-window");
    }
  });

  test("dry-season storm days (Nov-Apr) stay stormy all day even when afternoonStorms is true", () => {
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      afternoonStorms: true,
    };

    for (const month of [1, 4, 11, 12]) {
      const stormDay = firstOrThrow(
        stormDaysOf(2026, month, config),
        `dry month ${String(month)}`,
      );
      for (const hour of [0, 9, 12, 13, 21, 23]) {
        const result = weatherAt(
          bangkokInstant(2026, month, stormDay, hour, 0),
          config,
        );
        expect(result.sky).toBe("storm");
        expect(result.stormDay).toBe(true);
        expect(result.reason).toBe("calendar-storm");
      }
    }
  });

  test("afternoonStorms: false makes May-October storm days stormy all day", () => {
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      afternoonStorms: false,
    };
    const stormDay = firstOrThrow(stormDaysOf(2026, 7, config), "July 2026");

    for (const hour of [0, 12, 13, 20, 21, 23]) {
      const result = weatherAt(
        bangkokInstant(2026, 7, stormDay, hour, 0),
        config,
      );
      expect(result.sky).toBe("storm");
      expect(result.stormDay).toBe(true);
      expect(result.reason).toBe("calendar-storm");
    }
  });
});

describe("Bangkok midnight transition in weatherAt", () => {
  test("sky flips at 17:00 UTC (00:00 Bangkok) between adjacent sunny and storm days", () => {
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      afternoonStorms: false,
    };
    const stormSet = new Set(stormDaysOf(2026, 7, config));

    let transitionDay: number | null = null;
    for (let d = 1; d < 31; d++) {
      if (!stormSet.has(d) && stormSet.has(d + 1)) {
        transitionDay = d;
        break;
      }
    }
    expect(transitionDay).not.toBeNull();
    if (transitionDay === null) {
      return;
    }

    const dayStr = String(transitionDay).padStart(2, "0");

    // 16:59:59Z is 23:59:59 Bangkok on day d (sunny)
    const before = weatherAt(new Date(`2026-07-${dayStr}T16:59:59Z`), config);
    expect(before.bangkok.day).toBe(transitionDay);
    expect(before.sky).toBe("sunny");
    expect(before.stormDay).toBe(false);

    // 17:00:00Z is 00:00:00 Bangkok on day d + 1 (storm)
    const after = weatherAt(new Date(`2026-07-${dayStr}T17:00:00Z`), config);
    expect(after.bangkok.day).toBe(transitionDay + 1);
    expect(after.sky).toBe("storm");
    expect(after.stormDay).toBe(true);
  });
});

describe("overrides and mode off", () => {
  test("sunny override wins on a calendar storm day", () => {
    const stormDay = firstOrThrow(
      stormDaysOf(2026, 9, DEFAULT_WEATHER_CONFIG),
      "September 2026",
    );
    const dateKey = `2026-09-${String(stormDay).padStart(2, "0")}`;
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      overrides: { [dateKey]: "sunny" },
    };

    // Even right in the middle of the afternoon monsoon window
    const result = weatherAt(bangkokInstant(2026, 9, stormDay, 15, 0), config);
    expect(result.sky).toBe("sunny");
    expect(result.stormDay).toBe(false);
    expect(result.reason).toBe("override");
    expect(stormDaysOf(2026, 9, config)).not.toContain(stormDay);
  });

  test("storm override wins on a calendar sunny day at any hour", () => {
    const stormSet = new Set(stormDaysOf(2026, 9, DEFAULT_WEATHER_CONFIG));
    let sunnyDay = 1;
    while (stormSet.has(sunnyDay)) {
      sunnyDay++;
    }
    const dateKey = `2026-09-${String(sunnyDay).padStart(2, "0")}`;
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      afternoonStorms: true,
      overrides: { [dateKey]: "storm" },
    };

    // Override pins the sky all day, even at 09:00 before the afternoon window
    const morning = weatherAt(bangkokInstant(2026, 9, sunnyDay, 9, 0), config);
    expect(morning.sky).toBe("storm");
    expect(morning.stormDay).toBe(true);
    expect(morning.reason).toBe("override");
    expect(stormDaysOf(2026, 9, config)).toContain(sunnyDay);
  });

  test("overrides only affect their own month and support leap days", () => {
    const baseOct = stormDaysOf(2026, 10, DEFAULT_WEATHER_CONFIG);
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      overrides: {
        "2024-02-29": "storm",
        "2026-09-01": "storm",
      },
    };

    expect(stormDaysOf(2026, 10, config)).toEqual(baseOct);

    const leapResult = weatherAt(bangkokInstant(2024, 2, 29, 10, 0), config);
    expect(leapResult.sky).toBe("storm");
    expect(leapResult.stormDay).toBe(true);
    expect(leapResult.reason).toBe("override");
  });

  test("stormDaysOf matches weatherAt.stormDay for every day of a month with overrides", () => {
    const baseStorm = firstOrThrow(
      stormDaysOf(2026, 12, DEFAULT_WEATHER_CONFIG),
      "December 2026",
    );
    const forcedStorm = baseStorm === 31 ? 30 : 31;
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      overrides: {
        [`2026-12-${String(baseStorm).padStart(2, "0")}`]: "sunny",
        [`2026-12-${String(forcedStorm).padStart(2, "0")}`]: "storm",
      },
    };

    const effective = new Set(stormDaysOf(2026, 12, config));
    for (let day = 1; day <= 31; day++) {
      const result = weatherAt(bangkokInstant(2026, 12, day, 15, 0), config);
      expect(result.stormDay).toBe(effective.has(day));
    }
  });

  test("mode off is always sunny and overrides calendar and date overrides", () => {
    const stormDay = firstOrThrow(
      stormDaysOf(2026, 9, DEFAULT_WEATHER_CONFIG),
      "September 2026",
    );
    const dateKey = `2026-09-${String(stormDay).padStart(2, "0")}`;
    const config: WeatherConfig = {
      ...DEFAULT_WEATHER_CONFIG,
      mode: "off",
      overrides: { [dateKey]: "storm", "2026-12-31": "storm" },
    };

    expect(stormDaysOf(2026, 9, config)).toEqual([]);

    const onStormDay = weatherAt(
      bangkokInstant(2026, 9, stormDay, 15, 0),
      config,
    );
    expect(onStormDay.sky).toBe("sunny");
    expect(onStormDay.stormDay).toBe(false);
    expect(onStormDay.reason).toBe("mode-off");

    const onOverrideDay = weatherAt(
      bangkokInstant(2026, 12, 31, 15, 0),
      config,
    );
    expect(onOverrideDay.sky).toBe("sunny");
    expect(onOverrideDay.stormDay).toBe(false);
    expect(onOverrideDay.reason).toBe("mode-off");
  });
});

describe("config validation", () => {
  test("accepts valid default and custom configs", () => {
    expect(() => validateWeatherConfig(DEFAULT_WEATHER_CONFIG)).not.toThrow();
    expect(() =>
      validateWeatherConfig({
        mode: "off",
        seed: "custom",
        afternoonStorms: false,
      }),
    ).not.toThrow();
  });

  test("rejects bad mode, seed, and afternoonStorms", () => {
    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        mode: "live" as unknown as WeatherConfig["mode"],
      }),
    ).toThrow(WeatherConfigError);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        seed: "",
      }),
    ).toThrow(WeatherConfigError);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        seed: "   ",
      }),
    ).toThrow(WeatherConfigError);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        afternoonStorms: "yes" as unknown as boolean,
      }),
    ).toThrow(WeatherConfigError);
  });

  test("rejects wrong rainyDays length", () => {
    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        rainyDays: [1, 2, 3],
      }),
    ).toThrow(/expected an array of 12/i);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        rainyDays: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      }),
    ).toThrow(/expected an array of 12/i);
  });

  test("rejects negative, non-integer, or out-of-range rainyDays", () => {
    const makeWith = (monthIndex: number, value: number): WeatherConfig => {
      const counts = [...DEFAULT_RAINY_DAYS];
      counts[monthIndex] = value;
      return { ...DEFAULT_WEATHER_CONFIG, rainyDays: counts };
    };

    expect(() => validateWeatherConfig(makeWith(0, -1))).toThrow(
      WeatherConfigError,
    );
    expect(() => validateWeatherConfig(makeWith(0, 1.5))).toThrow(
      WeatherConfigError,
    );
    expect(() => validateWeatherConfig(makeWith(0, Number.NaN))).toThrow(
      WeatherConfigError,
    );
    expect(() =>
      validateWeatherConfig(makeWith(0, Number.POSITIVE_INFINITY)),
    ).toThrow(WeatherConfigError);
    // Jan has 31 days
    expect(() => validateWeatherConfig(makeWith(0, 32))).toThrow(/January/);
    // Feb capped at 28 so config never fails in non-leap years
    expect(() => validateWeatherConfig(makeWith(1, 29))).toThrow(/February/);
    // Apr has 30 days
    expect(() => validateWeatherConfig(makeWith(3, 31))).toThrow(/April/);
  });

  test("rejects unknown override values and invalid override dates", () => {
    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        overrides: {
          "2026-12-31": "cloudy" as unknown as "sunny",
        },
      }),
    ).toThrow(/Invalid override value/);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        overrides: {
          "2026-02-29": "sunny", // 2026 is not a leap year
        },
      }),
    ).toThrow(/Invalid override date/);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        overrides: {
          "2026-04-31": "storm",
        },
      }),
    ).toThrow(/Invalid override date/);

    expect(() =>
      validateWeatherConfig({
        ...DEFAULT_WEATHER_CONFIG,
        overrides: {
          "2026-1-5": "sunny",
        },
      }),
    ).toThrow(/Invalid override date/);
  });
});
