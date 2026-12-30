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
  const home = `${site}/`;
  const all = `${site}/projects?scope=all`;
  const note = `${site}/notes/lab`;
  const journal = `${site}/journal?scope=all`;

  test("goes back to the row that was clicked, with the filters it had", () => {
    expect(returnLink(origin, here, from, all)).toEqual({ label: "← Timeline", href: `${from}#2026-x` });
  });
  test("names Home, and says Back for another detail page", () => {
    expect(returnLink({ detail: here, from: home, anchor: "projects" }, here, home, all)).toEqual({
      label: "← Home",
      href: `${home}#projects`,
    });
    const post = `${site}/posts/y`;
    expect(returnLink({ detail: here, from: post, anchor: "" }, here, post, all)).toEqual({
      label: "← Back",
      href: post,
    });
  });
  test("a new tab has no saved click, so the referrer decides", () => {
    expect(returnLink(undefined, note, home, journal)).toEqual({ label: "← Home", href: `${home}#work-lab` });
    expect(returnLink(undefined, here, home, all)).toEqual({ label: "← Home", href: `${home}#projects` });
    expect(returnLink(undefined, `${site}/timeline/x`, from, `${site}/timeline#x`)).toEqual({
      label: "← Timeline",
      href: `${from}#x`,
    });
    expect(returnLink(undefined, note, `${site}/journal?tag=Work`, journal)).toEqual({
      label: "← Journal · Work",
      href: `${site}/journal?tag=Work`,
    });
  });
  test("coming back from a page opened here keeps the first way back", () => {
    const post = `${site}/posts/y`;
    const first = { detail: here, from: home, anchor: "projects", via: post };
    expect(returnLink(first, here, post, all)).toEqual({ label: "← Home", href: `${home}#projects` });
  });
  test("an unfiltered list of its own keeps the default link", () => {
    expect(returnLink(undefined, note, `${site}/journal`, journal)).toBeUndefined();
    expect(returnLink(undefined, note, `${site}/journal?sort=oldest`, journal)).toEqual({
      href: `${site}/journal?sort=oldest`,
    });
  });
  test("keeps the default link for search, bookmarks and other sites", () => {
    expect(returnLink({ detail: note, from: "", anchor: "" }, note, home, journal)).toBeUndefined();
    expect(returnLink(undefined, here, "", all)).toBeUndefined();
    expect(returnLink(origin, here, "", all)).toBeUndefined();
    expect(returnLink(origin, here, `${site}/about`, all)).toBeUndefined();
    expect(returnLink(undefined, here, "https://other.example/", all)).toBeUndefined();
  });
});
