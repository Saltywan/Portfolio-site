import { describe, expect, test } from "bun:test";
import {
  DEFAULT_STATIC_INSTANT,
  MIN_TEXT_CONTRAST,
  bangkokNightKey,
  bangkokParts,
  contrastRatio,
  evaluateMeteorNight,
  mixHex,
  multiplyHex,
  parseHex,
  relativeLuminance,
  seededMeteorDaysForMonth,
  skyAt,
  skyCssVars,
  skyGradient,
} from "./sky";
import type { HexColor } from "./sky";

function bangkokInstant(date: string, hours: number, minutes = 0, seconds = 0): Date {
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return new Date(`${date}T${hh}:${mm}:${ss}+07:00`);
}

function maxChannelDelta(a: HexColor, b: HexColor): number {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return Math.max(Math.abs(ar - br), Math.abs(ag - bg), Math.abs(ab - bb));
}

describe("colour helpers", () => {
  test("mixHex interpolates linearly and normalises to lowercase hex", () => {
    expect(mixHex("#000000", "#FFFFFF", 0)).toBe("#000000");
    expect(mixHex("#000000", "#FFFFFF", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  test("multiplyHex multiplies channels accurately", () => {
    expect(multiplyHex("#22382a", "#ffffff")).toBe("#22382a");
    expect(multiplyHex("#22382a", "#000000")).toBe("#000000");
  });

  test("contrastRatio matches WCAG extremes", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#123456", "#123456")).toBeCloseTo(1, 5);
  });

  test("parseHex rejects malformed colours", () => {
    expect(() => parseHex("#fff")).toThrow(RangeError);
    expect(() => parseHex("000000")).toThrow(RangeError);
  });
});

describe("Bangkok UTC+7 conversion", () => {
  test("converts UTC instants to explicit UTC+7 regardless of host timezone", () => {
    const noonUtc = new Date("2026-06-15T05:00:00Z");
    const noonParts = bangkokParts(noonUtc);
    expect(noonParts.dateKey).toBe("2026-06-15");
    expect(noonParts.clock).toBe("12:00");
    expect(noonParts.hour).toBe(12);

    const midnightUtc = new Date("2026-06-15T17:00:00Z");
    const midnightParts = bangkokParts(midnightUtc);
    expect(midnightParts.dateKey).toBe("2026-06-16");
    expect(midnightParts.clock).toBe("00:00");
    expect(midnightParts.hour).toBe(0);
  });

  test("bangkokNightKey keeps one night continuous across midnight, month-end and year-end", () => {
    expect(bangkokNightKey(bangkokInstant("2026-08-12", 22, 0))).toBe("2026-08-12");
    expect(bangkokNightKey(bangkokInstant("2026-08-13", 2, 30))).toBe("2026-08-12");
    expect(bangkokNightKey(bangkokInstant("2026-08-13", 11, 59))).toBe("2026-08-12");
    expect(bangkokNightKey(bangkokInstant("2026-08-13", 12, 0))).toBe("2026-08-13");

    // Month-end crossing
    expect(bangkokNightKey(bangkokInstant("2026-07-31", 23, 55))).toBe("2026-07-31");
    expect(bangkokNightKey(bangkokInstant("2026-08-01", 0, 5))).toBe("2026-07-31");

    // Year-end crossing
    expect(bangkokNightKey(bangkokInstant("2026-12-31", 23, 55))).toBe("2026-12-31");
    expect(bangkokNightKey(bangkokInstant("2027-01-01", 0, 5))).toBe("2026-12-31");
  });

  test("rejects invalid Date instants", () => {
    expect(() => skyAt(new Date("not-a-date"))).toThrow(RangeError);
    expect(() => bangkokParts(new Date(Number.NaN))).toThrow(RangeError);
    expect(() => bangkokNightKey(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("skyAt WCAG AA contrast across 24 hours", () => {
  test("chosen text colour meets >= 4.5:1 against blended background at every 5 minutes", () => {
    for (let m = 0; m < 1440; m += 5) {
      const state = skyAt(bangkokInstant("2026-06-15", Math.floor(m / 60), m % 60));
      const textRatio = contrastRatio(state.tokens.text, state.background);
      expect(textRatio).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
  });

  test("all text tokens (text, muted, accent) meet >= 4.5:1 at every single minute", () => {
    for (let m = 0; m < 1440; m++) {
      const state = skyAt(bangkokInstant("2026-06-15", Math.floor(m / 60), m % 60));
      expect(contrastRatio(state.tokens.text, state.background)).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
      expect(contrastRatio(state.tokens.muted, state.background)).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
      expect(contrastRatio(state.tokens.accent, state.background)).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  test("preserves exact Alpha text tokens outside the brief twilight crossover", () => {
    const midnight = skyAt(bangkokInstant("2026-06-15", 0, 0));
    expect(midnight.text).toBe("light");
    expect(midnight.tokens.text).toBe("#eef3f7");
    expect(midnight.tokens.muted).toBe("#b9c8d3");
    expect(midnight.tokens.accent).toBe("#8ccbee");

    const noon = skyAt(bangkokInstant("2026-06-15", 12, 0));
    expect(noon.text).toBe("dark");
    expect(noon.tokens.text).toBe("#13262f");
    expect(noon.tokens.muted).toBe("#3f5462");

    const dawnPeak = skyAt(bangkokInstant("2026-06-15", 6, 18));
    expect(dawnPeak.text).toBe("dark");
    expect(dawnPeak.tokens.text).toBe("#13262f");

    const duskPeak = skyAt(bangkokInstant("2026-06-15", 19, 12));
    expect(duskPeak.text).toBe("light");
    expect(duskPeak.tokens.text).toBe("#eef3f7");
  });
});

describe("skyAt continuity across 24 hours", () => {
  test("no abrupt colour or scalar jumps between any neighbouring minutes (including 23:59 -> 00:00 and 04:59 -> 05:00)", () => {
    const samples = Array.from({ length: 1440 }, (_, m) =>
      skyAt(bangkokInstant("2026-06-15", Math.floor(m / 60), m % 60)),
    );

    for (let m = 0; m < 1440; m++) {
      const current = samples[m];
      const next = samples[(m + 1) % 1440];
      if (!current || !next) throw new Error("Missing sample");

      expect(maxChannelDelta(current.stops.sky2, next.stops.sky2)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.stops.sky, next.stops.sky)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.stops.far, next.stops.far)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.stops.mid, next.stops.mid)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.stops.near, next.stops.near)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.stops.fore, next.stops.fore)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.background, next.background)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.tint, next.tint)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.horizon, next.horizon)).toBeLessThanOrEqual(4);
      expect(maxChannelDelta(current.foregroundBand, next.foregroundBand)).toBeLessThanOrEqual(2);
      expect(maxChannelDelta(current.cloudTint, next.cloudTint)).toBeLessThanOrEqual(10);
      expect(Math.abs(current.stars - next.stars)).toBeLessThanOrEqual(0.09);
      expect(Math.abs(current.daylight - next.daylight)).toBeLessThanOrEqual(0.02);

      if (current.sun.visible && next.sun.visible) {
        expect(Math.abs(current.sun.x - next.sun.x)).toBeLessThanOrEqual(0.2);
        expect(Math.abs(current.sun.y - next.sun.y)).toBeLessThanOrEqual(0.3);
      }
      if (current.moon.visible && next.moon.visible) {
        expect(Math.abs(current.moon.x - next.moon.x)).toBeLessThanOrEqual(0.2);
        expect(Math.abs(current.moon.y - next.moon.y)).toBeLessThanOrEqual(0.3);
      }
    }
  });
});

describe("celestial arcs, stars and phases", () => {
  test("sun is visible only in daytime (06:12..18:47) and moon only at night", () => {
    for (let m = 0; m < 1440; m++) {
      const state = skyAt(bangkokInstant("2026-06-15", Math.floor(m / 60), m % 60));
      const hour = m / 60;
      const expectedSun = hour >= 6.2 && hour < 18.8;
      expect(state.sun.visible).toBe(expectedSun);
      expect(state.moon.visible).toBe(!expectedSun);
    }
  });

  test("sun and moon trace the expected horizon-to-zenith arcs", () => {
    const sunrise = skyAt(bangkokInstant("2026-06-15", 6, 12));
    expect(sunrise.sun.visible).toBe(true);
    expect(sunrise.sun.x).toBeCloseTo(6, 2);
    expect(sunrise.sun.y).toBeCloseTo(54, 2);

    const solarNoon = skyAt(bangkokInstant("2026-06-15", 12, 30));
    expect(solarNoon.sun.visible).toBe(true);
    expect(solarNoon.sun.x).toBeCloseTo(50, 2);
    expect(solarNoon.sun.y).toBeCloseTo(8, 2);

    const moonZenith = skyAt(bangkokInstant("2026-06-15", 0, 30));
    expect(moonZenith.moon.visible).toBe(true);
    expect(moonZenith.moon.x).toBeCloseTo(50, 2);
    expect(moonZenith.moon.y).toBeCloseTo(8, 2);
  });

  test("stars are 0 at noon and near 1 at midnight", () => {
    const noon = skyAt(bangkokInstant("2026-06-15", 12, 0));
    expect(noon.stars).toBe(0);
    expect(noon.daylight).toBe(1);

    const midnight = skyAt(bangkokInstant("2026-06-15", 0, 0));
    expect(midnight.stars).toBeGreaterThan(0.95);
    expect(midnight.stars).toBe(1);
    expect(midnight.daylight).toBe(0);

    const dusk = skyAt(bangkokInstant("2026-06-15", 19, 12));
    expect(dusk.stars).toBeGreaterThan(0.8);
    expect(dusk.stars).toBeLessThan(1);
  });

  test("phaseLabel tracks Bangkok time of day", () => {
    expect(skyAt(bangkokInstant("2026-06-15", 2, 0)).phaseLabel).toBe("night");
    expect(skyAt(bangkokInstant("2026-06-15", 6, 18)).phaseLabel).toBe("dawn");
    expect(skyAt(bangkokInstant("2026-06-15", 12, 0)).phaseLabel).toBe("day");
    expect(skyAt(bangkokInstant("2026-06-15", 18, 0)).phaseLabel).toBe("sunset");
    expect(skyAt(bangkokInstant("2026-06-15", 19, 12)).phaseLabel).toBe("dusk");
    expect(skyAt(bangkokInstant("2026-06-15", 21, 0)).phaseLabel).toBe("night");
  });
});

describe("determinism and CSS variable output", () => {
  test("same instant and options always return deeply equal output", () => {
    const instant = bangkokInstant("2026-08-12", 22, 15, 30);
    const first = skyAt(instant, { meteor: { mode: "seeded", seed: "test-seed" } });
    const second = skyAt(new Date(instant.getTime()), {
      meteor: { mode: "seeded", seed: "test-seed" },
    });
    expect(first).toEqual(second);
  });

  test("DEFAULT_STATIC_INSTANT renders midday Bangkok daytime sky", () => {
    const state = skyAt(DEFAULT_STATIC_INSTANT);
    expect(state.clock).toBe("12:00");
    expect(state.phaseLabel).toBe("day");
    expect(state.text).toBe("dark");
    expect(state.stars).toBe(0);
    expect(state.sun.visible).toBe(true);
  });

  test("skyCssVars and skyGradient emit complete, valid CSS values", () => {
    const state = skyAt(bangkokInstant("2026-06-15", 18, 0));
    const vars = skyCssVars(state);
    expect(vars["--sky"]).toBe(state.stops.sky);
    expect(vars["--s2"]).toBe(state.stops.sky2);
    expect(vars["--fore"]).toBe(state.foregroundBand);
    expect(vars["--hz"]).toBe(state.horizon);
    expect(vars["--text"]).toBe(state.tokens.text);
    expect(vars["--stars"]).toBe(state.stars.toFixed(2));
    expect(vars["--sun-x"]).toMatch(/^\d+\.\d%$/);
    expect(skyGradient(state)).toBe(
      `linear-gradient(to bottom, ${state.stops.sky2} 0%, ${state.stops.sky} 55%)`,
    );
  });
});

describe("meteor schedule", () => {
  test("seeded mode schedules exact nightsPerMonth in every month over 10 years", () => {
    for (let year = 2025; year <= 2034; year++) {
      for (let month = 1; month <= 12; month++) {
        const picked = seededMeteorDaysForMonth(year, month, "saltywan-meteors", 4);
        expect(picked.size).toBe(4);
        for (const day of picked) {
          expect(day).toBeGreaterThanOrEqual(1);
          expect(day).toBeLessThanOrEqual(31);
        }
      }
    }
  });

  test("seeded mode stays consistent across midnight of the same Bangkok night", () => {
    const picked = seededMeteorDaysForMonth(2026, 8, "saltywan-meteors", 4);
    const chosenDay = [...picked][0];
    if (chosenDay === undefined) throw new Error("Expected at least one seeded day");
    const dayStr = String(chosenDay).padStart(2, "0");
    const nextDay = new Date(Date.UTC(2026, 7, chosenDay + 1));
    const nextDateStr = `${nextDay.getUTCFullYear()}-${String(nextDay.getUTCMonth() + 1).padStart(2, "0")}-${String(nextDay.getUTCDate()).padStart(2, "0")}`;

    const beforeMidnight = skyAt(bangkokInstant(`2026-08-${dayStr}`, 23, 30));
    const afterMidnight = skyAt(bangkokInstant(nextDateStr, 1, 15));

    expect(beforeMidnight.meteor.nightKey).toBe(afterMidnight.meteor.nightKey);
    expect(beforeMidnight.meteor.scheduledTonight).toBe(true);
    expect(afterMidnight.meteor.scheduledTonight).toBe(true);
    expect(beforeMidnight.meteor.active).toBe(true);
    expect(afterMidnight.meteor.active).toBe(true);
    expect(beforeMidnight.meteor.intervalSeconds).toBe(afterMidnight.meteor.intervalSeconds);
  });

  test("showers mode identifies real Bangkok meteor-shower peaks", () => {
    const perseids = evaluateMeteorNight("2026-08-12", { mode: "showers" });
    expect(perseids).toEqual({ scheduled: true, showerName: "Perseids" });

    const geminids = evaluateMeteorNight("2026-12-14", { mode: "showers" });
    expect(geminids).toEqual({ scheduled: true, showerName: "Geminids" });

    const quietNight = evaluateMeteorNight("2026-03-10", { mode: "showers" });
    expect(quietNight).toEqual({ scheduled: false, showerName: null });

    const activeAtMidnight = skyAt(bangkokInstant("2026-08-13", 1, 0), {
      meteor: { mode: "showers" },
    });
    expect(activeAtMidnight.meteor.active).toBe(true);
    expect(activeAtMidnight.meteor.showerName).toBe("Perseids");
  });

  test("always and off modes behave as expected and respect star visibility", () => {
    const midnightAlways = skyAt(bangkokInstant("2026-03-10", 23, 0), {
      meteor: { mode: "always" },
    });
    expect(midnightAlways.meteor.scheduledTonight).toBe(true);
    expect(midnightAlways.meteor.active).toBe(true);
    expect(midnightAlways.meteor.intervalSeconds).not.toBeNull();

    const noonAlways = skyAt(bangkokInstant("2026-03-10", 12, 0), {
      meteor: { mode: "always" },
    });
    expect(noonAlways.meteor.scheduledTonight).toBe(true);
    expect(noonAlways.meteor.active).toBe(false);
    expect(noonAlways.meteor.intervalSeconds).toBeNull();

    const midnightOff = skyAt(bangkokInstant("2026-08-12", 23, 0), {
      meteor: { mode: "off" },
    });
    expect(midnightOff.meteor.scheduledTonight).toBe(false);
    expect(midnightOff.meteor.active).toBe(false);
  });

  test("reducedMotion always disables active meteors even on a scheduled clear night", () => {
    const state = skyAt(bangkokInstant("2026-08-12", 23, 0), {
      reducedMotion: true,
      meteor: { mode: "always" },
    });
    expect(state.meteor.scheduledTonight).toBe(true);
    expect(state.meteor.active).toBe(false);
    expect(state.meteor.intervalSeconds).toBeNull();
  });

  test("overrides pin specific Bangkok nights on or off", () => {
    const forcedOn = evaluateMeteorNight("2026-03-10", {
      mode: "off",
      overrides: { "2026-03-10": true },
    });
    expect(forcedOn.scheduled).toBe(true);

    const forcedOff = evaluateMeteorNight("2026-08-12", {
      mode: "showers",
      overrides: { "2026-08-12": false },
    });
    expect(forcedOff.scheduled).toBe(false);
  });

  test("rejects invalid night keys, negative nightsPerMonth and out-of-range minStars", () => {
    expect(() => evaluateMeteorNight("2026-13-01")).toThrow(RangeError);
    expect(() => evaluateMeteorNight("2026-02-30")).toThrow(RangeError);
    expect(() => seededMeteorDaysForMonth(2026, 6, "s", -1)).toThrow(RangeError);
    expect(() =>
      skyAt(bangkokInstant("2026-08-12", 23, 0), { meteor: { minStars: 1.5 } }),
    ).toThrow(RangeError);
  });
});
