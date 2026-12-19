import { describe, expect, test } from "bun:test";
import {
  EMPTY_JOURNAL_FILTER,
  buildJournalList,
  formatJournalAnnouncement,
  formatPostDate,
  isLongPost,
  isPlaceholder,
  journalBackLabel,
  journalTags,
  matchesJournalFilter,
  parseJournalFilter,
  readingMinutes,
  setJournalScope,
  tagsInScope,
  toggleJournalTag,
} from "./journal";

const post = (id: string, date: string, tags: string[] = []) => ({
  id,
  data: { title: `Post ${id}`, date: new Date(date), tags },
});
const note = (id: string, start: string, end?: string, tags: string[] = []) => ({
  id,
  data: { company: `Co ${id}`, start, end, tags },
});

describe("buildJournalList", () => {
  test("merges posts and notes newest first, notes by end month", () => {
    const list = buildJournalList(
      [post("a", "2026-11-15"), post("b", "2025-01-02")],
      [note("x", "2026-06", "2026-07"), note("y", "2025-09")],
    );
    expect(list.map((item) => item.id)).toEqual(["a", "x", "y", "b"]);
    expect(list[1]).toMatchObject({ kind: "note", title: "Co x", href: "/notes/x", month: "2026-07" });
    expect(list[0]).toMatchObject({ kind: "post", href: "/posts/a", month: "2026-11" });
  });

  test("on the same month a post comes before a note", () => {
    const list = buildJournalList([post("a", "2026-07-01")], [note("x", "2026-06", "2026-07")]);
    expect(list.map((item) => item.kind)).toEqual(["post", "note"]);
  });

  test("throws on a malformed note month", () => {
    expect(() => buildJournalList([], [note("x", "2026-13")])).toThrow();
  });
});

describe("post helpers", () => {
  test("formatPostDate uses the UTC month", () => {
    expect(formatPostDate(new Date("2026-11-15"))).toBe("Nov 2026");
    expect(formatPostDate(new Date("2026-01-01"))).toBe("Jan 2026");
  });

  test("readingMinutes is at least 1 and grows with the word count", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("## Heading\n\n*[short]*")).toBe(1);
    expect(readingMinutes(Array.from({ length: 1000 }, () => "word").join(" "))).toBe(5);
  });

  test("isLongPost needs four h2 sections", () => {
    const h = (depth: number) => ({ depth });
    expect(isLongPost([h(2), h(2), h(2)])).toBe(false);
    expect(isLongPost([h(2), h(2), h(3), h(2), h(3)])).toBe(false);
    expect(isLongPost([h(2), h(2), h(2), h(2)])).toBe(true);
  });

  test("isPlaceholder spots bracketed owner text", () => {
    expect(isPlaceholder("[A malware analysis post]")).toBe(true);
    expect(isPlaceholder("LINE MAN Wongnai")).toBe(false);
    expect(isPlaceholder("[Draft] notes")).toBe(false);
  });
});

describe("journal filter", () => {
  const items = buildJournalList(
    [post("a", "2026-11-15", ["AI", "Hackathon"]), post("b", "2026-09-15", ["Malware"])],
    [note("x", "2026-06", "2026-07", ["Work", "AI"]), note("y", "2023-04", "2023-07", ["Work"])],
  );

  test("tags are ordered by use, then oldest first", () => {
    expect(journalTags(items)).toEqual(["Work", "AI", "Malware", "Hackathon"]);
  });

  test("tags in scope follow the scope", () => {
    expect([...tagsInScope(items, "notes")].sort()).toEqual(["AI", "Work"]);
    expect(tagsInScope(items, "posts").has("Work")).toBe(false);
  });

  test("scope and tag both filter", () => {
    const shown = (state: Parameters<typeof matchesJournalFilter>[1]) =>
      items.filter((item) => matchesJournalFilter(item, state)).map((item) => item.id);
    expect(shown(EMPTY_JOURNAL_FILTER)).toEqual(["a", "b", "x", "y"]);
    expect(shown({ scope: "posts", tag: null })).toEqual(["a", "b"]);
    expect(shown({ scope: "all", tag: "AI" })).toEqual(["a", "x"]);
    expect(shown({ scope: "notes", tag: "AI" })).toEqual(["x"]);
  });

  test("one tag at a time, and a new scope clears it", () => {
    const on = toggleJournalTag(EMPTY_JOURNAL_FILTER, "AI");
    expect(on.tag).toBe("AI");
    expect(toggleJournalTag(on, "AI").tag).toBeNull();
    expect(toggleJournalTag(on, "Work").tag).toBe("Work");
    expect(setJournalScope(on, "notes")).toEqual({ scope: "notes", tag: null });
    expect(setJournalScope(on, "all")).toBe(on);
  });

  test("announcement and back label", () => {
    expect(formatJournalAnnouncement(1, null)).toBe("1 entry");
    expect(formatJournalAnnouncement(3, "Work")).toBe("3 entries tagged Work");
    expect(journalBackLabel(EMPTY_JOURNAL_FILTER)).toBe("← Journal");
    expect(journalBackLabel({ scope: "all", tag: "Work" })).toBe("← Journal · Work");
    expect(journalBackLabel({ scope: "posts", tag: "AI" })).toBe("← Journal · Posts, AI");
  });

  test("parseJournalFilter falls back on bad input", () => {
    expect(parseJournalFilter(null)).toEqual(EMPTY_JOURNAL_FILTER);
    expect(parseJournalFilter({ scope: "nope", tag: 3 })).toEqual(EMPTY_JOURNAL_FILTER);
    expect(parseJournalFilter({ scope: "notes", tag: "AI" })).toEqual({ scope: "notes", tag: "AI" });
  });
});
