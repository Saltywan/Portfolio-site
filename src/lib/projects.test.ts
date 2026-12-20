import { describe, expect, test } from "bun:test";
import {
  entryDestinations,
  formatProjectAnnouncement,
  isExternalHref,
  isPlaceholder,
  matchesProjectTag,
  orderProjects,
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
  test("matching and the announcement", () => {
    expect(matchesProjectTag(["AI"], null)).toBe(true);
    expect(matchesProjectTag(["AI"], "Vibe")).toBe(false);
    expect(formatProjectAnnouncement(3, "AI")).toBe("3 projects tagged AI");
    expect(formatProjectAnnouncement(1, "Vibe")).toBe("1 project tagged Vibe");
    expect(formatProjectAnnouncement(0, "Uni")).toBe("No projects tagged Uni");
    expect(formatProjectAnnouncement(4, null)).toBe("");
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
});
