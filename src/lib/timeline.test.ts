import { describe, expect, test } from "bun:test";
import { filterPublished } from "./publish.ts";
import {
  activeFilterCount,
  availableReviewYears,
  busyMonths,
  chartMonths,
  clearTimelineFilter,
  deriveCategory,
  deriveCompetitions,
  deriveLatest,
  deriveMedalTone,
  deriveResearch,
  deriveYearInReview,
  EMPTY_TIMELINE_FILTER,
  entriesInMonth,
  filterTimelineEntries,
  findUniDividerPosition,
  formatEntryDate,
  formatFilterAnnouncement,
  formatMonthRange,
  getBusyMonthNeighbors,
  getVisibleRowTags,
  groupEntriesByYear,
  isBeforeUni,
  isFilterActive,
  isHighlight,
  newestBusyMonth,
  orderEntries,
  resolveFilterForHash,
  entryLogo,
  TimelineValidationError,
  toBangkokYearMonth,
  toggleTagFilter,
  validateTimelineEntries,
  type TimelineEntry,
  type TimelineFilter,
} from "./timeline.ts";

const yamlPath = new URL("../data/timeline.yaml", import.meta.url);
const rawTimelineYaml = await Bun.file(yamlPath).text();
const timelineEntries = validateTimelineEntries(Bun.YAML.parse(rawTimelineYaml));
const siteYamlText = await Bun.file(new URL("../data/site.yaml", import.meta.url)).text();

describe("src/data/timeline.yaml", () => {
  test("parses natively via Bun.YAML and validates all 46 entries", () => {
    expect(timelineEntries).toHaveLength(46);
  });

  test("has unique, stable permanent ids", () => {
    const ids = timelineEntries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(46);
    expect(ids).toContain("2026-ai-benchmark-guardrail");
    expect(ids).toContain("2026-thai-llm-guardrails");
    expect(ids).toContain("2024-ticta-binoculars");
    expect(ids).toContain("2023-connected-tech-intern");
    expect(ids).toContain("2022-tobeit-66");
  });

  test("has exactly 6 entries in August 2024", () => {
    const aug2024 = entriesInMonth(timelineEntries, "2024-08");
    expect(aug2024).toHaveLength(6);
    expect(aug2024.map((entry) => entry.id)).toEqual([
      "2024-ticta-binoculars",
      "2024-higher-ed-innovation-binoculars",
      "2024-krungsri-kmitl-mindai",
      "2024-northern-thai-translation",
      "2024-open-parliament-hackathon",
      "2024-caicamp-gen-7",
    ]);
  });

  test("preserves star counts and official spellings", () => {
    const count = (level: string) => timelineEntries.filter((entry) => entry.star === level).length;
    expect([count("gold"), count("silver"), count("bronze")]).toEqual([5, 4, 16]);
    expect(timelineEntries.filter(isHighlight)).toHaveLength(9);

    const guardrails = timelineEntries.find((entry) => entry.id === "2026-thai-llm-guardrails");
    expect(guardrails?.research?.venue).toBe("iSAI\u2011NLP 2026");
    expect(guardrails?.research?.status).toBe("published");
  });
});

describe("validateTimelineEntries", () => {
  const validEntry = {
    id: "2026-sample-event",
    date: "2026-07",
    title: "Sample Event",
    tags: ["AI"],
  };

  test("takes a gold, silver or bronze star, or none", () => {
    expect(validateTimelineEntries([{ ...validEntry, star: "silver" }])[0]?.star).toBe("silver");
    expect(validateTimelineEntries([validEntry])[0]).not.toHaveProperty("star");
    for (const star of [true, "Gold", "platinum"])
      expect(() => validateTimelineEntries([{ ...validEntry, star }])).toThrow(/star/);
  });

  test("rejects non-array root", () => {
    expect(() => validateTimelineEntries({ id: "2026-a" })).toThrow(TimelineValidationError);
  });

  test("rejects duplicate ids with a clear error", () => {
    expect(() => validateTimelineEntries([validEntry, { ...validEntry, title: "Second" }])).toThrow(
      /duplicate id/i,
    );
  });

  test("rejects malformed ids", () => {
    expect(() => validateTimelineEntries([{ ...validEntry, id: "Sample_Event" }])).toThrow(
      /<year>-<short-name>/,
    );
    expect(() => validateTimelineEntries([{ ...validEntry, id: "no-year-prefix" }])).toThrow(
      /<year>-<short-name>/,
    );
  });

  test("rejects bad start and end months and inverted ranges", () => {
    expect(() => validateTimelineEntries([{ ...validEntry, date: "2026-13" }])).toThrow(/invalid "date"/i);
    expect(() => validateTimelineEntries([{ ...validEntry, date: "2026-00" }])).toThrow(/invalid "date"/i);
    expect(() => validateTimelineEntries([{ ...validEntry, date: "2026-7" }])).toThrow(/invalid "date"/i);
    expect(() => validateTimelineEntries([{ ...validEntry, end: "2026-99" }])).toThrow(/invalid "end"/i);
    expect(() => validateTimelineEntries([{ ...validEntry, date: "2026-07", end: "2026-05" }])).toThrow(
      /cannot be earlier/i,
    );
  });

  test("rejects unknown tags and duplicate tags on an entry", () => {
    expect(() => validateTimelineEntries([{ ...validEntry, tags: ["AI", "Space"] }])).toThrow(
      /unknown tag "Space"/i,
    );
    expect(() => validateTimelineEntries([{ ...validEntry, tags: ["AI", "AI"] }])).toThrow(
      /duplicate tag "AI"/i,
    );
    expect(() => validateTimelineEntries([{ ...validEntry, tags: [] }])).toThrow(/non-empty array/i);
  });

  test("rejects bad research status", () => {
    expect(() =>
      validateTimelineEntries([
        {
          ...validEntry,
          research: { venue: "IEEE", status: "drafted" },
        },
      ]),
    ).toThrow(/invalid "research.status"/i);
  });

  test("collects all validation issues in one error", () => {
    let caught: unknown;
    try {
      validateTimelineEntries([
        {
          id: "BAD",
          date: "2026-14",
          title: "",
          tags: ["Unknown"],
        },
      ]);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TimelineValidationError);
    if (caught instanceof TimelineValidationError) {
      expect(caught.issues.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("deriveCategory", () => {
  test("follows Research > Work > Cybersecurity > AI > Other", () => {
    expect(deriveCategory(["Research", "Work", "Cybersecurity", "AI"])).toBe("research");
    expect(deriveCategory(["AI", "Research"])).toBe("research");
    expect(deriveCategory(["Work", "Cybersecurity", "AI"])).toBe("work");
    expect(deriveCategory(["AI", "Work", "Before uni"])).toBe("work");
    expect(deriveCategory(["Cybersecurity", "AI"])).toBe("cyber");
    expect(deriveCategory(["Award", "AI"])).toBe("ai");
    expect(deriveCategory(["Program", "Before uni"])).toBe("other");
    expect(deriveCategory(["Competition"])).toBe("other");
    expect(deriveCategory([])).toBe("other");
  });
});

describe("deriveMedalTone", () => {
  test("maps gold, silver, bronze and plain placings without false positives", () => {
    expect(deriveMedalTone("1st")).toBe("gold");
    expect(deriveMedalTone("1st place")).toBe("gold");
    expect(deriveMedalTone("Gold")).toBe("gold");
    expect(deriveMedalTone("Gold medal")).toBe("gold");
    expect(deriveMedalTone("Winner")).toBe("gold");

    expect(deriveMedalTone("2nd")).toBe("silver");
    expect(deriveMedalTone("2nd place")).toBe("silver");
    expect(deriveMedalTone("Silver")).toBe("silver");
    expect(deriveMedalTone("Silver medal")).toBe("silver");

    expect(deriveMedalTone("3rd")).toBe("bronze");
    expect(deriveMedalTone("3rd place")).toBe("bronze");
    expect(deriveMedalTone("Bronze")).toBe("bronze");
    expect(deriveMedalTone("Bronze medal")).toBe("bronze");

    expect(deriveMedalTone("Top 10")).toBe("plain");
    expect(deriveMedalTone("Top 10 finalist")).toBe("plain");
    expect(deriveMedalTone("4th")).toBe("plain");
    expect(deriveMedalTone("21st")).toBe("plain");
    expect(deriveMedalTone("22nd")).toBe("plain");
    expect(deriveMedalTone("23rd")).toBe("plain");
    expect(deriveMedalTone("Consolation prize")).toBe("plain");
    expect(deriveMedalTone("team 8th, me 5th")).toBe("plain");

    expect(deriveMedalTone(undefined)).toBeNull();
    expect(deriveMedalTone("")).toBeNull();
    expect(deriveMedalTone("   ")).toBeNull();
  });
});

describe("dates and Bangkok timezone", () => {
  test("computes Bangkok month using explicit UTC+7 offset", () => {
    // 2026-12-31 16:59:59 UTC is 2026-12-31 23:59:59 in Bangkok
    expect(toBangkokYearMonth(new Date("2026-12-31T16:59:59Z"))).toBe("2026-12");
    // 2026-12-31 17:00:00 UTC is 2027-01-01 00:00:00 in Bangkok
    expect(toBangkokYearMonth(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01");
    expect(() => toBangkokYearMonth(new Date("not-a-date"))).toThrow(RangeError);
  });

  test("formats entry dates and month ranges with en dashes", () => {
    expect(formatEntryDate("2026-10")).toBe("Oct 2026");
    expect(formatEntryDate("2026-06", "2026-07")).toBe("Jun–Jul 2026");
    expect(formatEntryDate("2025-11", "2026-02")).toBe("Nov 2025–Feb 2026");

    expect(formatMonthRange("2026-10")).toBe("Oct");
    expect(formatMonthRange("2026-06", "2026-07")).toBe("Jun–Jul");
    expect(formatMonthRange("2025-11", "2026-02")).toBe("Nov\u00a02025–Feb\u00a02026");
  });

  test("lists separate months with a comma", () => {
    expect(formatMonthRange("2022-07", "2022-10", true)).toBe("Jul, Oct");
    expect(formatEntryDate("2022-07", "2022-10", true)).toBe("Jul, Oct 2022");
  });

  test("Year in review files an entry that crossed a year under the year it ended", () => {
    const ids = (year: number) => deriveYearInReview(timelineEntries, year).highlights.map(({ id }) => id);
    expect(ids(2023)).toContain("2023-superai-season-3");
    expect(ids(2022)).not.toContain("2023-superai-season-3");
  });
});

describe("chartMonths, busyMonths and entriesInMonth", () => {
  test("spans from first entry month to max(last entry, current Bangkok month)", () => {
    const dec2026 = chartMonths(timelineEntries, new Date("2026-12-19T12:00:00Z"));
    expect(dec2026[0]?.month).toBe("2022-06");
    expect(dec2026[dec2026.length - 1]?.month).toBe("2026-12");
    expect(dec2026).toHaveLength(55);

    // Grows when `now` advances into 2027
    const mar2027 = chartMonths(timelineEntries, new Date("2027-03-05T00:00:00Z"));
    expect(mar2027[mar2027.length - 1]?.month).toBe("2027-03");
    expect(mar2027).toHaveLength(58);
    expect(mar2027[mar2027.length - 1]?.count).toBe(0);

    // Never clips entries when `now` is earlier than the newest entry
    const early2025 = chartMonths(timelineEntries, new Date("2025-01-15T00:00:00Z"));
    expect(early2025[early2025.length - 1]?.month).toBe("2026-12");

    expect(chartMonths([], new Date("2026-12-19T12:00:00Z"))).toEqual([]);
  });

  test("counts every entry — including multi-month ranges — ONCE in its START month", () => {
    const series = chartMonths(timelineEntries, new Date("2026-12-19T12:00:00Z"));
    const totalCounted = series.reduce((sum, item) => sum + item.count, 0);
    expect(totalCounted).toBe(46);

    // Connected Tech is 2023-04..2023-07: counted once in 2023-04, not repeated in 2023-07
    const apr2023 = series.find((item) => item.month === "2023-04");
    const jul2023 = series.find((item) => item.month === "2023-07");
    expect(apr2023?.count).toBe(3);
    expect(apr2023?.blocks).toContainEqual({ entryId: "2023-connected-tech-intern", category: "work" });
    expect(jul2023?.count).toBe(0);

    // LINE MAN Wongnai is 2026-06..2026-07: counted once in 2026-06
    const jun2026 = series.find((item) => item.month === "2026-06");
    expect(jun2026?.blocks).toEqual([
      { entryId: "2026-lmwn-intern", category: "work" },
      { entryId: "2026-thai-duplex-bench", category: "research" },
    ]);

    // August 2024 has 6 blocks
    const aug2024 = series.find((item) => item.month === "2024-08");
    expect(aug2024?.count).toBe(6);
  });

  test("builds busyMonths with accurate prev/next links", () => {
    const busy = busyMonths(timelineEntries);
    expect(busy[0]).toEqual({
      month: "2022-06",
      count: 2,
      prev: null,
      next: "2022-07",
    });
    expect(busy[busy.length - 1]).toEqual({
      month: "2026-12",
      count: 1,
      prev: "2026-11",
      next: null,
    });

    const aug2024 = busy.find((item) => item.month === "2024-08");
    expect(aug2024).toEqual({
      month: "2024-08",
      count: 6,
      prev: "2024-07",
      next: "2024-09",
    });

    expect(busy.reduce((sum, item) => sum + item.count, 0)).toBe(46);
    expect(newestBusyMonth(timelineEntries)).toBe("2026-12");
    expect(newestBusyMonth([])).toBeNull();

    // Empty month neighbor lookup
    expect(getBusyMonthNeighbors(timelineEntries, "2024-11")).toEqual({
      prev: "2024-10",
      next: "2024-12",
    });
  });
});

describe("Front page derived lists", () => {
  test("deriveLatest returns the 3 newest entries", () => {
    const latest = deriveLatest(timelineEntries);
    expect(latest).toHaveLength(3);
    expect(latest.map((entry) => entry.id)).toEqual([
      "2026-aihack-thailand",
      "2026-codex-hackathon",
      "2026-thai-llm-guardrails",
    ]);
    expect(deriveLatest(timelineEntries, 0)).toEqual([]);
  });

  test("deriveResearch returns research entries newest-first", () => {
    const research = deriveResearch(timelineEntries);
    expect(research.map((entry) => entry.id)).toEqual([
      "2026-thai-llm-guardrails",
      "2026-thai-duplex-bench",
      "2025-thai-semantic-eot",
    ]);
  });

  test("Home is an ordered shortlist, never backfilled from the Timeline", () => {
    const ids = ["2026-ais-jump-hackathon", "2024-stdio-ctf"];
    expect(deriveCompetitions(timelineEntries, ids).map((e) => e.id)).toEqual(ids);
    expect(deriveCompetitions(timelineEntries, [])).toEqual([]);
    expect(() => deriveCompetitions(timelineEntries, [...ids, ...ids])).toThrow(/Duplicate/);
    expect(() => deriveCompetitions(timelineEntries, ["missing"])).toThrow(/Unknown/);
    expect(() => deriveCompetitions(timelineEntries, ["2026-lmwn-intern"])).toThrow(/Competition tag/);
    expect(() =>
      deriveCompetitions(
        timelineEntries,
        Array.from({ length: 7 }, (_, i) => String(i)),
      ),
    ).toThrow(/at most 6/);
  });
});

describe("Timeline grouping, uni divider and visible row tags", () => {
  test("groups entries descending by year", () => {
    const groups = groupEntriesByYear(timelineEntries);
    expect(groups.map((group) => [group.year, group.entries.length])).toEqual([
      [2026, 9],
      [2025, 10],
      [2024, 12],
      [2023, 7],
      [2022, 8],
    ]);
  });

  test("places Started at KMUTT divider directly above the newest Before uni entry", () => {
    const position = findUniDividerPosition(timelineEntries);
    expect(position).toEqual({
      beforeEntryId: "2023-connected-tech-intern",
      year: 2023,
      index: 33,
    });

    const onlyUniEntries = timelineEntries.filter((entry) => !entry.tags.includes("Before uni"));
    expect(findUniDividerPosition(onlyUniEntries)).toBeNull();
  });

  test("hides Before uni from row tag buttons", () => {
    expect(getVisibleRowTags(["Work", "AI", "Before uni"])).toEqual(["Work", "AI"]);
    expect(getVisibleRowTags(["Before uni"])).toEqual([]);
  });
});

describe("deriveYearInReview", () => {
  test("lists months before highlights for 2024", () => {
    const review2024 = deriveYearInReview(timelineEntries, 2024);

    expect(review2024.year).toBe(2024);
    expect(review2024.totalEntries).toBe(12);

    // Sections order: months first, then highlights
    expect(review2024.sections.map((section) => section.kind)).toEqual(["months", "highlights"]);
    expect(review2024.sections[0].months).toEqual(review2024.months);
    expect(review2024.sections[1].entries).toEqual(review2024.highlights);

    // Months are chronological ascending with entries
    expect(review2024.months.map((m) => [m.month, m.entries.length])).toEqual([
      ["2024-06", 1],
      ["2024-07", 1],
      ["2024-08", 6],
      ["2024-09", 2],
      ["2024-10", 1],
      ["2024-12", 1],
    ]);

    // Highlights are the gold and silver stars in 2024
    expect(review2024.highlights.map((entry) => entry.id)).toEqual(["2024-krungsri-kmitl-mindai"]);
  });

  test("lists available review years descending and handles empty years", () => {
    expect(availableReviewYears(timelineEntries)).toEqual([2026, 2025, 2024, 2023, 2022]);

    const emptyYear = deriveYearInReview(timelineEntries, 2021);
    expect(emptyYear.totalEntries).toBe(0);
    expect(emptyYear.months).toEqual([]);
    expect(emptyYear.highlights).toEqual([]);
    expect(emptyYear.sections.map((section) => section.kind)).toEqual(["months", "highlights"]);
  });
});

describe("Timeline filters and hash landing", () => {
  test("the Home list references valid Timeline competitions in its own order", () => {
    const site = Bun.YAML.parse(siteYamlText) as [{ selectedCompetitions: string[] }];
    const ids = site[0].selectedCompetitions;
    expect(deriveCompetitions(timelineEntries, ids).map((e) => e.id)).toEqual(ids);
  });
  test("uses OR within groups and AND across groups", () => {
    let state = EMPTY_TIMELINE_FILTER;
    expect(isFilterActive(state)).toBe(false);
    state = toggleTagFilter(state, "Work");
    expect(formatFilterAnnouncement(3, state)).toBe("3 entries tagged Work");
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(3);
    state = toggleTagFilter(state, "Research");
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(6);
    state = toggleTagFilter(state, "Cybersecurity");
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(0);
    state = toggleTagFilter(state, "AI");
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(6);
    state = { ...state, scope: "highlights" };
    expect(formatFilterAnnouncement(5, state)).toStartWith("5 highlighted entries tagged Work");
    expect(activeFilterCount(state)).toBe(5);
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(5);
    state = toggleTagFilter(state, "Work");
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(2);
    expect(clearTimelineFilter()).toEqual(EMPTY_TIMELINE_FILTER);
  });

  test("direct #id link clears a conflicting saved filter and preserves a compatible one", () => {
    const savedCyber = { tags: ["Cybersecurity"] as const, scope: "all" as const };

    // Conflicting tag -> cleared
    const conflictTag = resolveFilterForHash(timelineEntries, savedCyber, "#2026-ai-benchmark-guardrail");
    expect(conflictTag.clearedFilter).toBe(true);
    expect(conflictTag.filter).toEqual(EMPTY_TIMELINE_FILTER);
    expect(conflictTag.targetEntry?.id).toBe("2026-ai-benchmark-guardrail");

    // Conflicting Highlights preset -> cleared
    const savedHighlights = { tags: ["AI"] as const, scope: "highlights" as const };
    const conflictStar = resolveFilterForHash(timelineEntries, savedHighlights, "#2026-ais-jump-hackathon");
    expect(conflictStar.clearedFilter).toBe(true);
    expect(conflictStar.filter).toEqual(EMPTY_TIMELINE_FILTER);
    expect(conflictStar.targetEntry?.id).toBe("2026-ais-jump-hackathon");

    // Compatible saved filter -> kept
    const compatible = resolveFilterForHash(timelineEntries, savedHighlights, "#2026-ai-benchmark-guardrail");
    expect(compatible.clearedFilter).toBe(false);
    expect(compatible.filter).toEqual(savedHighlights);
    expect(compatible.targetEntry?.id).toBe("2026-ai-benchmark-guardrail");

    // Year anchor or unknown hash -> saved filter untouched
    const yearHash = resolveFilterForHash(timelineEntries, savedCyber, "#2024");
    expect(yearHash.clearedFilter).toBe(false);
    expect(yearHash.filter).toEqual(savedCyber);
    expect(yearHash.targetEntry).toBeNull();
  });
});

describe("stars, placings and the best orders", () => {
  const filtered = (...tags: TimelineFilter[]) =>
    filterTimelineEntries(timelineEntries, { ...EMPTY_TIMELINE_FILTER, tags });

  test("the placing filters together cover every entry with a pill", () => {
    const placed = filtered("1st or Gold", "2nd or Silver", "3rd or Bronze", "Other placing");
    expect(placed).toEqual(timelineEntries.filter((entry) => entry.placing));
    expect(placed).toHaveLength(26);
  });

  test("without a star, entries that placed come before the rest, newest first", () => {
    const newest = groupEntriesByYear(timelineEntries).flatMap(({ entries }) => entries);
    const plain = orderEntries(newest, "best").filter((entry) => !entry.star);
    const uni = plain.filter((entry) => !isBeforeUni(entry));
    expect(uni.slice(0, 8).map(({ id }) => id)).toEqual([
      "2025-stdio-ctf",
      "2025-cpe232-kaggle-house-price",
      "2024-stdio-ctf",
      "2024-cyber-top-talent",
      "2024-electricity-forecasting",
      "2024-ai-cooking-ep1",
      "2023-cyber-top-talent",
      "2026-ai-benchmark-meeting-minutes",
    ]);
    expect(plain.filter(isBeforeUni)[0]?.id).toBe("2023-plant-seed-detection");
  });

  test("star and placing filters widen within their group and narrow each other", () => {
    expect(filtered("1st or Gold")).toHaveLength(8);
    expect(filtered("1st or Gold", "2nd or Silver", "3rd or Bronze")).toHaveLength(15);
    expect(filtered("Gold star")).toHaveLength(5);
    // A star is not a placing: Super AI has a gold star and a Bronze medal.
    expect(filtered("Gold star", "3rd or Bronze").map(({ id }) => id)).toEqual(["2023-superai-season-3"]);
  });

  test("best overall goes by star, newest first, with before-uni entries after all the others", () => {
    const newest = groupEntriesByYear(timelineEntries).flatMap(({ entries }) => entries);
    const best = orderEntries(newest, "best");
    expect(best).toHaveLength(46);
    expect(best.slice(0, 8).map(({ id }) => id)).toEqual([
      "2026-aihack-thailand",
      "2026-lmwn-intern",
      "2025-thai-semantic-eot",
      "2025-scbx-intern",
      "2023-superai-season-3",
      "2026-thai-llm-guardrails",
      "2026-ai-benchmark-guardrail",
      "2024-krungsri-kmitl-mindai",
    ]);
    const split = best.findIndex(isBeforeUni);
    expect(best.slice(split).every(isBeforeUni)).toBe(true);
    expect(best[split]?.star).toBe("silver");
  });

  test("best of each year only reorders inside the year it is given", () => {
    const year = groupEntriesByYear(timelineEntries).find((group) => group.year === 2023);
    const best = orderEntries(year?.entries ?? [], "best-year");
    expect(best[0]?.id).toBe("2023-superai-season-3");
    expect(best[1]?.id).toBe("2023-cyber-top-talent");
    expect(best.slice(2).every(isBeforeUni)).toBe(true);
  });

  test("oldest first is the exact reverse of newest first", () => {
    expect(orderEntries(timelineEntries, "oldest")).toEqual([...timelineEntries].reverse());
  });
});

describe("draft exclusion across Timeline views", () => {
  test("excludes draft entries everywhere unless showDrafts is true", () => {
    const draftEntry: TimelineEntry = {
      id: "2027-unreleased-paper",
      date: "2027-01",
      title: "Unreleased Draft Paper",
      tags: ["Research", "AI", "Competition"],
      star: "gold",
      research: { venue: "Draft Conf", status: "submitted" },

      draft: true,
    };

    const withDraft = [draftEntry, ...timelineEntries];
    const published = filterPublished(withDraft);
    const preview = filterPublished(withDraft, { showDrafts: true });

    expect(published).toHaveLength(46);
    expect(preview).toHaveLength(47);

    expect(deriveLatest(published).some((e) => e.id === draftEntry.id)).toBe(false);
    expect(deriveResearch(published).some((e) => e.id === draftEntry.id)).toBe(false);
    expect(filterPublished(deriveCompetitions(withDraft, [draftEntry.id]))).toEqual([]);
    expect(entriesInMonth(published, "2027-01")).toEqual([]);
    expect(
      chartMonths(published, new Date("2026-12-19T12:00:00Z")).reduce((sum, m) => sum + m.count, 0),
    ).toBe(46);
    expect(deriveYearInReview(published, 2027).highlights.some((e) => e.id === draftEntry.id)).toBe(false);

    // Preview build with showDrafts: true includes it
    expect(deriveLatest(preview)[0]?.id).toBe(draftEntry.id);
    expect(deriveResearch(preview)[0]?.id).toBe(draftEntry.id);
  });
});

describe("entryLogo", () => {
  test("uses the host, or the id when there is no host", () => {
    const logos = { NECTEC: "nectec", "2025-scbx-intern": "scbx" };
    expect(entryLogo({ id: "a", host: "NECTEC" }, logos)).toBe("nectec");
    expect(entryLogo({ id: "2025-scbx-intern" }, logos)).toBe("scbx");
    expect(entryLogo({ id: "2025-scbx-intern", host: "Somewhere new" }, logos)).toBeUndefined();
  });

  test("every entry in timeline.yaml has a logo file", async () => {
    const siteYaml = Bun.YAML.parse(siteYamlText) as { logos: Record<string, string> }[];
    const logos = siteYaml[0]?.logos ?? {};
    const missing: string[] = [];
    for (const entry of timelineEntries) {
      const path = new URL(`../assets/logos/${entryLogo(entry, logos)}.webp`, import.meta.url);
      if (!(await Bun.file(path).exists())) missing.push(entry.id);
    }
    expect(missing).toEqual([]);
  });
});

describe("entry detail", () => {
  const entry = { id: "2026-x", date: "2026-01", title: "X", tags: ["AI"] };
  test("is kept, trimmed, and optional", () => {
    expect(validateTimelineEntries([{ ...entry, detail: " One line. " }])[0]?.detail).toBe("One line.");
    expect(validateTimelineEntries([entry])[0]).not.toHaveProperty("detail");
  });
  test("must say something", () => {
    for (const detail of ["", "  ", 3])
      expect(() => validateTimelineEntries([{ ...entry, detail }])).toThrow(/detail/);
  });
});

describe("entry links", () => {
  const entry = { id: "2026-x", date: "2026-12", title: "X", tags: ["AI"] };

  test("keeps labelled web addresses and site paths", () => {
    const links = [
      { label: "Article", href: "https://example.com/news" },
      { label: "Post", href: "/posts/x" },
    ];
    expect(validateTimelineEntries([{ ...entry, links }])[0]?.links).toEqual(links);
    expect(validateTimelineEntries([entry])[0]).not.toHaveProperty("links");
  });

  test("fails the build on an unlabelled or unusable link", () => {
    const bad = [
      { label: " ", href: "https://example.com" },
      { label: "Article", href: "example.com" },
      { label: "Article", href: "//example.com" },
      { label: "Article", href: "javascript:alert(1)" },
      "https://example.com",
    ];
    for (const link of bad)
      expect(() => validateTimelineEntries([{ ...entry, links: [link] }])).toThrow(/link/);
    expect(() => validateTimelineEntries([{ ...entry, links: "https://example.com" }])).toThrow(/links/);
  });
});
