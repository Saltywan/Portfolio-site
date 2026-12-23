import { expect, test } from "bun:test";
import {
  collectionGroups,
  compareMonths,
  matchesTags,
  readTags,
  tagCounts,
  toggleTag,
  writeTags,
} from "./filters";

const groups = collectionGroups(["AI", "Malware", "Work", "Hobby"]);
const rows = [
  ["AI", "Work"],
  ["Malware", "Work"],
  ["AI", "Hobby"],
];

test("match any topic but require a selected context too", () => {
  expect(rows.filter((row) => matchesTags(row, ["AI", "Malware", "Work"], groups))).toEqual(rows.slice(0, 2));
  expect(matchesTags([], [], groups)).toBe(true);
  expect(toggleTag(["AI", "Work"], "AI")).toEqual(["Work"]);
  expect(toggleTag(["AI"], "Work")).toEqual(["AI", "Work"]);
});
test("each count respects selections from the other group", () => {
  const counts = tagCounts(rows, ["AI", "Work"], groups);
  expect(Object.fromEntries(counts)).toEqual({ AI: 1, Malware: 1, Work: 1, Hobby: 1 });
  expect(tagCounts(rows, ["Malware"], groups).get("Hobby")).toBe(0);
});
test("links keep other parameters and discard duplicate or unknown tags", () => {
  const params = new URLSearchParams("tag=AI&tag=AI&tag=Unknown&sort=oldest");
  expect(readTags(params, ["AI"])).toEqual(["AI"]);
  writeTags(params, ["Work", "AI"]);
  expect(params.toString()).toBe("sort=oldest&tag=Work&tag=AI");
});
test("equal months keep editorial order and undated cards stay last", () => {
  for (const oldest of [true, false]) {
    expect(compareMonths(undefined, "2024-01", oldest)).toBeGreaterThan(0);
    expect(compareMonths("2024-01", "2024-01", oldest)).toBe(0);
    expect(compareMonths("2024-01", "2025-10", oldest) < 0).toBe(oldest);
  }
});
