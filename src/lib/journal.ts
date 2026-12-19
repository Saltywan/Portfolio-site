// Journal: the merged list of posts and work notes, its filter, and post reading helpers.
// Pure functions (no DOM, no astro:* imports) so bun test can run them.

import { formatEntryDate, isValidYearMonth, type YearMonth } from "./timeline";

type JournalKind = "post" | "note";

export const JOURNAL_SCOPES = ["all", "posts", "notes"] as const;
export type JournalScope = (typeof JOURNAL_SCOPES)[number];

export const SCOPE_LABELS: Readonly<Record<JournalScope, string>> = {
  all: "All",
  posts: "Posts",
  notes: "Notes",
};

/** Posts with at least this many h2 sections get the folded Contents list (PAGES.md "Post"). */
const LONG_POST_MIN_SECTIONS = 4;

/** Reading speed for the "N min read" line. */
const WORDS_PER_MINUTE = 200;

export interface JournalItem {
  readonly kind: JournalKind;
  readonly id: string;
  readonly title: string;
  readonly href: string;
  /** The month the row sorts and shows by. */
  readonly month: YearMonth;
  readonly tags: readonly string[];
}

export interface PostLike {
  readonly id: string;
  readonly data: { readonly title: string; readonly date: Date; readonly tags: readonly string[] };
}

export interface NoteLike {
  readonly id: string;
  readonly data: {
    readonly company: string;
    readonly start: string;
    readonly end?: string | undefined;
    readonly tags: readonly string[];
  };
}

export interface JournalFilterState {
  readonly scope: JournalScope;
  readonly tag: string | null;
}

export const EMPTY_JOURNAL_FILTER: JournalFilterState = { scope: "all", tag: null };

function toYearMonth(value: string, where: string): YearMonth {
  if (!isValidYearMonth(value)) throw new Error(`${where}: "${value}" is not a YYYY-MM month`);
  return value;
}

/** The UTC month of a date-only frontmatter value (`2026-11-15` is parsed as UTC midnight). */
function dateToYearMonth(date: Date): YearMonth {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return toYearMonth(`${date.getUTCFullYear()}-${month}`, "date");
}

/** "Nov 2026" for a post's date. */
export function formatPostDate(date: Date): string {
  return formatEntryDate(dateToYearMonth(date));
}

/**
 * Posts and notes in one list, newest first. Posts sort by their date, notes by their end
 * month (else the start). On the same month, posts come before notes, then by title.
 */
export function buildJournalList(posts: readonly PostLike[], notes: readonly NoteLike[]): JournalItem[] {
  const items: JournalItem[] = [
    ...posts.map((post) => ({
      kind: "post" as const,
      id: post.id,
      title: post.data.title,
      href: `/posts/${post.id}`,
      month: dateToYearMonth(post.data.date),
      tags: post.data.tags,
    })),
    ...notes.map((note) => ({
      kind: "note" as const,
      id: note.id,
      title: note.data.company,
      href: `/notes/${note.id}`,
      month: toYearMonth(note.data.end ?? note.data.start, `notes/${note.id}`),
      tags: note.data.tags,
    })),
  ];
  return items.sort(
    (a, b) =>
      b.month.localeCompare(a.month) ||
      (a.kind === b.kind ? 0 : a.kind === "post" ? -1 : 1) ||
      a.title.localeCompare(b.title),
  );
}

/** Whether a text is still an owner placeholder, written in [square brackets]. */
export function isPlaceholder(text: string): boolean {
  return /^\[.*\]$/s.test(text.trim());
}

/** Minutes to read a Markdown body, at least 1. Markup characters are not counted as words. */
export function readingMinutes(body: string): number {
  const words = body
    .replace(/[`*_#>[\]()|-]+/g, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Whether a post gets the Contents list, from its h2 count. */
export function isLongPost(headings: readonly { readonly depth: number }[]): boolean {
  return headings.filter((heading) => heading.depth === 2).length >= LONG_POST_MIN_SECTIONS;
}

export function isJournalScope(value: unknown): value is JournalScope {
  return typeof value === "string" && (JOURNAL_SCOPES as readonly string[]).includes(value);
}

function isInScope(kind: JournalKind, scope: JournalScope): boolean {
  return scope === "all" || (scope === "posts" ? kind === "post" : kind === "note");
}

/**
 * Tags for the chip bar: most used first; on a tie, the tag that appeared earliest
 * (oldest entry) first. Takes the list newest first, as buildJournalList returns it.
 */
export function journalTags(items: readonly Pick<JournalItem, "tags">[]): string[] {
  const counts = new Map<string, number>();
  for (const item of [...items].reverse()) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  // Map keys keep first-seen order and sort is stable, so ties stay oldest first.
  return [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
}

/** Tags that appear on at least one item in the scope (the chips rebuild from this). */
export function tagsInScope(
  items: readonly Pick<JournalItem, "kind" | "tags">[],
  scope: JournalScope,
): Set<string> {
  return new Set(items.filter((item) => isInScope(item.kind, scope)).flatMap((item) => item.tags));
}

export function matchesJournalFilter(
  item: Pick<JournalItem, "kind" | "tags">,
  state: JournalFilterState,
): boolean {
  return isInScope(item.kind, state.scope) && (state.tag === null || item.tags.includes(state.tag));
}

/** One tag at a time: picking the active tag clears it. */
export function toggleJournalTag(state: JournalFilterState, tag: string): JournalFilterState {
  return { ...state, tag: state.tag === tag ? null : tag };
}

/** Changing the scope clears the tag (BEHAVIOUR.md "Filters"). */
export function setJournalScope(state: JournalFilterState, scope: JournalScope): JournalFilterState {
  return state.scope === scope ? state : { scope, tag: null };
}

/** Text for the live region, such as "3 entries tagged Work". */
export function formatJournalAnnouncement(count: number, tag: string | null): string {
  const noun = count === 1 ? "entry" : "entries";
  return tag === null ? `${count} ${noun}` : `${count} ${noun} tagged ${tag}`;
}

/** The back link on posts and notes names the saved filter: "← Journal · Posts, Work". */
export function journalBackLabel(state: JournalFilterState): string {
  const bits = [state.scope === "all" ? null : SCOPE_LABELS[state.scope], state.tag].filter(Boolean);
  return bits.length ? `← Journal · ${bits.join(", ")}` : "← Journal";
}

/** Reads a saved or linked filter; anything malformed becomes the empty filter. */
export function parseJournalFilter(saved: unknown): JournalFilterState {
  if (!saved || typeof saved !== "object") return EMPTY_JOURNAL_FILTER;
  const { scope, tag } = saved as Record<string, unknown>;
  return {
    scope: isJournalScope(scope) ? scope : "all",
    tag: typeof tag === "string" && tag.length > 0 ? tag : null,
  };
}
