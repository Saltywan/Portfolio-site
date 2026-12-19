import { describe, expect, test } from "bun:test";
import { filterPublished, isPublished, parseShowDraftsEnv } from "./publish.ts";

describe("isPublished", () => {
  test("includes non-draft items by default", () => {
    expect(isPublished({})).toBe(true);
    expect(isPublished({ draft: false })).toBe(true);
    expect(isPublished({ draft: undefined })).toBe(true);
    expect(isPublished({ data: {} })).toBe(true);
    expect(isPublished({ data: { draft: false } })).toBe(true);
  });

  test("excludes drafts by default and when showDrafts is false", () => {
    expect(isPublished({ draft: true })).toBe(false);
    expect(isPublished({ draft: true }, {})).toBe(false);
    expect(isPublished({ draft: true }, { showDrafts: false })).toBe(false);
    expect(isPublished({ data: { draft: true } })).toBe(false);
    expect(
      isPublished({ data: { draft: true } }, { showDrafts: false }),
    ).toBe(false);
  });

  test("includes drafts only when showDrafts is explicitly true", () => {
    expect(isPublished({ draft: true }, { showDrafts: true })).toBe(true);
    expect(isPublished({ data: { draft: true } }, { showDrafts: true })).toBe(
      true,
    );
    expect(isPublished({ draft: false }, { showDrafts: true })).toBe(true);
  });
});

describe("filterPublished", () => {
  test("filters plain items and preserves item types", () => {
    const items = [
      { id: "a", draft: false },
      { id: "b", draft: true },
      { id: "c" },
    ];

    expect(filterPublished(items).map((item) => item.id)).toEqual(["a", "c"]);
    expect(
      filterPublished(items, { showDrafts: false }).map((item) => item.id),
    ).toEqual(["a", "c"]);
    expect(
      filterPublished(items, { showDrafts: true }).map((item) => item.id),
    ).toEqual(["a", "b", "c"]);
  });

  test("filters Astro-shaped collection entries", () => {
    const entries = [
      { id: "post-1", data: { title: "Published", draft: false } },
      { id: "post-2", data: { title: "Draft", draft: true } },
      { id: "post-3", data: { title: "Default" } },
    ];

    expect(filterPublished(entries).map((entry) => entry.id)).toEqual([
      "post-1",
      "post-3",
    ]);
    expect(
      filterPublished(entries, { showDrafts: true }).map((entry) => entry.id),
    ).toEqual(["post-1", "post-2", "post-3"]);
  });
});

describe("parseShowDraftsEnv", () => {
  test("only enables drafts for exact true values", () => {
    expect(parseShowDraftsEnv(true)).toBe(true);
    expect(parseShowDraftsEnv("true")).toBe(true);

    expect(parseShowDraftsEnv(false)).toBe(false);
    expect(parseShowDraftsEnv("false")).toBe(false);
    expect(parseShowDraftsEnv("TRUE")).toBe(false);
    expect(parseShowDraftsEnv("1")).toBe(false);
    expect(parseShowDraftsEnv("yes")).toBe(false);
    expect(parseShowDraftsEnv("")).toBe(false);
    expect(parseShowDraftsEnv(undefined)).toBe(false);
  });
});
