import { describe, expect, test } from "bun:test";
import {
  entryDestinations,
  isExternalHref,
  isPlaceholder,
  orderProjects,
  projectExternalLinks,
  projectFilterTags,
  projectHref,
  shotPlaceholder,
  type ProjectLike,
} from "./projects";

const project = (id: string, data: Partial<ProjectLike["data"]> = {}, body?: string): ProjectLike => ({
  id,
  body,
  data: { name: id, tags: [], backlog: false, ...data },
});

describe("projectHref", () => {
  test("a project with a body links to its own page", () => {
    expect(projectHref(project("a", { url: "https://example.com" }, "## Hi"))).toBe("/projects/a");
  });
  test("a summary-only project still has a local page", () => {
    expect(projectHref(project("b", { url: "https://example.com" }, "  \n"))).toBe("/projects/b");
    expect(projectHref(project("c"))).toBe("/projects/c");
  });
  test("external links are told apart", () => {
    expect(isExternalHref("https://github.com/x")).toBe(true);
    expect(isExternalHref("/projects/a")).toBe(false);
  });
});

describe("orderProjects", () => {
  test("featured first by number, then the rest in order; backlog apart", () => {
    const { main, backlog } = orderProjects([
      project("z"),
      project("two", { featured: 2 }),
      project("old", { backlog: true }),
      project("one", { featured: 1 }),
      project("y"),
    ]);
    expect(main.map((p) => p.id)).toEqual(["one", "two", "z", "y"]);
    expect(backlog.map((p) => p.id)).toEqual(["old"]);
  });
});

describe("filter", () => {
  test("chips follow the board order and only show used tags", () => {
    const tags = projectFilterTags([
      project("a", { tags: ["AI", "Hobby"] }),
      project("b", { tags: ["Competition", "Hackathon"] }),
    ]);
    expect(tags).toEqual(["Hobby", "AI", "Hackathon", "Competition"]);
  });
});

describe("placeholders", () => {
  test("bracketed text is a placeholder", () => {
    expect(isPlaceholder("[Project name]")).toBe(true);
    expect(isPlaceholder("jpext")).toBe(false);
    expect(shotPlaceholder("[Project name]")).toBe("[Project screenshot]");
    expect(shotPlaceholder("Peer")).toBe("[Peer screenshot]");
  });
});

describe("projectExternalLinks", () => {
  test("labels GitHub urls as Repo and other external urls as Website", () => {
    expect(projectExternalLinks({ data: { url: "https://github.com/example/repo", links: [] } })).toEqual([
      { label: "Repo", href: "https://github.com/example/repo" },
    ]);
    expect(projectExternalLinks({ data: { url: "https://example.com/demo", links: [] } })).toEqual([
      { label: "Website", href: "https://example.com/demo" },
    ]);
  });
  test("keeps named external links, deduplicates by href, and ignores non-external links", () => {
    const repo = "https://github.com/example/repo";
    expect(
      projectExternalLinks({
        data: {
          url: repo,
          links: [
            { label: "Internal", href: "/notes/example" },
            { label: "Source", href: repo },
            { label: "Demo", href: "https://example.com/demo" },
            { label: "Duplicate", href: "https://example.com/demo" },
          ],
        },
      }),
    ).toEqual([
      { label: "Source", href: repo },
      { label: "Demo", href: "https://example.com/demo" },
    ]);
  });
});

describe("Timeline destinations", () => {
  test("only real destinations create links", () => {
    expect(entryDestinations(undefined, undefined, undefined)).toEqual([]);
    expect(entryDestinations(undefined, undefined, "https://example.com/paper")).toEqual([
      { label: "Paper", href: "https://example.com/paper" },
    ]);
    expect(entryDestinations(undefined, "example", undefined)).toEqual([
      { label: "Work note", href: "/notes/example" },
    ]);
  });
  test("project precedes the repo and repeated links only appear once", () => {
    const url = "https://github.com/example/project";
    const repo = { label: "Repo", href: url };
    for (const links of [[], [repo]]) {
      expect(entryDestinations({ id: "example", data: { url, links } }, undefined, undefined)).toEqual([
        { label: "Project", href: "/projects/example" },
        repo,
      ]);
    }
  });
  test("an entry's own page comes first", () => {
    expect(entryDestinations(undefined, undefined, "https://example.com/paper", [], "2026-example")).toEqual([
      { label: "Details", href: "/timeline/2026-example" },
      { label: "Paper", href: "https://example.com/paper" },
    ]);
  });
  test("an entry's own links work alone, come after the project, and never repeat", () => {
    const article = { label: "Article", href: "https://example.com/news" };
    expect(entryDestinations(undefined, undefined, undefined, [article])).toEqual([article]);
    const url = "https://github.com/example/project";
    const repo = { label: "Repo", href: url };
    expect(
      entryDestinations({ id: "example", data: { url, links: [] } }, undefined, undefined, [article, repo]),
    ).toEqual([{ label: "Project", href: "/projects/example" }, repo, article]);
  });
});
