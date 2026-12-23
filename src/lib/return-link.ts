// Where a detail page's back link should go: the page the reader actually came from.

/** Saved when a link to a detail page is clicked. */
export interface Origin {
  /** The detail page that was opened. */
  readonly detail: string;
  /** The page it was opened from, without its hash. Empty for search and "Next project". */
  readonly from: string;
  /** The row or section that was clicked. Empty when there is none. */
  readonly anchor: string;
  /** A page opened from this one that the reader has since come back from. */
  readonly via?: string;
}

const LISTS: Readonly<Record<string, string>> = {
  "/": "Home",
  "/timeline": "Timeline",
  "/projects": "Projects",
  "/journal": "Journal",
};

const trim = (pathname: string): string => pathname.replace(/(?<=.)\/$/, "");

/** One saved origin per detail page, so stepping to the next page and back keeps the first. */
export function originKey(detail: string): string {
  return "wan-origin:" + detail;
}

/** Projects, Timeline entries, posts and notes. Their list pages are not detail pages. */
export function isDetailPath(pathname: string): boolean {
  return /^\/(?:projects|timeline|posts|notes)\/[^/]+\/?$/.test(pathname);
}

/** The id of a work note's row on Home. */
export function workRowId(note: string): string {
  return "work-" + note;
}

/** The id of a paper's row on Home. */
export function researchRowId(entry: string): string {
  return "research-" + entry;
}

/** The place on Home that links to a detail page, for when the click itself wasn't saved. */
function homeAnchor(pathname: string): string {
  const [, kind, id] = trim(pathname).split("/");
  if (kind === "notes" && id) return workRowId(id);
  return kind === "projects" ? "projects" : "";
}

/** "Projects · Competition" for a filtered list. Undefined when nothing is filtered. */
function filteredName(list: URL): string | undefined {
  const scope = list.searchParams.get("scope");
  const labels = list.searchParams.getAll("tag");
  if (scope && scope !== "all") labels.unshift(scope.charAt(0).toUpperCase() + scope.slice(1));
  return labels.length ? `${LISTS[trim(list.pathname)]} · ${labels.join(", ")}` : undefined;
}

/**
 * The link back, or undefined to keep the page's default link (a bookmark, a search result).
 * A page opened in a new tab has no saved click, so there the referrer names the list.
 */
export function returnLink(
  origin: Origin | undefined,
  here: string,
  referrer: string,
  defaultHref: string,
): { label?: string; href: string } | undefined {
  if (!referrer || new URL(referrer).origin !== new URL(here).origin) return undefined;
  const saved = origin?.detail === here ? origin : undefined;
  if (saved && !saved.from) return undefined;
  const clicked = saved && (saved.from === referrer || saved.via === referrer) ? saved : undefined;

  const from = new URL(clicked?.from ?? referrer);
  const path = trim(from.pathname);
  const name = LISTS[path];
  if (!name) return clicked && { label: "← Back", href: clicked.from };

  const fallback = new URL(defaultHref);
  const ownList = path === trim(fallback.pathname);
  if (path === "/projects" || path === "/journal") {
    // These lists restore their own scroll position (collection-filters.ts).
    const filtered = filteredName(from);
    if (filtered) return { label: `← ${filtered}`, href: from.href };
    if (ownList) return from.searchParams.has("sort") ? { href: from.href } : undefined;
    return { label: `← ${name}`, href: from.href };
  }
  const anchor =
    clicked?.anchor ||
    (ownList ? fallback.hash.slice(1) : path === "/" ? homeAnchor(new URL(here).pathname) : "");
  return { label: `← ${name}`, href: from.href + (anchor ? `#${anchor}` : "") };
}
