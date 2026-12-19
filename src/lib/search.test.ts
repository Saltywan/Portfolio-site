import { describe, expect, test } from "bun:test";
import {
  SEARCH_GROUPS,
  buildIndex,
  groupForKind,
  normalizeText,
  search,
  splitHighlightSegments,
} from "./search";
import type {
  HighlightRange,
  SearchGroup,
  SearchHit,
  SearchIndex,
  SearchRecord,
  SearchResult,
} from "./search";

const onlyPublished = (record: SearchRecord): boolean => record.draft !== true;
const includeDrafts = (): boolean => true;

function extractHighlighted(title: string, ranges: readonly HighlightRange[]): string[] {
  return ranges.map((r) => title.slice(r.start, r.end));
}

function requireHit(result: SearchResult, index = 0): SearchHit {
  const hit = result.flat[index];
  if (!hit) {
    throw new Error(`Expected hit at index ${index}, got ${result.flat.length} hits.`);
  }
  return hit;
}

function requireHitByHref(result: SearchResult, href: string): SearchHit {
  const hit = result.flat.find((h) => h.href === href);
  if (!hit) {
    throw new Error(`Expected hit with href "${href}".`);
  }
  return hit;
}

describe("groupForKind", () => {
  test("maps all five content kinds into the four fixed search groups", () => {
    expect(SEARCH_GROUPS).toEqual(["Timeline", "Projects", "Journal", "Pages"]);
    expect(groupForKind("timeline")).toBe("Timeline");
    expect(groupForKind("project")).toBe("Projects");
    expect(groupForKind("post")).toBe("Journal");
    expect(groupForKind("note")).toBe("Journal");
    expect(groupForKind("page")).toBe("Pages");
  });
});

describe("buildIndex", () => {
  test("excludes drafts according to the injected isPublished rule", () => {
    const records: SearchRecord[] = [
      {
        kind: "post",
        title: "Published LLM Guardrail Post",
        href: "/posts/published-guardrail",
        date: "2026-08-01",
        tags: ["AI"],
      },
      {
        kind: "post",
        title: "Secret Unreleased Draft Post",
        href: "/posts/secret-draft",
        date: "2026-09-01",
        tags: ["AI"],
        summary: "Draft body summary that must never leak",
        draft: true,
      },
    ];

    const prodIndex = buildIndex(records, { isPublished: onlyPublished });
    const serialized = JSON.stringify(prodIndex);

    expect(prodIndex.items).toHaveLength(1);
    expect(serialized).not.toContain("Secret Unreleased Draft");
    expect(serialized).not.toContain("secret-draft");
    expect(serialized).not.toContain("must never leak");

    const prodResult = search(prodIndex, "draft");
    expect(prodResult.total).toBe(0);

    // Preview build with SHOW_DRAFTS=true includes the draft via the same function hook.
    const previewIndex = buildIndex(records, { isPublished: includeDrafts });
    expect(previewIndex.items).toHaveLength(2);
    expect(search(previewIndex, "secret").total).toBe(1);
  });

  test("ignores incomplete draft records before validating published records", () => {
    const records: SearchRecord[] = [
      { kind: "post", title: "", href: "", draft: true },
      { kind: "page", title: "About", href: "/about" },
    ];

    const index = buildIndex(records, { isPublished: onlyPublished });
    expect(index.items).toHaveLength(1);
    expect(index.items[0]?.h).toBe("/about");
  });

  test("throws at build time on invalid published records", () => {
    expect(() =>
      buildIndex([{ kind: "page", title: "   ", href: "/empty" }], { isPublished: onlyPublished }),
    ).toThrow(/empty title/i);

    expect(() =>
      buildIndex([{ kind: "page", title: "No Link", href: "  " }], { isPublished: onlyPublished }),
    ).toThrow(/empty href/i);

    expect(() =>
      buildIndex(
        [
          { kind: "timeline", title: "First", href: "/timeline#dup" },
          { kind: "timeline", title: "Second", href: "/timeline#dup" },
        ],
        { isPublished: onlyPublished },
      ),
    ).toThrow(/duplicate/i);

    expect(() =>
      buildIndex(
        [{ kind: "timeline", title: "Bad Date", href: "/timeline#bad", date: "Oct 2026" }],
        { isPublished: onlyPublished },
      ),
    ).toThrow(/invalid search record date/i);
  });

  test("produces byte-identical JSON regardless of input record order", () => {
    const records: SearchRecord[] = [
      { kind: "page", title: "About", href: "/about" },
      { kind: "note", title: "Work Note B", href: "/notes/b", date: "2025-07" },
      { kind: "timeline", title: "Event Older", href: "/timeline#2024-old", date: "2024-06" },
      { kind: "project", title: "Alpha Tool", href: "/projects/alpha", date: "2025" },
      { kind: "timeline", title: "Event Newer", href: "/timeline#2026-new", date: "2026-07" },
      { kind: "post", title: "Post A", href: "/posts/a", date: "2026-01-15", tags: ["AI", "ai"] },
    ];

    const forward = JSON.stringify(buildIndex(records, { isPublished: onlyPublished }));
    const reversed = JSON.stringify(
      buildIndex([...records].reverse(), { isPublished: onlyPublished }),
    );
    const rotated = JSON.stringify(
      buildIndex([...records.slice(3), ...records.slice(0, 3)], { isPublished: onlyPublished }),
    );

    expect(forward).toBe(reversed);
    expect(forward).toBe(rotated);

    // JSON round-trip preserves exact search behaviour and deduplicated tags.
    const roundTripped = JSON.parse(forward) as SearchIndex;
    const result = search(roundTripped, "post");
    expect(result.total).toBe(1);
    expect(requireHit(result).tags).toEqual(["AI"]);
  });

  test("stays compact under a strict size budget for a realistic 60+ entry site sample", () => {
    const sampleRecords: SearchRecord[] = [];

    // 45 timeline entries matching the scale and length of the site's timeline.
    for (let i = 0; i < 45; i += 1) {
      const year = 2022 + (i % 5);
      const month = String((i % 12) + 1).padStart(2, "0");
      sampleRecords.push({
        kind: "timeline",
        title: `Benchmark Challenge ${year}, Track ${i + 1} Safety & Evaluation, Top 10`,
        href: `/timeline#${year}-benchmark-${i + 1}`,
        date: `${year}-${month}`,
        meta: `${year}-${month}`,
        tags: i % 2 === 0 ? ["AI", "Hackathon"] : ["Research", "Cybersecurity"],
      });
    }

    // 8 projects
    for (let i = 0; i < 8; i += 1) {
      sampleRecords.push({
        kind: "project",
        title: `Project Sample ${i + 1}`,
        href: `/projects/sample-${i + 1}`,
        date: "2025",
        tags: ["AI", "Hobby"],
        summary: "One-line project description covering architecture and results.",
      });
    }

    // 8 journal entries (posts and work notes)
    for (let i = 0; i < 8; i += 1) {
      sampleRecords.push({
        kind: i % 2 === 0 ? "post" : "note",
        title: `Writing Entry ${i + 1} on Machine Learning Systems`,
        href: i % 2 === 0 ? `/posts/writing-${i + 1}` : `/notes/job-${i + 1}`,
        date: `2026-0${(i % 9) + 1}-15`,
        tags: ["AI", "Work"],
        summary: "Short summary of the post or work note for search matching.",
      });
    }

    // 6 top-level pages
    for (const [title, href] of [
      ["Front", "/"],
      ["Timeline", "/timeline"],
      ["Projects", "/projects"],
      ["Toolbox", "/toolbox"],
      ["About", "/about"],
      ["Journal", "/journal"],
    ] as const) {
      sampleRecords.push({
        kind: "page",
        title,
        href,
        summary: `Overview page for ${title.toLowerCase()}.`,
      });
    }

    const index = buildIndex(sampleRecords, { isPublished: onlyPublished });
    const rawJson = JSON.stringify(index);
    const rawBytes = new TextEncoder().encode(rawJson).byteLength;
    const gzipBytes = Bun.gzipSync(rawJson).byteLength;

    expect(index.items).toHaveLength(67);
    expect(rawBytes).toBeLessThan(16 * 1024);
    expect(gzipBytes).toBeLessThan(4 * 1024);
  });
});

describe("search — grouping, caps, expansion and flat order", () => {
  const records: SearchRecord[] = [
    { kind: "page", title: "AI Toolbox Page", href: "/toolbox" },
    { kind: "post", title: "AI Post One", href: "/posts/one", date: "2026-05-01" },
    { kind: "note", title: "AI Work Note", href: "/notes/work", date: "2026-06-01" },
    { kind: "project", title: "AI Project Alpha", href: "/projects/alpha", date: "2026-04" },
    { kind: "timeline", title: "AI Event 1", href: "/timeline#1", date: "2026-01" },
    { kind: "timeline", title: "AI Event 2", href: "/timeline#2", date: "2026-02" },
    { kind: "timeline", title: "AI Event 3", href: "/timeline#3", date: "2026-03" },
    { kind: "timeline", title: "AI Event 4", href: "/timeline#4", date: "2026-04" },
    { kind: "timeline", title: "AI Event 5", href: "/timeline#5", date: "2026-05" },
    { kind: "timeline", title: "AI Event 6", href: "/timeline#6", date: "2026-06" },
  ];
  const index = buildIndex(records, { isPublished: onlyPublished });

  test("returns groups in fixed order Timeline > Projects > Journal > Pages", () => {
    const result = search(index, "ai");

    expect(result.groups.map((g) => g.group)).toEqual(["Timeline", "Projects", "Journal", "Pages"]);
    expect(result.total).toBe(10);

    // Journal merges both posts and notes, newer first.
    const journal = result.groups[2];
    expect(journal?.items.map((i) => i.kind)).toEqual(["note", "post"]);
  });

  test("caps groups at perGroup (default 4) and expands only requested groups", () => {
    const collapsed = search(index, "ai");
    const timeline = collapsed.groups[0];

    expect(timeline?.group).toBe("Timeline");
    expect(timeline?.items).toHaveLength(4);
    expect(timeline?.total).toBe(6);
    expect(timeline?.hasMore).toBe(true);
    expect(timeline?.remaining).toBe(2);
    expect(collapsed.flat).toHaveLength(8); // 4 timeline + 1 project + 2 journal + 1 page
    expect(collapsed.total).toBe(10); // includes 2 hidden timeline items

    // Expand Timeline only
    const expanded = search(index, "ai", {
      perGroup: 4,
      expanded: new Set<SearchGroup>(["Timeline"]),
    });
    expect(expanded.groups[0]?.items).toHaveLength(6);
    expect(expanded.groups[0]?.hasMore).toBe(false);
    expect(expanded.groups[0]?.remaining).toBe(0);
    expect(expanded.flat).toHaveLength(10);
  });

  test("assigns sequential flatIndex and DOM ids matching flat display order", () => {
    const result = search(index, "ai", { perGroup: 2 });
    const flattenedFromGroups = result.groups.flatMap((g) => g.items);

    expect(result.flat).toEqual(flattenedFromGroups);
    result.flat.forEach((hit, i) => {
      expect(hit.flatIndex).toBe(i);
      expect(hit.id).toBe(`sr-${i}`);
    });
  });

  test("omits empty groups", () => {
    const result = search(index, "alpha");
    expect(result.groups.map((g) => g.group)).toEqual(["Projects"]);
    expect(result.total).toBe(1);
  });
});

describe("search — empty query, no results, and validation", () => {
  const index = buildIndex([{ kind: "page", title: "Timeline", href: "/timeline" }], {
    isPublished: onlyPublished,
  });

  test("returns empty results for empty or whitespace-only queries", () => {
    expect(search(index, "")).toEqual({ query: "", groups: [], flat: [], total: 0 });
    expect(search(index, "   \t\n  ")).toEqual({ query: "", groups: [], flat: [], total: 0 });
  });

  test("returns zero results cleanly when nothing matches", () => {
    expect(search(index, "quantum-banana")).toEqual({
      query: "quantum-banana",
      groups: [],
      flat: [],
      total: 0,
    });
  });

  test("rejects invalid perGroup values and unsupported index versions", () => {
    expect(() => search(index, "time", { perGroup: 0 })).toThrow(RangeError);
    expect(() => search(index, "time", { perGroup: -2 })).toThrow(RangeError);
    expect(() => search(index, "time", { perGroup: 1.5 })).toThrow(RangeError);

    const badVersion = { v: 2, items: [] } as unknown as SearchIndex;
    expect(() => search(badVersion, "time")).toThrow(/unsupported search index version/i);
  });
});

describe("search — ranking within a group", () => {
  test("ranks title starts with > word start > substring > tag > summary > date, then newer first", () => {
    const records: SearchRecord[] = [
      {
        kind: "timeline",
        title: "Model Audit",
        href: "/timeline#summary",
        date: "2026-10",
        summary: "Explores safety controls for LLMs",
      },
      {
        kind: "timeline",
        title: "Model Review",
        href: "/timeline#tag",
        date: "2026-10",
        tags: ["Safety"],
      },
      {
        kind: "timeline",
        title: "Unsafety Benchmark",
        href: "/timeline#substring",
        date: "2026-10",
      },
      {
        kind: "timeline",
        title: "LLM Safety Guardrail (Older)",
        href: "/timeline#word-older",
        date: "2025-04",
      },
      {
        kind: "timeline",
        title: "LLM Safety Guardrail (Newer)",
        href: "/timeline#word-newer",
        date: "2026-07",
      },
      {
        kind: "timeline",
        title: "Safety Eval Older",
        href: "/timeline#prefix-older",
        date: "2024-08",
      },
      {
        kind: "timeline",
        title: "Safety Eval Newer",
        href: "/timeline#prefix-newer",
        date: "2026-03",
      },
    ];

    const index = buildIndex(records, { isPublished: onlyPublished });
    const result = search(index, "safety", { perGroup: 10 });

    expect(result.flat.map((h) => h.href)).toEqual([
      "/timeline#prefix-newer", // rank 5, 2026-03
      "/timeline#prefix-older", // rank 5, 2024-08
      "/timeline#word-newer", // rank 4, 2026-07
      "/timeline#word-older", // rank 4, 2025-04
      "/timeline#substring", // rank 3
      "/timeline#tag", // rank 2
      "/timeline#summary", // rank 1
    ]);

    expect(result.flat.map((h) => h.rank)).toEqual([5, 5, 4, 4, 3, 2, 1]);
  });

  test("ranks multi-word full-phrase title prefix above scattered word starts", () => {
    const index = buildIndex(
      [
        {
          kind: "timeline",
          title: "AI Thailand Benchmark 2026",
          href: "/timeline#scattered",
          date: "2026-08",
        },
        {
          kind: "timeline",
          title: "AI Benchmark 2025",
          href: "/timeline#prefix",
          date: "2025-06",
        },
      ],
      { isPublished: onlyPublished },
    );

    const result = search(index, "ai benchmark");
    expect(result.flat.map((h) => h.href)).toEqual(["/timeline#prefix", "/timeline#scattered"]);
    expect(result.flat.map((h) => h.rank)).toEqual([5, 4]);
  });

  test("recognizes a later word-start match even if an earlier substring match exists", () => {
    const index = buildIndex(
      [
        { kind: "timeline", title: "Thailand Challenge", href: "/timeline#sub", date: "2026-09" },
        {
          kind: "timeline",
          title: "Thailand AI Challenge",
          href: "/timeline#word",
          date: "2025-01",
        },
      ],
      { isPublished: onlyPublished },
    );

    const result = search(index, "ai");
    expect(result.flat.map((h) => h.href)).toEqual(["/timeline#word", "/timeline#sub"]);
    expect(result.flat.map((h) => h.rank)).toEqual([4, 3]);
  });

  test("places undated records after dated records within the same rank tier", () => {
    const index = buildIndex(
      [
        { kind: "project", title: "Guardrail Undated", href: "/projects/undated" },
        { kind: "project", title: "Guardrail 2025", href: "/projects/2025", date: "2025" },
        { kind: "project", title: "Guardrail 2026", href: "/projects/2026", date: "2026-02" },
      ],
      { isPublished: onlyPublished },
    );

    const result = search(index, "guardrail");
    expect(result.flat.map((h) => h.href)).toEqual([
      "/projects/2026",
      "/projects/2025",
      "/projects/undated",
    ]);
  });

  test("matches date field at rank 0 below title/tag/summary matches", () => {
    const index = buildIndex(
      [
        { kind: "timeline", title: "Autumn Release", href: "/timeline#date-only", date: "2025-11" },
        { kind: "timeline", title: "Conference 2025", href: "/timeline#in-title", date: "2025-03" },
      ],
      { isPublished: onlyPublished },
    );

    const result = search(index, "2025");
    expect(result.flat.map((h) => h.href)).toEqual(["/timeline#in-title", "/timeline#date-only"]);
    expect(result.flat.map((h) => h.rank)).toEqual([4, 0]);
  });
});

describe("search — multi-word AND matching", () => {
  const index = buildIndex(
    [
      {
        kind: "timeline",
        title: "Multi-Stage Guardrails for Thai LLMs",
        href: "/timeline#guardrail",
        date: "2026-10",
        tags: ["Research", "AI"],
        summary: "Accepted at iSAI-NLP",
      },
      {
        kind: "timeline",
        title: "Thai Name Matching Hackathon",
        href: "/timeline#name-matching",
        date: "2023-06",
        tags: ["AI", "Hackathon"],
      },
    ],
    { isPublished: onlyPublished },
  );

  test("requires every query word to match, regardless of word order or field", () => {
    const titleBoth = search(index, "thai guardrails");
    expect(titleBoth.flat.map((h) => h.href)).toEqual(["/timeline#guardrail"]);

    // One word in title, one in tag, one in summary, one in date
    const crossField = search(index, "guardrails research isai-nlp 2026");
    expect(crossField.flat.map((h) => h.href)).toEqual(["/timeline#guardrail"]);

    // Missing one word excludes the record
    const missing = search(index, "thai guardrail hackathon");
    expect(missing.total).toBe(0);
  });

  test("deduplicates repeated query tokens without duplicating highlight ranges", () => {
    const hit = requireHit(search(index, "thai thai"));
    expect(extractHighlighted(hit.title, hit.highlights)).toEqual(["Thai"]);
  });
});

describe("search — Latin accents, punctuation, Thai, emoji, and highlight ranges", () => {
  test("matches Latin text case-insensitively and accent-insensitively (NFC and NFD)", () => {
    const nfdTitle = "Cafe\u0301 Re\u0301sume\u0301 Notes";
    const nfcTitle = "Café Naïve Parser";
    const index = buildIndex(
      [
        { kind: "post", title: nfdTitle, href: "/posts/nfd", date: "2026-02-01" },
        { kind: "post", title: nfcTitle, href: "/posts/nfc", date: "2026-03-01" },
      ],
      { isPublished: onlyPublished },
    );

    const byPlain = search(index, "CAFE");
    expect(byPlain.total).toBe(2);

    const nfcHit = requireHitByHref(byPlain, "/posts/nfc");
    expect(nfcHit.highlights).toEqual([{ start: 0, end: 4 }]);
    expect(extractHighlighted(nfcHit.title, nfcHit.highlights)).toEqual(["Café"]);

    // NFD "Cafe\u0301" must include the trailing combining acute accent (length 5).
    const nfdHit = requireHitByHref(byPlain, "/posts/nfd");
    expect(nfdHit.highlights).toEqual([{ start: 0, end: 5 }]);
    expect(extractHighlighted(nfdHit.title, nfdHit.highlights)).toEqual(["Cafe\u0301"]);

    // Query with accents matches plain or accented titles too.
    const byAccented = search(index, "résumé");
    const accentedHit = requireHit(byAccented);
    expect(accentedHit.href).toBe("/posts/nfd");
    expect(extractHighlighted(accentedHit.title, accentedHit.highlights)).toEqual([
      "Re\u0301sume\u0301",
    ]);
  });

  test("folds non-breaking hyphens, en-dashes, and typographic quotes", () => {
    const index = buildIndex(
      [
        {
          kind: "timeline",
          title: "Guardrails accepted at iSAI\u2011NLP",
          href: "/timeline#isai",
          date: "2026-10",
        },
        {
          kind: "timeline",
          title: "Summer Camp\u201925",
          href: "/timeline#camp",
          date: "2025-06",
        },
      ],
      { isPublished: onlyPublished },
    );

    const hyphenHit = requireHit(search(index, "isai-nlp"));
    expect(extractHighlighted(hyphenHit.title, hyphenHit.highlights)).toEqual(["iSAI\u2011NLP"]);

    const quoteHit = requireHit(search(index, "camp'25"));
    expect(extractHighlighted(quoteHit.title, quoteHit.highlights)).toEqual(["Camp\u201925"]);
  });

  test("supports unspaced Thai substring matching and preserves Thai vowels and tone marks", () => {
    const index = buildIndex(
      [
        {
          kind: "post",
          title: "ระบบความปลอดภัยภาษาไทย",
          href: "/posts/thai-safety",
          date: "2026-08-01",
        },
        {
          kind: "post",
          title: "การวิเคราะห์ค่าใช้จ่าย",
          href: "/posts/thai-cost",
          date: "2026-07-01",
        },
        {
          kind: "post",
          title: "คู่มือการค้าออนไลน์",
          href: "/posts/thai-trade",
          date: "2026-06-01",
        },
      ],
      { isPublished: onlyPublished },
    );

    // Mid-phrase Thai substring match without spaces
    const safetyHit = requireHit(search(index, "ความปลอดภัย"));
    expect(extractHighlighted(safetyHit.title, safetyHit.highlights)).toEqual(["ความปลอดภัย"]);

    // Tone marks are preserved: "ค่า" matches "ค่าใช้จ่าย" but NOT "ค้าออนไลน์"
    const toneMatch = search(index, "ค่า");
    expect(toneMatch.flat.map((h) => h.href)).toEqual(["/posts/thai-cost"]);
    const toneHit = requireHit(toneMatch);
    expect(extractHighlighted(toneHit.title, toneHit.highlights)).toEqual(["ค่า"]);
    expect(normalizeText("ค่า")).not.toBe(normalizeText("ค้า"));
  });

  test("keeps Thai combining vowel/tone clusters intact when highlighting partial prefixes", () => {
    const index = buildIndex(
      [{ kind: "post", title: "การกินข้าว", href: "/posts/eat", date: "2026-05-01" }],
      { isPublished: onlyPublished },
    );

    // Searching "ก" in "กิน" must not split base consonant from combining vowel "ิ".
    const hit = requireHit(search(index, "ก"));
    expect(extractHighlighted(hit.title, hit.highlights)).toEqual(["ก", "กิ"]);
  });

  test("handles mixed Thai and English text, emoji surrogate pairs, and overlapping highlights", () => {
    const index = buildIndex(
      [
        {
          kind: "post",
          title: "พัฒนา LLM ภาษาไทย (Thai Guardrail)",
          href: "/posts/mixed",
          date: "2026-09-01",
        },
        {
          kind: "timeline",
          title: "Camp 💩 Hackathon",
          href: "/timeline#emoji",
          date: "2024-06",
        },
        {
          kind: "timeline",
          title: "Thai AI Benchmark",
          href: "/timeline#overlap",
          date: "2026-04",
        },
      ],
      { isPublished: onlyPublished },
    );

    // Mixed Thai + English multi-word
    const mixedHit = requireHit(search(index, "llm ภาษาไทย"));
    expect(extractHighlighted(mixedHit.title, mixedHit.highlights)).toEqual(["LLM", "ภาษาไทย"]);

    // Emoji surrogate pair before matched word doesn't shift UTF-16 highlight indices
    const afterEmojiHit = requireHit(search(index, "hackathon"));
    expect(extractHighlighted(afterEmojiHit.title, afterEmojiHit.highlights)).toEqual([
      "Hackathon",
    ]);

    // Emoji itself can be searched and highlighted cleanly
    const emojiHit = requireHit(search(index, "💩"));
    expect(extractHighlighted(emojiHit.title, emojiHit.highlights)).toEqual(["💩"]);

    // Overlapping tokens ("thai" covers [0,4), "ai" covers [2,4) and [5,7)) merge cleanly
    const overlapHit = requireHit(search(index, "thai ai"));
    expect(overlapHit.highlights).toEqual([
      { start: 0, end: 4 },
      { start: 5, end: 7 },
    ]);
    expect(extractHighlighted(overlapHit.title, overlapHit.highlights)).toEqual(["Thai", "AI"]);
  });

  test("returns empty highlights when the match is only in tags or summary", () => {
    const index = buildIndex(
      [
        {
          kind: "project",
          title: "Packet Viewer",
          href: "/projects/pkt",
          tags: ["Cybersecurity"],
          summary: "Network capture inspector",
        },
      ],
      { isPublished: onlyPublished },
    );

    const hit = requireHit(search(index, "cyber"));
    expect(hit.highlights).toEqual([]);
    expect(splitHighlightSegments("Packet Viewer", hit.highlights)).toEqual([
      { text: "Packet Viewer", matched: false },
    ]);
  });

  test("splitHighlightSegments reconstructs the exact original title", () => {
    const title = "พัฒนา LLM ภาษาไทย (Thai Guardrail)";
    const ranges: HighlightRange[] = [
      { start: 6, end: 9 },
      { start: 10, end: 17 },
    ];
    const segments = splitHighlightSegments(title, ranges);

    expect(segments).toEqual([
      { text: "พัฒนา ", matched: false },
      { text: "LLM", matched: true },
      { text: " ", matched: false },
      { text: "ภาษาไทย", matched: true },
      { text: " (Thai Guardrail)", matched: false },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(title);
  });
});
