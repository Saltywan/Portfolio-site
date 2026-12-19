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
  isFilterActive,
  newestBusyMonth,
  resolveFilterForHash,
  entryMark,
  TimelineValidationError,
  toBangkokYearMonth,
  toggleHighlightsFilter,
  toggleTagFilter,
  validateTimelineEntries,
  type TimelineEntry,
} from "./timeline.ts";

const yamlPath = new URL("../data/timeline.yaml", import.meta.url);
const rawTimelineYaml = await Bun.file(yamlPath).text();
const timelineEntries = validateTimelineEntries(Bun.YAML.parse(rawTimelineYaml));

describe("src/data/timeline.yaml", () => {
  test("parses natively via Bun.YAML and validates all 45 entries", () => {
    expect(timelineEntries).toHaveLength(45);
  });

  test("has unique, stable permanent ids", () => {
    const ids = timelineEntries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(45);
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

  test("preserves starred count and official spellings", () => {
    const starred = timelineEntries.filter((entry) => entry.star);
    expect(starred).toHaveLength(13);

    const guardrails = timelineEntries.find(
      (entry) => entry.id === "2026-thai-llm-guardrails",
    );
    expect(guardrails?.research?.venue).toBe("iSAI\u2011NLP");
    expect(guardrails?.research?.status).toBe("accepted");
  });
});

describe("validateTimelineEntries", () => {
  const validEntry = {
    id: "2026-sample-event",
    date: "2026-07",
    title: "Sample Event",
    tags: ["AI"],
    star: false,
  };

  test("rejects non-array root", () => {
    expect(() => validateTimelineEntries({ id: "2026-a" })).toThrow(
      TimelineValidationError,
    );
  });

  test("rejects duplicate ids with a clear error", () => {
    expect(() =>
      validateTimelineEntries([validEntry, { ...validEntry, title: "Second" }]),
    ).toThrow(/duplicate id/i);
  });

  test("rejects malformed ids", () => {
    expect(() =>
      validateTimelineEntries([{ ...validEntry, id: "Sample_Event" }]),
    ).toThrow(/<year>-<short-name>/);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, id: "no-year-prefix" }]),
    ).toThrow(/<year>-<short-name>/);
  });

  test("rejects bad start and end months and inverted ranges", () => {
    expect(() =>
      validateTimelineEntries([{ ...validEntry, date: "2026-13" }]),
    ).toThrow(/invalid "date"/i);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, date: "2026-00" }]),
    ).toThrow(/invalid "date"/i);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, date: "2026-7" }]),
    ).toThrow(/invalid "date"/i);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, end: "2026-99" }]),
    ).toThrow(/invalid "end"/i);
    expect(() =>
      validateTimelineEntries([
        { ...validEntry, date: "2026-07", end: "2026-05" },
      ]),
    ).toThrow(/cannot be earlier/i);
  });

  test("rejects unknown tags and duplicate tags on an entry", () => {
    expect(() =>
      validateTimelineEntries([{ ...validEntry, tags: ["AI", "Space"] }]),
    ).toThrow(/unknown tag "Space"/i);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, tags: ["AI", "AI"] }]),
    ).toThrow(/duplicate tag "AI"/i);
    expect(() =>
      validateTimelineEntries([{ ...validEntry, tags: [] }]),
    ).toThrow(/non-empty array/i);
  });

  test("rejects duplicate competition featured ranks and bad research status", () => {
    expect(() =>
      validateTimelineEntries([
        { ...validEntry, id: "2026-a", competition: { featured: 1 } },
        { ...validEntry, id: "2026-b", competition: { featured: 1 } },
      ]),
    ).toThrow(/duplicate "competition.featured"/i);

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
    expect(deriveCategory(["Research", "Work", "Cybersecurity", "AI"])).toBe(
      "research",
    );
    expect(deriveCategory(["AI", "Research"])).toBe("research");
    expect(deriveCategory(["Work", "Cybersecurity", "AI"])).toBe("work");
    expect(deriveCategory(["AI", "Work", "Before uni"])).toBe("work");
    expect(deriveCategory(["Cybersecurity", "AI"])).toBe("cyber");
    expect(deriveCategory(["Award", "AI"])).toBe("ai");
    expect(deriveCategory(["Program", "Before uni"])).toBe("other");
    expect(deriveCategory(["Hackathon"])).toBe("other");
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
    expect(formatMonthRange("2025-11", "2026-02")).toBe("Nov 2025–Feb 2026");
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
    expect(early2025[early2025.length - 1]?.month).toBe("2026-10");

    expect(chartMonths([], new Date("2026-12-19T12:00:00Z"))).toEqual([]);
  });

  test("counts every entry — including multi-month ranges — ONCE in its START month", () => {
    const series = chartMonths(timelineEntries, new Date("2026-12-19T12:00:00Z"));
    const totalCounted = series.reduce((sum, item) => sum + item.count, 0);
    expect(totalCounted).toBe(45);

    // Connected Tech is 2023-04..2023-07: counted once in 2023-04, not repeated in 2023-07
    const apr2023 = series.find((item) => item.month === "2023-04");
    const jul2023 = series.find((item) => item.month === "2023-07");
    expect(apr2023?.count).toBe(1);
    expect(apr2023?.blocks).toEqual([
      { entryId: "2023-connected-tech-intern", category: "work" },
    ]);
    expect(jul2023?.count).toBe(1);
    expect(jul2023?.blocks.map((block) => block.entryId)).toEqual([
      "2023-ai-text-detection",
    ]);

    // LINE MAN Wongnai is 2026-06..2026-07: counted once in 2026-06
    const jun2026 = series.find((item) => item.month === "2026-06");
    expect(jun2026?.blocks).toEqual([
      { entryId: "2026-lmwn-intern", category: "work" },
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
      month: "2026-10",
      count: 1,
      prev: "2026-09",
      next: null,
    });

    const aug2024 = busy.find((item) => item.month === "2024-08");
    expect(aug2024).toEqual({
      month: "2024-08",
      count: 6,
      prev: "2024-07",
      next: "2024-09",
    });

    expect(busy.reduce((sum, item) => sum + item.count, 0)).toBe(45);
    expect(newestBusyMonth(timelineEntries)).toBe("2026-10");
    expect(newestBusyMonth([])).toBeNull();

    // Empty month neighbor lookup
    expect(getBusyMonthNeighbors(timelineEntries, "2024-11")).toEqual({
      prev: "2024-10",
      next: "2024-12",
    });
  });
});

describe("Front page derived lists", () => {
  test("deriveLatest returns the 4 newest entries", () => {
    const latest = deriveLatest(timelineEntries);
    expect(latest).toHaveLength(4);
    expect(latest.map((entry) => entry.id)).toEqual([
      "2026-thai-llm-guardrails",
      "2026-ais-jump-hackathon",
      "2026-ai-benchmark-guardrail",
      "2026-lmwn-intern",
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

  test("deriveCompetitions sorts featured-then-date or strictly by date", () => {
    const fixture: TimelineEntry[] = [
      {
        id: "2026-unfeatured-new",
        date: "2026-09",
        title: "Unfeatured New",
        tags: ["AI", "Hackathon"],
        star: false,
        competition: { blurb: "" },
      },
      {
        id: "2024-featured-1",
        date: "2024-08",
        title: "Featured First",
        tags: ["Award", "AI"],
        star: true,
        competition: { featured: 1 },
      },
      {
        id: "2026-featured-2",
        date: "2026-07",
        title: "Featured Second",
        tags: ["AI"],
        star: true,
        competition: { featured: 2 },
      },
      {
        id: "2025-unfeatured-old",
        date: "2025-06",
        title: "Unfeatured Old",
        tags: ["AI"],
        star: false,
        competition: { blurb: "" },
      },
      {
        id: "2026-not-a-comp",
        date: "2026-10",
        title: "Not a Competition",
        tags: ["Research"],
        star: true,
      },
    ];

    expect(deriveCompetitions(fixture, "featured").map((e) => e.id)).toEqual([
      "2024-featured-1",
      "2026-featured-2",
      "2026-unfeatured-new",
      "2025-unfeatured-old",
    ]);

    expect(deriveCompetitions(fixture, "date").map((e) => e.id)).toEqual([
      "2026-unfeatured-new",
      "2026-featured-2",
      "2025-unfeatured-old",
      "2024-featured-1",
    ]);
  });
});

describe("Timeline grouping, uni divider and visible row tags", () => {
  test("groups entries descending by year", () => {
    const groups = groupEntriesByYear(timelineEntries);
    expect(groups.map((group) => [group.year, group.entries.length])).toEqual([
      [2026, 7],
      [2025, 10],
      [2024, 13],
      [2023, 7],
      [2022, 8],
    ]);
  });

  test("places Started at KMUTT divider directly above the newest Before uni entry", () => {
    const position = findUniDividerPosition(timelineEntries);
    expect(position).toEqual({
      beforeEntryId: "2023-connected-tech-intern",
      year: 2023,
      index: 32,
    });

    const onlyUniEntries = timelineEntries.filter(
      (entry) => !entry.tags.includes("Before uni"),
    );
    expect(findUniDividerPosition(onlyUniEntries)).toBeNull();
  });

  test("hides Before uni from row tag buttons", () => {
    expect(getVisibleRowTags(["Work", "AI", "Before uni"])).toEqual([
      "Work",
      "AI",
    ]);
    expect(getVisibleRowTags(["Before uni"])).toEqual([]);
  });
});

describe("deriveYearInReview", () => {
  test("lists months before highlights for 2024", () => {
    const review2024 = deriveYearInReview(timelineEntries, 2024);

    expect(review2024.year).toBe(2024);
    expect(review2024.totalEntries).toBe(13);

    // Sections order: months first, then highlights
    expect(review2024.sections.map((section) => section.kind)).toEqual([
      "months",
      "highlights",
    ]);
    expect(review2024.sections[0].months).toEqual(review2024.months);
    expect(review2024.sections[1].entries).toEqual(review2024.highlights);

    // Months are chronological ascending with entries
    expect(review2024.months.map((m) => [m.month, m.entries.length])).toEqual([
      ["2024-06", 2],
      ["2024-07", 1],
      ["2024-08", 6],
      ["2024-09", 2],
      ["2024-10", 1],
      ["2024-12", 1],
    ]);

    // Highlights are the 3 starred entries in 2024
    expect(review2024.highlights.map((entry) => entry.id)).toEqual([
      "2024-ticta-binoculars",
      "2024-higher-ed-innovation-binoculars",
      "2024-northern-thai-translation",
    ]);
  });

  test("lists available review years descending and handles empty years", () => {
    expect(availableReviewYears(timelineEntries)).toEqual([
      2026, 2025, 2024, 2023, 2022,
    ]);

    const emptyYear = deriveYearInReview(timelineEntries, 2021);
    expect(emptyYear.totalEntries).toBe(0);
    expect(emptyYear.months).toEqual([]);
    expect(emptyYear.highlights).toEqual([]);
    expect(emptyYear.sections.map((section) => section.kind)).toEqual([
      "months",
      "highlights",
    ]);
  });
});

describe("Timeline filters and hash landing", () => {
  test("enforces one tag at a time plus highlights toggle", () => {
    let state = EMPTY_TIMELINE_FILTER;
    expect(isFilterActive(state)).toBe(false);
    expect(activeFilterCount(state)).toBe(0);

    state = toggleTagFilter(state, "Work");
    expect(state).toEqual({ tag: "Work", highlightsOnly: false });
    expect(activeFilterCount(state)).toBe(1);
    expect(filterTimelineEntries(timelineEntries, state)).toHaveLength(3);
    expect(formatFilterAnnouncement(3, state)).toBe("3 entries tagged Work");

    // Selecting another tag replaces the previous one
    state = toggleTagFilter(state, "AI");
    expect(state).toEqual({ tag: "AI", highlightsOnly: false });

    // Adding highlightsOnly combines with the active tag
    state = toggleHighlightsFilter(state);
    expect(state).toEqual({ tag: "AI", highlightsOnly: true });
    expect(activeFilterCount(state)).toBe(2);
    const aiHighlights = filterTimelineEntries(timelineEntries, state);
    expect(aiHighlights.every((e) => e.star && e.tags.includes("AI"))).toBe(true);

    // Clicking the active tag turns it off while keeping highlightsOnly
    state = toggleTagFilter(state, "AI");
    expect(state).toEqual({ tag: null, highlightsOnly: true });

    state = clearTimelineFilter();
    expect(state).toEqual(EMPTY_TIMELINE_FILTER);
  });

  test("direct #id link clears a conflicting saved filter and preserves a compatible one", () => {
    const savedCyber = { tag: "Cybersecurity" as const, highlightsOnly: false };

    // Conflicting tag -> cleared
    const conflictTag = resolveFilterForHash(
      timelineEntries,
      savedCyber,
      "#2026-ai-benchmark-guardrail",
    );
    expect(conflictTag.clearedFilter).toBe(true);
    expect(conflictTag.filter).toEqual(EMPTY_TIMELINE_FILTER);
    expect(conflictTag.targetEntry?.id).toBe("2026-ai-benchmark-guardrail");

    // Conflicting highlightsOnly -> cleared
    const savedHighlights = { tag: "AI" as const, highlightsOnly: true };
    const conflictStar = resolveFilterForHash(
      timelineEntries,
      savedHighlights,
      "#2026-ais-jump-hackathon",
    );
    expect(conflictStar.clearedFilter).toBe(true);
    expect(conflictStar.filter).toEqual(EMPTY_TIMELINE_FILTER);
    expect(conflictStar.targetEntry?.id).toBe("2026-ais-jump-hackathon");

    // Compatible saved filter -> kept
    const compatible = resolveFilterForHash(
      timelineEntries,
      savedHighlights,
      "#2026-ai-benchmark-guardrail",
    );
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

describe("draft exclusion across Timeline views", () => {
  test("excludes draft entries everywhere unless showDrafts is true", () => {
    const draftEntry: TimelineEntry = {
      id: "2026-unreleased-paper",
      date: "2026-11",
      title: "Unreleased Draft Paper",
      tags: ["Research", "AI"],
      star: true,
      research: { venue: "Draft Conf", status: "submitted" },
      competition: { featured: 1 },
      draft: true,
    };

    const withDraft = [draftEntry, ...timelineEntries];
    const published = filterPublished(withDraft);
    const preview = filterPublished(withDraft, { showDrafts: true });

    expect(published).toHaveLength(45);
    expect(preview).toHaveLength(46);

    expect(deriveLatest(published).some((e) => e.id === draftEntry.id)).toBe(false);
    expect(deriveResearch(published).some((e) => e.id === draftEntry.id)).toBe(false);
    expect(deriveCompetitions(published).some((e) => e.id === draftEntry.id)).toBe(
      false,
    );
    expect(entriesInMonth(published, "2026-11")).toEqual([]);
    expect(
      chartMonths(published, new Date("2026-12-19T12:00:00Z")).reduce(
        (sum, m) => sum + m.count,
        0,
      ),
    ).toBe(45);
    expect(
      deriveYearInReview(published, 2026).highlights.some(
        (e) => e.id === draftEntry.id,
      ),
    ).toBe(false);

    // Preview build with showDrafts: true includes it
    expect(deriveLatest(preview)[0]?.id).toBe(draftEntry.id);
    expect(deriveResearch(preview)[0]?.id).toBe(draftEntry.id);
  });
});

describe("entryMark", () => {
  test("uses the host first, then research, then known employers", () => {
    expect(entryMark({ host: "NECTEC", tags: ["AI"], title: "x" })).toBe("NT");
    expect(entryMark({ tags: ["Research", "AI"], title: "Paper" })).toBe("PDF");
    expect(entryMark({ tags: ["Work"], title: "LINE MAN Wongnai, intern" })).toBe("LMWN");
    expect(entryMark({ host: "Somewhere new", tags: ["AI"], title: "x" })).toBe("");
  });

  test("every host in the data has initials", () => {
    const missing = timelineEntries.filter((e) => e.host !== undefined && entryMark(e) === "");
    expect(missing.map((e) => e.id)).toEqual([]);
  });
});
