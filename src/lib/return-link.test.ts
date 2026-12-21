import { describe, expect, test } from "bun:test";
import { isDetailPath, returnLink } from "./return-link";

const site = "https://example.com";
const here = `${site}/projects/x`;
const from = `${site}/timeline?scope=all`;
const origin = { detail: here, from, anchor: "2026-x" };

describe("isDetailPath", () => {
  test("only single projects, Timeline entries, posts and notes", () => {
    for (const path of ["/projects/x", "/timeline/2026-x", "/posts/x/", "/notes/x"])
      expect(isDetailPath(path)).toBe(true);
    for (const path of ["/", "/projects", "/projects/", "/timeline", "/journal"])
      expect(isDetailPath(path)).toBe(false);
  });
});

describe("returnLink", () => {
  test("goes back to the row that was clicked, with the filters it had", () => {
    expect(returnLink(origin, here, from)).toEqual({ label: "← Timeline", href: `${from}#2026-x` });
  });
  test("names Home, and says Back for other pages", () => {
    const home = `${site}/`;
    expect(returnLink({ detail: here, from: home, anchor: "projects" }, here, home)).toEqual({
      label: "← Home",
      href: `${home}#projects`,
    });
    const post = `${site}/posts/y`;
    expect(returnLink({ detail: here, from: post, anchor: "" }, here, post)).toEqual({
      label: "← Back",
      href: post,
    });
  });
  test("keeps the default link when the reader came some other way", () => {
    expect(returnLink(undefined, here, from)).toBeUndefined();
    expect(returnLink(origin, `${site}/projects/other`, from)).toBeUndefined();
    expect(returnLink(origin, here, "")).toBeUndefined();
    expect(returnLink(origin, here, `${site}/about`)).toBeUndefined();
    const elsewhere = "https://other.example/";
    expect(returnLink({ ...origin, from: elsewhere }, here, elsewhere)).toBeUndefined();
  });
});
