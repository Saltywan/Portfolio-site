// Where a detail page's back link should go: the page the reader actually came from.

/** Saved when a link to a detail page is clicked. */
export interface Origin {
  /** The detail page that was opened. */
  readonly detail: string;
  /** The page it was opened from, without its hash. */
  readonly from: string;
  /** The row or section that was clicked. Empty when there is none. */
  readonly anchor: string;
}

const PAGE_NAMES: Readonly<Record<string, string>> = { "/": "Home", "/timeline": "Timeline" };

/** One saved origin per detail page, so stepping to the next page and back keeps the first. */
export function originKey(detail: string): string {
  return "wan-origin:" + detail;
}

/** Projects, Timeline entries, posts and notes. Their list pages are not detail pages. */
export function isDetailPath(pathname: string): boolean {
  return /^\/(?:projects|timeline|posts|notes)\/[^/]+\/?$/.test(pathname);
}

/**
 * The link back, or undefined when the reader didn't come here through that click
 * (a bookmark, a reload in another tab, a search result), which keeps the default link.
 */
export function returnLink(
  origin: Origin | undefined,
  here: string,
  referrer: string,
): { label: string; href: string } | undefined {
  if (!origin || origin.detail !== here || origin.from !== referrer) return undefined;
  const from = new URL(origin.from);
  if (from.origin !== new URL(here).origin) return undefined;
  const name = PAGE_NAMES[from.pathname.replace(/(?<=.)\/$/, "")];
  return { label: `← ${name ?? "Back"}`, href: origin.from + (origin.anchor ? `#${origin.anchor}` : "") };
}
