import { describe, expect, test } from "bun:test";
import {
  buildJournalList,
  formatPostDate,
  isLongPost,
  isPlaceholder,
  journalTags,
  readingMinutes,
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
});
