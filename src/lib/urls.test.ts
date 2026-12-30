import { describe, expect, test } from "bun:test";
import { canonicalPath } from "./urls";

describe("canonicalPath", () => {
  test("drops .html, /index and trailing slashes", () => {
    expect(canonicalPath("/timeline.html")).toBe("/timeline");
    expect(canonicalPath("/index.html")).toBe("/");
    expect(canonicalPath("/")).toBe("/");
    expect(canonicalPath("/timeline/")).toBe("/timeline");
    expect(canonicalPath("/projects/index.html")).toBe("/projects");
    expect(canonicalPath("/posts/thai-guardrails.html")).toBe("/posts/thai-guardrails");
  });
});
