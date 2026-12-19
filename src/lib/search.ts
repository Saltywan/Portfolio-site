export type SearchRecordKind = "timeline" | "project" | "post" | "note" | "page";

export const SEARCH_GROUPS = ["Timeline", "Projects", "Journal", "Pages"] as const;
export type SearchGroup = (typeof SEARCH_GROUPS)[number];

export interface SearchRecord {
  readonly kind: SearchRecordKind;
  readonly title: string;
  readonly href: string;
  readonly date?: string;
  readonly meta?: string;
  readonly tags?: readonly string[];
  readonly summary?: string;
  readonly draft?: boolean;
}

export interface BuildIndexOptions<T extends SearchRecord = SearchRecord> {
  /** Shared publish rule from `src/lib/publish.ts`. Records returning `false` never enter the index. */
  readonly isPublished: (record: T) => boolean;
}

/**
 * Compact JSON-serialisable entry stored inside `SearchIndex`.
 * Keys are intentionally short to keep the emitted JSON small on the wire:
 * k = kind, t = title, h = href, d = date, m = meta, g = tags, s = summary.
 */
export interface SearchIndexItem {
  readonly k: SearchRecordKind;
  readonly t: string;
  readonly h: string;
  readonly d?: string;
  readonly m?: string;
  readonly g?: readonly string[];
  readonly s?: string;
}

export interface SearchIndex {
  readonly v: 1;
  readonly items: readonly SearchIndexItem[];
}

export interface SearchOptions {
  /** Maximum items shown per group before expanding. Defaults to 4. */
  readonly perGroup?: number;
  /** Groups expanded via "Show all N". */
  readonly expanded?: ReadonlySet<SearchGroup>;
}

export interface HighlightRange {
  readonly start: number;
  readonly end: number;
}

export interface HighlightSegment {
  readonly text: string;
  readonly matched: boolean;
}

export interface SearchHit {
  /** Stable DOM id matching `flatIndex` (`sr-0`, `sr-1`, ...), for `aria-activedescendant`. */
  readonly id: string;
  /** Zero-based index into `SearchResult.flat`. */
  readonly flatIndex: number;
  readonly group: SearchGroup;
  readonly kind: SearchRecordKind;
  readonly title: string;
  readonly href: string;
  readonly date?: string;
  readonly meta?: string;
  readonly tags: readonly string[];
  readonly summary?: string;
  /** Sorted, non-overlapping UTF-16 ranges in `title` to mark. */
  readonly highlights: readonly HighlightRange[];
  /**
   * Match quality tier used for ordering within a group:
   * 5 = title starts with query, 4 = word start in title, 3 = substring in title,
   * 2 = tag, 1 = summary, 0 = date.
   */
  readonly rank: number;
}

export interface SearchGroupResult {
  readonly group: SearchGroup;
  readonly items: readonly SearchHit[];
  readonly total: number;
  readonly hasMore: boolean;
  readonly remaining: number;
}

export interface SearchResult {
  readonly query: string;
  readonly groups: readonly SearchGroupResult[];
  readonly flat: readonly SearchHit[];
  readonly total: number;
}

const KIND_TO_GROUP: Record<SearchRecordKind, SearchGroup> = {
  timeline: "Timeline",
  project: "Projects",
  post: "Journal",
  note: "Journal",
  page: "Pages",
};

const GROUP_ORDER: Record<SearchGroup, number> = {
  Timeline: 0,
  Projects: 1,
  Journal: 2,
  Pages: 3,
};

const VALID_KINDS: ReadonlySet<string> = new Set<SearchRecordKind>([
  "timeline",
  "project",
  "post",
  "note",
  "page",
]);

/** Matches YYYY, YYYY-MM, YYYY-MM-DD, or ISO-8601 datetime strings. */
const ISO_DATE_PREFIX =
  /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?(?:T.*)?$/;

const LATIN_COMBINING_MARKS = /[\u0300-\u036f]/g;
const DASH_VARIANTS = /[\u2010-\u2015\u2212]/g;
const SINGLE_QUOTE_VARIANTS = /[\u2018\u2019]/g;
const DOUBLE_QUOTE_VARIANTS = /[\u201c\u201d]/g;
const WORD_CHAR = /[\p{L}\p{N}]/u;
const NONSPACING_MARK = /\p{Mn}/u;

export function groupForKind(kind: SearchRecordKind): SearchGroup {
  return KIND_TO_GROUP[kind];
}

interface NormalizedMap {
  readonly text: string;
  /** Original UTF-16 start offset for each UTF-16 code unit in `text`. */
  readonly starts: readonly number[];
  /** Original UTF-16 end offset (exclusive) for each UTF-16 code unit in `text`. */
  readonly ends: readonly number[];
}

function foldChar(ch: string): string {
  const folded = ch
    .replace(DASH_VARIANTS, "-")
    .replace(SINGLE_QUOTE_VARIANTS, "'")
    .replace(DOUBLE_QUOTE_VARIANTS, '"')
    .replace(/\u00a0/g, " ");
  return folded.normalize("NFD").replace(LATIN_COMBINING_MARKS, "").toLowerCase();
}

/**
 * Normalizes text for matching while tracking each normalized UTF-16 code unit back to
 * its exact UTF-16 range in `raw`.
 *
 * - Strips Latin combining diacritical marks (U+0300-U+036F) after NFD decomposition.
 * - Preserves Thai consonants, vowels, and tone marks (U+0E00-U+0E7F).
 * - Folds typographic dashes (e.g. non-breaking hyphen in "iSAI-NLP"), quotes, and NBSP.
 */
function normalizeWithMap(raw: string): NormalizedMap {
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];

  for (let i = 0; i < raw.length; ) {
    const cp = raw.codePointAt(i);
    if (cp === undefined) break;
    const step = cp > 0xffff ? 2 : 1;
    const ch = raw.slice(i, i + step);
    const norm = foldChar(ch);
    for (let j = 0; j < norm.length; j += 1) {
      text += norm[j] ?? "";
      starts.push(i);
      ends.push(i + step);
    }
    i += step;
  }

  return { text, starts, ends };
}

export function normalizeText(raw: string): string {
  return foldChar(raw);
}

function parseDateSortKey(date: string | undefined, href?: string): number {
  if (date === undefined) return -1;
  const match = ISO_DATE_PREFIX.exec(date);
  if (!match) {
    const context = href ? ` for "${href}"` : "";
    throw new Error(
      `Invalid search record date "${date}"${context}: expected YYYY, YYYY-MM, or ISO date.`,
    );
  }
  const year = Number(match[1]);
  const month = match[2] !== undefined ? Number(match[2]) : 0;
  const day = match[3] !== undefined ? Number(match[3]) : 0;
  return year * 10000 + month * 100 + day;
}

function compareCodePoints(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function cleanTags(tags: readonly string[] | undefined): readonly string[] | undefined {
  if (!tags || tags.length === 0) return undefined;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const key = normalizeText(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Builds a compact, deterministic, JSON-serialisable search index from published records.
 * Throws at build time on malformed published data (empty title/href, duplicate href, bad date).
 */
export function buildIndex<T extends SearchRecord>(
  records: readonly T[],
  options: BuildIndexOptions<T>,
): SearchIndex {
  const seenHrefs = new Set<string>();
  const staged: Array<{
    item: SearchIndexItem;
    groupOrder: number;
    dateKey: number;
    normTitle: string;
  }> = [];

  for (const record of records) {
    if (!options.isPublished(record)) continue;

    if (!VALID_KINDS.has(record.kind)) {
      throw new Error(`Unknown search record kind "${String(record.kind)}".`);
    }

    const title = record.title.trim();
    const href = record.href.trim();
    if (!title) {
      throw new Error(`Search record "${href || "(no href)"}" has an empty title.`);
    }
    if (!href) {
      throw new Error(`Search record "${title}" has an empty href.`);
    }
    if (seenHrefs.has(href)) {
      throw new Error(`Duplicate search record href "${href}".`);
    }
    seenHrefs.add(href);

    const date = record.date?.trim() || undefined;
    const dateKey = parseDateSortKey(date, href);
    const meta = record.meta?.trim() || undefined;
    const tags = cleanTags(record.tags);
    const summary = record.summary?.trim() || undefined;

    const item: SearchIndexItem = {
      k: record.kind,
      t: title,
      h: href,
      ...(date !== undefined ? { d: date } : {}),
      ...(meta !== undefined ? { m: meta } : {}),
      ...(tags !== undefined ? { g: tags } : {}),
      ...(summary !== undefined ? { s: summary } : {}),
    };

    staged.push({
      item,
      groupOrder: GROUP_ORDER[groupForKind(record.kind)],
      dateKey,
      normTitle: normalizeText(title),
    });
  }

  staged.sort((a, b) => {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    if (a.dateKey !== b.dateKey) return b.dateKey - a.dateKey;
    const titleCmp = compareCodePoints(a.normTitle, b.normTitle);
    if (titleCmp !== 0) return titleCmp;
    return compareCodePoints(a.item.h, b.item.h);
  });

  return {
    v: 1,
    items: staged.map((entry) => entry.item),
  };
}

function tokenizeQuery(query: string): readonly string[] {
  const normalized = normalizeText(query).trim();
  if (!normalized) return [];
  const rawTokens = normalized.split(/\s+/);
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const token of rawTokens) {
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}

function hasWordStartMatch(haystack: string, needle: string): boolean {
  let pos = haystack.indexOf(needle);
  while (pos !== -1) {
    if (pos === 0) return true;
    const prev = haystack[pos - 1];
    if (prev !== undefined && !WORD_CHAR.test(prev)) return true;
    pos = haystack.indexOf(needle, pos + 1);
  }
  return false;
}

function tokenRank(
  normTitle: string,
  normTags: readonly string[],
  normSummary: string,
  normDate: string,
  token: string,
): number {
  if (hasWordStartMatch(normTitle, token)) return 4;
  if (normTitle.includes(token)) return 3;
  if (normTags.some((tag) => tag.includes(token))) return 2;
  if (normSummary.includes(token)) return 1;
  if (normDate.includes(token)) return 0;
  return -1;
}

function computeRank(
  normTitle: string,
  normTags: readonly string[],
  normSummary: string,
  normDate: string,
  tokens: readonly string[],
  phrase: string,
): number {
  let minTier = 4;
  for (const token of tokens) {
    const tier = tokenRank(normTitle, normTags, normSummary, normDate, token);
    if (tier < 0) return -1;
    if (tier < minTier) minTier = tier;
  }

  if (normTitle.startsWith(phrase)) return 5;
  return minTier;
}

function findTitleHighlights(
  rawTitle: string,
  mappedTitle: NormalizedMap,
  tokens: readonly string[],
): readonly HighlightRange[] {
  const ranges: HighlightRange[] = [];

  for (const token of tokens) {
    let pos = mappedTitle.text.indexOf(token);
    while (pos !== -1) {
      const start = mappedTitle.starts[pos];
      const endPos = pos + token.length - 1;
      let end = mappedTitle.ends[endPos];
      if (start !== undefined && end !== undefined) {
        // Keep trailing combining marks (e.g. NFD Latin accents or Thai vowels/tones)
        // inside the highlight so <mark> never splits a grapheme cluster.
        while (end < rawTitle.length) {
          const nextChar = rawTitle[end];
          if (nextChar === undefined || !NONSPACING_MARK.test(nextChar)) break;
          end += 1;
        }
        ranges.push({ start, end });
      }
      pos = mappedTitle.text.indexOf(token, pos + 1);
    }
  }

  if (ranges.length <= 1) return ranges;

  ranges.sort((a, b) => (a.start !== b.start ? a.start - b.start : a.end - b.end));

  const merged: HighlightRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (!last || range.start > last.end) {
      merged.push(range);
    } else if (range.end > last.end) {
      merged[merged.length - 1] = { start: last.start, end: range.end };
    }
  }

  return merged;
}

/**
 * Splits `text` into plain and matched runs from `HighlightRange[]`,
 * so callers can build safe DOM text nodes and `<mark>` elements without `innerHTML`.
 */
export function splitHighlightSegments(
  text: string,
  ranges: readonly HighlightRange[],
): readonly HighlightSegment[] {
  if (ranges.length === 0) {
    return text.length > 0 ? [{ text, matched: false }] : [];
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const range of ranges) {
    const start = Math.max(cursor, Math.min(range.start, text.length));
    const end = Math.max(start, Math.min(range.end, text.length));
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), matched: false });
    }
    if (end > start) {
      segments.push({ text: text.slice(start, end), matched: true });
    }
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matched: false });
  }

  return segments;
}

/**
 * Searches a `SearchIndex` with case/accent-insensitive Latin matching,
 * unspaced Thai substring matching, multi-word AND, fixed group ordering,
 * ranking, per-group truncation, and flat keyboard-navigation order.
 */
export function search(
  index: SearchIndex,
  query: string,
  options: SearchOptions = {},
): SearchResult {
  if (index.v !== 1) {
    throw new Error(`Unsupported search index version: ${String(index.v)}.`);
  }

  const perGroup = options.perGroup ?? 4;
  if (perGroup !== Number.POSITIVE_INFINITY && (!Number.isInteger(perGroup) || perGroup < 1)) {
    throw new RangeError(`Search perGroup must be a positive integer (got ${String(perGroup)}).`);
  }

  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return { query: "", groups: [], flat: [], total: 0 };
  }

  const phrase = tokens.join(" ");
  const buckets: Record<
    SearchGroup,
    Array<{
      item: SearchIndexItem;
      rank: number;
      dateKey: number;
      order: number;
      highlights: readonly HighlightRange[];
    }>
  > = {
    Timeline: [],
    Projects: [],
    Journal: [],
    Pages: [],
  };

  for (let i = 0; i < index.items.length; i += 1) {
    const item = index.items[i];
    if (!item) continue;

    const mappedTitle = normalizeWithMap(item.t);
    const normTags = item.g ? item.g.map(normalizeText) : [];
    const normSummary = item.s ? normalizeText(item.s) : "";
    const normDate = item.d ? normalizeText(item.d) : "";

    const rank = computeRank(mappedTitle.text, normTags, normSummary, normDate, tokens, phrase);
    if (rank < 0) continue;

    const group = groupForKind(item.k);
    const dateKey = parseDateSortKey(item.d);
    const highlights = findTitleHighlights(item.t, mappedTitle, tokens);

    buckets[group].push({
      item,
      rank,
      dateKey,
      order: i,
      highlights,
    });
  }

  const expanded = options.expanded;
  const groups: SearchGroupResult[] = [];
  const flat: SearchHit[] = [];
  let total = 0;

  for (const group of SEARCH_GROUPS) {
    const matches = buckets[group];
    if (matches.length === 0) continue;

    matches.sort((a, b) => {
      if (a.rank !== b.rank) return b.rank - a.rank;
      if (a.dateKey !== b.dateKey) return b.dateKey - a.dateKey;
      return a.order - b.order;
    });

    total += matches.length;
    const isExpanded = expanded?.has(group) ?? false;
    const visible = isExpanded ? matches : matches.slice(0, perGroup);

    const hits: SearchHit[] = [];
    for (const match of visible) {
      const flatIndex = flat.length;
      const hit: SearchHit = {
        id: `sr-${flatIndex}`,
        flatIndex,
        group,
        kind: match.item.k,
        title: match.item.t,
        href: match.item.h,
        ...(match.item.d !== undefined ? { date: match.item.d } : {}),
        ...(match.item.m !== undefined ? { meta: match.item.m } : {}),
        tags: match.item.g ?? [],
        ...(match.item.s !== undefined ? { summary: match.item.s } : {}),
        highlights: match.highlights,
        rank: match.rank,
      };
      flat.push(hit);
      hits.push(hit);
    }

    groups.push({
      group,
      items: hits,
      total: matches.length,
      hasMore: matches.length > hits.length,
      remaining: matches.length - hits.length,
    });
  }

  return {
    query: phrase,
    groups,
    flat,
    total,
  };
}
