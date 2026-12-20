// Projects: ordering, link targets and the tag filter (Projects page, project pages).

/** The filter chips on /projects, in the board's order. Only tags some project uses are shown. */
export const PROJECT_TAG_ORDER = ["Hobby", "Vibe", "AI", "Hackathon", "Uni", "Work", "Before uni"] as const;

export interface ProjectLike {
  readonly id: string;
  readonly body?: string | undefined;
  readonly data: {
    readonly name: string;
    readonly tags: readonly string[];
    readonly url?: string | undefined;
    readonly featured?: number | undefined;
    readonly backlog: boolean;
  };
}

/** Every published project has a detail page, even with only a summary. */
export function projectHref(project: Pick<ProjectLike, "id">): string {
  return `/projects/${project.id}`;
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}

type Destination = { label: string; href: string };

/** The first destination gets the row hit area. The rest keep their own links. */
export function entryDestinations(
  project: { id: string; data: { url?: string | undefined; links: readonly Destination[] } } | undefined,
  noteId: string | undefined,
  paperUrl: string | undefined,
): Destination[] {
  const links: Destination[] = [];
  if (project) links.push({ label: "Project", href: projectHref(project) });
  if (noteId) links.push({ label: "Work note", href: `/notes/${noteId}` });
  if (paperUrl && isExternalHref(paperUrl)) links.push({ label: "Paper", href: paperUrl });
  if (project) {
    for (const link of project.data.links) {
      if (
        (isExternalHref(link.href) || link.href.startsWith("/")) &&
        !links.some((l) => l.href === link.href)
      )
        links.push(link);
    }
    const url = project.data.url;
    if (url && isExternalHref(url) && !links.some((l) => l.href === url)) {
      links.push({ label: new URL(url).hostname === "github.com" ? "Repo" : "Website", href: url });
    }
  }
  return links;
}

/**
 * Splits projects into the main grid and the Backlog. The main grid lists featured
 * projects by their `featured` number, then the rest in their original order.
 */
export function orderProjects<T extends ProjectLike>(projects: readonly T[]): { main: T[]; backlog: T[] } {
  const backlog = projects.filter((p) => p.data.backlog);
  const active = projects.filter((p) => !p.data.backlog);
  const featured = active
    .filter((p) => p.data.featured !== undefined)
    .sort((a, b) => (a.data.featured ?? 0) - (b.data.featured ?? 0));
  const rest = active.filter((p) => p.data.featured === undefined);
  return { main: [...featured, ...rest], backlog };
}

/** The chips to show: the board's tags, in its order, that at least one project uses. */
export function projectFilterTags(projects: readonly ProjectLike[]): string[] {
  const used = new Set(projects.flatMap((p) => p.data.tags));
  const ordered = PROJECT_TAG_ORDER.filter((tag) => used.delete(tag));
  return [...ordered, ...[...used].sort()];
}

export function matchesProjectTag(tags: readonly string[], tag: string | null): boolean {
  return tag === null || tags.includes(tag);
}

/** Live-region text for the filter, such as "3 projects tagged AI". */
export function formatProjectAnnouncement(count: number, tag: string | null): string {
  if (tag === null) return "";
  if (count === 0) return `No projects tagged ${tag}`;
  return `${count} ${count === 1 ? "project" : "projects"} tagged ${tag}`;
}

/** Text the owner still has to write is kept in [square brackets]. */
export function isPlaceholder(text: string): boolean {
  return /^\[.*\]$/.test(text.trim());
}

/** The 16:9 image slot's placeholder label until a real screenshot exists. */
export function shotPlaceholder(name: string): string {
  return isPlaceholder(name) ? "[Project screenshot]" : `[${name} screenshot]`;
}
