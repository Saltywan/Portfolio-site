/**
 * Pure Timeline domain logic. No DOM, no Astro virtual imports, no hidden clocks.
 * Every view (Front chart, month panel, Latest, Research, Competitions, Timeline, Year in review)
 * derives from the same validated TimelineEntry list.
 */

import { collectionGroups, matchesTags, toggleTag, type FilterGroup } from "./filters";

export const HOME_COMPETITION_LIMIT = 7;

export const TIMELINE_TAGS = [
  "Competition",
  "Research",
  "Work",
  "AI",
  "Cybersecurity",
  "Award",
  "Program",
  "Uni",
  "Before uni",
] as const;

export type TimelineTag = (typeof TIMELINE_TAGS)[number];

/** How much an entry matters, best first. Separate from its placing. Most entries have no star. */
export const STAR_LEVELS = ["gold", "silver", "bronze"] as const;

export type StarLevel = (typeof STAR_LEVELS)[number];

/** Tag used for filtering and the uni divider, never shown as a chip on Timeline rows. */
export const HIDDEN_ROW_TAG: TimelineTag = "Before uni";

export const CATEGORY_ORDER = ["research", "work", "cyber", "ai", "other"] as const;

export type Category = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_LABEL = {
  ai: "AI",
  cyber: "Cybersecurity",
  research: "Research",
  work: "Work",
  other: "Other",
} satisfies Record<Category, string>;

export function activityLabel(month: YearMonth, count: number): string {
  return `${formatEntryDate(month)} · ${count} ${count === 1 ? "entry" : "entries"}`;
}

export type MedalTone = "gold" | "silver" | "bronze" | "plain";

export const RESEARCH_STATUSES = ["published", "accepted", "preprint", "submitted"] as const;

export type ResearchStatus = (typeof RESEARCH_STATUSES)[number];

export type YearMonth = `${number}-${string}`;

export interface ResearchMeta {
  /** The paper's full title, when the Timeline row uses a shorter one. */
  readonly title?: string;
  readonly venue: string;
  readonly status: ResearchStatus;
  readonly url?: string;
}

export interface CompetitionMeta {
  /** A shorter name for the Front's Competitions section. */
  readonly name?: string;
  readonly blurb?: string;
  readonly photo?: string;
  readonly alt?: string;
}

/** A page about the entry that isn't a project, note or paper, such as a news article. */
export interface EntryLink {
  readonly label: string;
  readonly href: string;
}

export interface TimelineEntry {
  readonly id: string;
  readonly date: YearMonth;
  readonly end?: YearMonth;
  /** True when it happened in those two months but not in between: "Jul, Oct", not "Jul–Oct". */
  readonly separateMonths?: boolean;
  readonly title: string;
  /** One-line wording for the Front's Latest list ("Guardrails paper accepted at iSAI-NLP"). */
  readonly short?: string;
  readonly placing?: string;
  readonly tags: readonly TimelineTag[];
  readonly star?: StarLevel;
  readonly host?: string;
  readonly competition?: CompetitionMeta;
  readonly research?: ResearchMeta;
  /** One line under the title on the Timeline. */
  readonly detail?: string;
  readonly links?: readonly EntryLink[];
  readonly draft?: boolean;
}

export interface ChartBlock {
  readonly entryId: string;
  readonly category: Category;
}

export interface ChartMonth {
  readonly month: YearMonth;
  readonly year: number;
  readonly monthNumber: number;
  readonly count: number;
  readonly blocks: readonly ChartBlock[];
}

export interface BusyMonth {
  readonly month: YearMonth;
  readonly count: number;
  readonly prev: YearMonth | null;
  readonly next: YearMonth | null;
}

export interface BusyMonthNeighbors {
  readonly prev: YearMonth | null;
  readonly next: YearMonth | null;
}

export interface YearGroup {
  readonly year: number;
  readonly entries: readonly TimelineEntry[];
}

export interface UniDividerPosition {
  readonly beforeEntryId: string;
  readonly year: number;
  readonly index: number;
}

export interface YearReviewMonth {
  readonly month: YearMonth;
  readonly monthNumber: number;
  readonly entries: readonly TimelineEntry[];
}

export interface YearReviewMonthsSection {
  readonly kind: "months";
  readonly months: readonly YearReviewMonth[];
}

export interface YearReviewHighlightsSection {
  readonly kind: "highlights";
  readonly entries: readonly TimelineEntry[];
}

export interface YearInReview {
  readonly year: number;
  readonly totalEntries: number;
  readonly months: readonly YearReviewMonth[];
  readonly highlights: readonly TimelineEntry[];
  readonly categoryCounts: Readonly<Record<Category, number>>;
  readonly sections: readonly [YearReviewMonthsSection, YearReviewHighlightsSection];
}

/** Filters Timeline entries get from their star and placing, next to their own tags. */
const STAR_FILTER = { gold: "Gold star", silver: "Silver star", bronze: "Bronze star" } as const;
const PLACING_FILTER = {
  gold: "1st or Gold",
  silver: "2nd or Silver",
  bronze: "3rd or Bronze",
  plain: "Other placing",
} as const;

export type TimelineFilter =
  TimelineTag | (typeof STAR_FILTER)[StarLevel] | (typeof PLACING_FILTER)[MedalTone];

export const FILTER_GROUPS: readonly FilterGroup[] = [
  { label: "Stars", tags: Object.values(STAR_FILTER) },
  { label: "Placing", tags: Object.values(PLACING_FILTER) },
  ...collectionGroups(TIMELINE_TAGS),
];

/** The presets above the list. Each one narrows the entries; the filters narrow them further. */
export const TIMELINE_SCOPES = ["all", "highlights"] as const;

export type TimelineScope = (typeof TIMELINE_SCOPES)[number];

export const TIMELINE_ORDERS = ["newest", "oldest", "best-year", "best"] as const;

export type TimelineOrder = (typeof TIMELINE_ORDERS)[number];

export interface TimelineFilterState {
  readonly tags: readonly TimelineFilter[];
  readonly scope: TimelineScope;
}

export const EMPTY_TIMELINE_FILTER: TimelineFilterState = {
  tags: [],
  scope: "all",
};

/** The fields filtering needs, so the browser can filter rows it reads from the page. */
export type FilterableEntry = Pick<TimelineEntry, "id" | "tags" | "star" | "placing">;

export interface HashFilterResolution<T extends FilterableEntry = TimelineEntry> {
  readonly filter: TimelineFilterState;
  readonly targetEntry: T | null;
  readonly clearedFilter: boolean;
}

export class TimelineValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(
      `Invalid timeline data (${issues.length} issue${issues.length === 1 ? "" : "s"}):\n- ${issues.join("\n- ")}`,
    );
    this.name = "TimelineValidationError";
    this.issues = issues;
  }
}

const VALID_TAG_SET: ReadonlySet<string> = new Set(TIMELINE_TAGS);
const VALID_FILTER_SET: ReadonlySet<string> = new Set(FILTER_GROUPS.flatMap((group) => group.tags));
const VALID_RESEARCH_STATUS_SET: ReadonlySet<string> = new Set(RESEARCH_STATUSES);

const ID_PATTERN = /^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const CATEGORY_TAG_ORDER: ReadonlyArray<readonly [tag: TimelineTag, category: Category]> = [
  ["Research", "research"],
  ["Work", "work"],
  ["Cybersecurity", "cyber"],
  ["AI", "ai"],
];

const GOLD_PATTERN = /\b(1st|gold|winner)\b/i;
const SILVER_PATTERN = /\b(2nd|silver)\b/i;
const BRONZE_PATTERN = /\b(3rd|bronze)\b/i;

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function isValidYearMonth(value: string): value is YearMonth {
  return YEAR_MONTH_PATTERN.test(value);
}

export function isTimelineFilter(value: string): value is TimelineFilter {
  return VALID_FILTER_SET.has(value);
}

export function isTimelineTag(value: string | undefined): value is TimelineTag {
  return value !== undefined && VALID_TAG_SET.has(value);
}

function isResearchStatus(value: string): value is ResearchStatus {
  return VALID_RESEARCH_STATUS_SET.has(value);
}

function compareYearMonth(a: YearMonth, b: YearMonth): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseYearMonthParts(month: YearMonth): { year: number; monthNumber: number } {
  return {
    year: Number(month.slice(0, 4)),
    monthNumber: Number(month.slice(5, 7)),
  };
}

function formatYearMonth(year: number, monthNumber: number): YearMonth {
  const paddedYear = String(year).padStart(4, "0");
  const paddedMonth = String(monthNumber).padStart(2, "0");
  return `${paddedYear}-${paddedMonth}` as YearMonth;
}

function nextYearMonth(month: YearMonth): YearMonth {
  const { year, monthNumber } = parseYearMonthParts(month);
  if (monthNumber === 12) {
    return formatYearMonth(year + 1, 1);
  }
  return formatYearMonth(year, monthNumber + 1);
}

function shortMonthName(monthNumber: number): string {
  return SHORT_MONTHS[monthNumber - 1] ?? "";
}

/** The month an entry finished, which is where the Timeline lists it. */
export function effectiveDate(entry: TimelineEntry): YearMonth {
  return entry.end ?? entry.date;
}

/**
 * The month Year in review files an entry under: its start month, or its last month when it
 * ran into a later year, so the review matches the Timeline's year sections.
 */
export function reviewMonth(entry: TimelineEntry): YearMonth {
  const finish = effectiveDate(entry);
  return finish.slice(0, 4) === entry.date.slice(0, 4) ? entry.date : finish;
}

/**
 * Validates raw parsed YAML/JSON records into typed TimelineEntry values.
 * Collects every problem and throws TimelineValidationError on any bad data.
 */
export function validateTimelineEntries(raw: unknown): TimelineEntry[] {
  if (!Array.isArray(raw)) {
    throw new TimelineValidationError(["Timeline data must be an array of entries."]);
  }

  const issues: string[] = [];
  const entries: TimelineEntry[] = [];
  const seenIds = new Map<string, number>();

  for (let index = 0; index < raw.length; index += 1) {
    const item = raw[index];
    const rowLabel = `Entry #${index}`;

    if (!isPlainRecord(item)) {
      issues.push(`${rowLabel}: must be an object.`);
      continue;
    }

    const rawId = item.id;
    let id = "";
    if (typeof rawId !== "string" || rawId.trim() === "") {
      issues.push(`${rowLabel}: missing required "id".`);
    } else if (!ID_PATTERN.test(rawId)) {
      issues.push(
        `${rowLabel} (${rawId}): id must match "<year>-<short-name>" (lowercase letters, digits and hyphens).`,
      );
    } else {
      id = rawId;
      const previousIndex = seenIds.get(id);
      if (previousIndex !== undefined) {
        issues.push(`${rowLabel} (${id}): duplicate id (already used at entry #${previousIndex}).`);
      } else {
        seenIds.set(id, index);
      }
    }

    const label = id !== "" ? `Entry "${id}"` : rowLabel;

    const rawDate = item.date;
    let date: YearMonth | null = null;
    if (typeof rawDate !== "string" || !isValidYearMonth(rawDate)) {
      issues.push(
        `${label}: invalid "date" (${String(rawDate)}); expected quoted "YYYY-MM" with month 01-12.`,
      );
    } else {
      date = rawDate;
    }

    let end: YearMonth | undefined;
    if (item.end !== undefined) {
      if (typeof item.end !== "string" || !isValidYearMonth(item.end)) {
        issues.push(
          `${label}: invalid "end" (${String(item.end)}); expected quoted "YYYY-MM" with month 01-12.`,
        );
      } else if (date !== null && item.end < date) {
        issues.push(`${label}: "end" (${item.end}) cannot be earlier than "date" (${date}).`);
      } else {
        end = item.end;
      }
    }

    let separateMonths: boolean | undefined;
    if (item.separateMonths !== undefined) {
      if (typeof item.separateMonths !== "boolean") {
        issues.push(`${label}: "separateMonths" must be a boolean.`);
      } else if (item.end === undefined) {
        issues.push(`${label}: "separateMonths" needs an "end" month.`);
      } else {
        separateMonths = item.separateMonths;
      }
    }

    const rawTitle = item.title;
    let title = "";
    if (typeof rawTitle !== "string" || rawTitle.trim() === "") {
      issues.push(`${label}: missing required non-empty "title".`);
    } else {
      title = rawTitle;
    }

    let placing: string | undefined;
    if (item.placing !== undefined) {
      if (typeof item.placing !== "string" || item.placing.trim() === "") {
        issues.push(`${label}: "placing" must be a non-empty string when provided.`);
      } else {
        placing = item.placing.trim();
      }
    }

    const tags: TimelineTag[] = [];
    if (!Array.isArray(item.tags) || item.tags.length === 0) {
      issues.push(`${label}: "tags" must be a non-empty array.`);
    } else {
      const seenEntryTags = new Set<string>();
      for (const rawTag of item.tags) {
        if (typeof rawTag !== "string" || !isTimelineTag(rawTag)) {
          issues.push(
            `${label}: unknown tag "${String(rawTag)}". Allowed tags: ${TIMELINE_TAGS.join(", ")}.`,
          );
          continue;
        }
        if (seenEntryTags.has(rawTag)) {
          issues.push(`${label}: duplicate tag "${rawTag}".`);
          continue;
        }
        seenEntryTags.add(rawTag);
        tags.push(rawTag);
      }
    }

    const star = STAR_LEVELS.find((level) => level === item.star);
    if (item.star !== undefined && star === undefined) {
      issues.push(`${label}: "star" must be ${STAR_LEVELS.join(", ")}, or left out.`);
    }

    let host: string | undefined;
    if (item.host !== undefined) {
      if (typeof item.host !== "string") {
        issues.push(`${label}: "host" must be a string.`);
      } else if (item.host.trim() !== "") {
        host = item.host.trim();
      }
    }

    let draft: boolean | undefined;
    if (item.draft !== undefined) {
      if (typeof item.draft !== "boolean") {
        issues.push(`${label}: "draft" must be a boolean.`);
      } else {
        draft = item.draft;
      }
    }

    let research: ResearchMeta | undefined;
    if (item.research !== undefined) {
      if (!isPlainRecord(item.research)) {
        issues.push(`${label}: "research" must be an object.`);
      } else {
        const venue = item.research.venue;
        const status = item.research.status;
        const url = item.research.url;

        let validResearch = true;
        if (typeof venue !== "string" || venue.trim() === "") {
          issues.push(`${label}: "research.venue" must be a non-empty string.`);
          validResearch = false;
        }
        if (typeof status !== "string" || !isResearchStatus(status)) {
          issues.push(
            `${label}: invalid "research.status" (${String(status)}). Allowed: ${RESEARCH_STATUSES.join(", ")}.`,
          );
          validResearch = false;
        }
        if (url !== undefined && typeof url !== "string") {
          issues.push(`${label}: "research.url" must be a string when provided.`);
          validResearch = false;
        }

        if (
          validResearch &&
          typeof venue === "string" &&
          typeof status === "string" &&
          isResearchStatus(status)
        ) {
          const trimmedUrl = typeof url === "string" && url.trim() !== "" ? url.trim() : undefined;
          const fullTitle = item.research.title;
          research = {
            ...(typeof fullTitle === "string" && fullTitle.trim() !== "" ? { title: fullTitle.trim() } : {}),
            venue: venue.trim(),
            status,
            ...(trimmedUrl !== undefined ? { url: trimmedUrl } : {}),
          };
        }
      }
    }

    let competition: CompetitionMeta | undefined;
    if (item.competition !== undefined) {
      if (!isPlainRecord(item.competition)) {
        issues.push(`${label}: "competition" must be an object.`);
      } else {
        const { name, blurb, photo, alt } = item.competition;
        if (name !== undefined && (typeof name !== "string" || name.trim() === "")) {
          issues.push(`${label}: "competition.name" must be a non-empty string when provided.`);
        }
        let validCompetition = true;

        if (blurb !== undefined && typeof blurb !== "string") {
          issues.push(`${label}: "competition.blurb" must be a string.`);
          validCompetition = false;
        }
        if (photo !== undefined && typeof photo !== "string") {
          issues.push(`${label}: "competition.photo" must be a string.`);
          validCompetition = false;
        }
        if (alt !== undefined && typeof alt !== "string") {
          issues.push(`${label}: "competition.alt" must be a string.`);
          validCompetition = false;
        }

        if (validCompetition) {
          competition = {
            ...(typeof name === "string" && name.trim() !== "" ? { name: name.trim() } : {}),
            ...(typeof blurb === "string" ? { blurb } : {}),
            ...(typeof photo === "string" && photo.trim() !== "" ? { photo: photo.trim() } : {}),
            ...(typeof alt === "string" ? { alt } : {}),
          };
        }
      }
    }

    const links: EntryLink[] = [];
    if (item.links !== undefined) {
      if (!Array.isArray(item.links)) {
        issues.push(`${label}: "links" must be a list of { label, href }.`);
      } else {
        for (const link of item.links as unknown[]) {
          const text = isPlainRecord(link) && typeof link.label === "string" ? link.label.trim() : "";
          const href = isPlainRecord(link) && typeof link.href === "string" ? link.href.trim() : "";
          if (text === "") issues.push(`${label}: every link needs a non-empty "label".`);
          else if (!/^(https?:\/\/|\/(?!\/))\S+$/.test(href))
            issues.push(`${label}: link "${text}" needs an http(s) address or a path starting with "/".`);
          else links.push({ label: text, href });
        }
      }
    }

    let short: string | undefined;
    if (item.short !== undefined) {
      if (typeof item.short !== "string" || item.short.trim() === "") {
        issues.push(`${label}: "short" must be a non-empty string when provided.`);
      } else {
        short = item.short.trim();
      }
    }

    let detail: string | undefined;
    if (item.detail !== undefined) {
      if (typeof item.detail !== "string" || item.detail.trim() === "") {
        issues.push(`${label}: "detail" must be a non-empty string when provided.`);
      } else {
        detail = item.detail.trim();
      }
    }

    if (id !== "" && date !== null && title !== "" && tags.length > 0) {
      entries.push({
        id,
        date,
        ...(end !== undefined ? { end } : {}),
        ...(separateMonths !== undefined ? { separateMonths } : {}),
        title,
        ...(short !== undefined ? { short } : {}),
        ...(detail !== undefined ? { detail } : {}),
        ...(placing !== undefined ? { placing } : {}),
        tags,
        ...(star !== undefined ? { star } : {}),
        ...(host !== undefined ? { host } : {}),
        ...(competition !== undefined ? { competition } : {}),
        ...(research !== undefined ? { research } : {}),
        ...(links.length > 0 ? { links } : {}),
        ...(draft !== undefined ? { draft } : {}),
      });
    }
  }

  if (issues.length > 0) {
    throw new TimelineValidationError(issues);
  }

  return entries;
}

/**
 * First matching category in priority order: Research > Work > Cybersecurity > AI > Other.
 */
export function deriveCategory(tags: readonly string[]): Category {
  return CATEGORY_TAG_ORDER.find(([tag]) => tags.includes(tag))?.[1] ?? "other";
}

/**
 * Semantic medal colour for a placing pill.
 * Gold: 1st, Gold, Winner. Silver: 2nd, Silver. Bronze: 3rd, Bronze.
 * Any other non-empty placing gets a plain pill.
 */
export function deriveMedalTone(placing: string): MedalTone;
export function deriveMedalTone(placing: string | undefined): MedalTone | null;
export function deriveMedalTone(placing: string | undefined): MedalTone | null {
  if (placing === undefined) {
    return null;
  }
  const trimmed = placing.trim();
  if (trimmed === "") {
    return null;
  }
  if (GOLD_PATTERN.test(trimmed)) {
    return "gold";
  }
  if (SILVER_PATTERN.test(trimmed)) {
    return "silver";
  }
  if (BRONZE_PATTERN.test(trimmed)) {
    return "bronze";
  }
  return "plain";
}

/**
 * Keep broad context in the picker when a more specific tag already describes the competition.
 */
export function getVisibleRowTags(tags: readonly TimelineTag[]): TimelineTag[] {
  return tags.filter((tag) => tag !== HIDDEN_ROW_TAG && !(tag === "Competition" && tags.includes("Award")));
}

/**
 * Computes the Bangkok (UTC+7) YYYY-MM month for an instant, independent of machine timezone.
 */
export function toBangkokYearMonth(now: Date): YearMonth {
  const timestamp = now.getTime();
  if (Number.isNaN(timestamp)) {
    throw new RangeError("Invalid Date passed to toBangkokYearMonth.");
  }
  const bangkok = new Date(timestamp + BANGKOK_OFFSET_MS);
  return formatYearMonth(bangkok.getUTCFullYear(), bangkok.getUTCMonth() + 1);
}

/**
 * Formats an entry date for Front rows ("Oct 2026", "Jun–Jul 2026", "Nov 2025–Feb 2026").
 */
export function formatEntryDate(date: YearMonth, end?: YearMonth, separateMonths = false): string {
  const start = parseYearMonthParts(date);
  const startLabel = shortMonthName(start.monthNumber);
  if (end === undefined || end === date) {
    return `${startLabel} ${start.year}`;
  }
  const finish = parseYearMonthParts(end);
  const finishLabel = shortMonthName(finish.monthNumber);
  const to = separateMonths ? ", " : "–";
  if (start.year === finish.year) {
    return `${startLabel}${to}${finishLabel} ${start.year}`;
  }
  return `${startLabel} ${start.year}${to}${finishLabel} ${finish.year}`;
}

/**
 * Formats a month or range for Timeline rows under a year heading ("Oct", "Jun–Jul").
 */
export function formatMonthRange(date: YearMonth, end?: YearMonth, separateMonths = false): string {
  const start = parseYearMonthParts(date);
  const startLabel = shortMonthName(start.monthNumber);
  if (end === undefined || end === date) {
    return startLabel;
  }
  const finish = parseYearMonthParts(end);
  const finishLabel = shortMonthName(finish.monthNumber);
  const to = separateMonths ? ", " : "–";
  if (start.year === finish.year) {
    return `${startLabel}${to}${finishLabel}`;
  }
  // Non-breaking spaces, so the narrow date column only wraps after the dash.
  return `${startLabel}\u00a0${start.year}${to}${finishLabel}\u00a0${finish.year}`;
}

/**
 * Stably sorts entries newest-first by end month (or start month when single-month).
 */
export function sortEntriesNewestFirst(entries: readonly TimelineEntry[]): TimelineEntry[] {
  return [...entries].sort((a, b) => compareYearMonth(effectiveDate(b), effectiveDate(a)));
}

/**
 * Builds the contiguous month series for the Front activity chart:
 * from the earliest entry start month to max(latest entry start month, current Bangkok month).
 * Every entry is counted ONCE in its START month (`entry.date`).
 */
export function chartMonths(entries: readonly TimelineEntry[], now: Date): ChartMonth[] {
  const currentMonth = toBangkokYearMonth(now);
  if (entries.length === 0) {
    return [];
  }

  let firstMonth: YearMonth | null = null;
  let lastEntryMonth: YearMonth | null = null;
  const blocksByMonth = new Map<YearMonth, ChartBlock[]>();

  for (const entry of sortEntriesNewestFirst(entries)) {
    const startMonth = entry.date;
    if (firstMonth === null || startMonth < firstMonth) {
      firstMonth = startMonth;
    }
    if (lastEntryMonth === null || startMonth > lastEntryMonth) {
      lastEntryMonth = startMonth;
    }
    const existing = blocksByMonth.get(startMonth);
    const block: ChartBlock = {
      entryId: entry.id,
      category: deriveCategory(entry.tags),
    };
    if (existing !== undefined) {
      existing.push(block);
    } else {
      blocksByMonth.set(startMonth, [block]);
    }
  }

  if (firstMonth === null || lastEntryMonth === null) {
    return [];
  }

  const endMonth = lastEntryMonth > currentMonth ? lastEntryMonth : currentMonth;
  const result: ChartMonth[] = [];
  let cursor: YearMonth = firstMonth;

  while (cursor <= endMonth) {
    const { year, monthNumber } = parseYearMonthParts(cursor);
    const blocks = blocksByMonth.get(cursor) ?? [];
    result.push({
      month: cursor,
      year,
      monthNumber,
      count: blocks.length,
      blocks,
    });
    cursor = nextYearMonth(cursor);
  }

  return result;
}

/**
 * Returns entries whose start month matches `month`, newest-first.
 */
export function entriesInMonth(entries: readonly TimelineEntry[], month: YearMonth): TimelineEntry[] {
  return sortEntriesNewestFirst(entries).filter((entry) => entry.date === month);
}

/**
 * Returns all months that have at least one entry (by start month),
 * ordered chronologically ascending (oldest -> newest) with prev/next links.
 */
export function busyMonths(entries: readonly TimelineEntry[]): BusyMonth[] {
  const counts = new Map<YearMonth, number>();
  for (const entry of entries) {
    counts.set(entry.date, (counts.get(entry.date) ?? 0) + 1);
  }

  const months = [...counts.keys()].sort(compareYearMonth);
  return months.map((month, index) => ({
    month,
    count: counts.get(month) ?? 0,
    prev: months[index - 1] ?? null,
    next: months[index + 1] ?? null,
  }));
}

/**
 * Finds the nearest earlier (`prev`) and later (`next`) busy months relative to any `month`.
 */
export function getBusyMonthNeighbors(
  entries: readonly TimelineEntry[],
  month: YearMonth,
): BusyMonthNeighbors {
  const busy = busyMonths(entries);
  let prev: YearMonth | null = null;
  let next: YearMonth | null = null;

  for (const item of busy) {
    if (item.month < month) {
      prev = item.month;
    } else if (item.month > month) {
      next = item.month;
      break;
    }
  }

  return { prev, next };
}

/**
 * Returns the newest month with entries (used by "Browse by month"), or null if empty.
 */
export function newestBusyMonth(entries: readonly TimelineEntry[]): YearMonth | null {
  const busy = busyMonths(entries);
  const last = busy[busy.length - 1];
  return last?.month ?? null;
}

/**
 * Returns the newest N entries for the Front's Latest section (default 3).
 */
export function deriveLatest(entries: readonly TimelineEntry[], limit = 3): TimelineEntry[] {
  if (limit <= 0) {
    return [];
  }
  return sortEntriesNewestFirst(entries).slice(0, limit);
}

/**
 * Returns entries with `research` metadata for the Front's Research section, newest-first.
 */
export function deriveResearch(entries: readonly TimelineEntry[]): TimelineEntry[] {
  return sortEntriesNewestFirst(entries).filter((entry) => entry.research !== undefined);
}

/** Home has an explicit selection. Timeline includes every Competition tag. */
export function deriveCompetitions(
  entries: readonly TimelineEntry[],
  ids: readonly string[],
): TimelineEntry[] {
  if (ids.length > HOME_COMPETITION_LIMIT)
    throw new Error(`Select at most ${HOME_COMPETITION_LIMIT} competitions for Home.`);
  return ids.map((id, i) => {
    if (ids.indexOf(id) !== i) throw new Error(`Duplicate Home competition: ${id}`);
    const match = entries.find((e) => e.id === id);
    if (!match) throw new Error(`Unknown Home competition: ${id}`);
    if (!match.tags.includes("Competition")) throw new Error(`Home pick ${id} requires the Competition tag.`);
    return match;
  });
}

/**
 * Groups entries newest-first by year (descending).
 */
export function groupEntriesByYear(entries: readonly TimelineEntry[]): YearGroup[] {
  const sorted = sortEntriesNewestFirst(entries);
  const byYear = new Map<number, TimelineEntry[]>();

  for (const entry of sorted) {
    const { year } = parseYearMonthParts(effectiveDate(entry));
    const list = byYear.get(year);
    if (list !== undefined) {
      list.push(entry);
    } else {
      byYear.set(year, [entry]);
    }
  }

  return [...byYear.entries()]
    .sort(([yearA], [yearB]) => yearB - yearA)
    .map(([year, yearEntries]) => ({ year, entries: yearEntries }));
}

/**
 * Locates where the "Started at KMUTT" divider goes:
 * directly above the newest entry tagged "Before uni" in newest-first order.
 */
export function findUniDividerPosition(entries: readonly TimelineEntry[]): UniDividerPosition | null {
  const sorted = sortEntriesNewestFirst(entries);
  for (let index = 0; index < sorted.length; index += 1) {
    const entry = sorted[index];
    if (entry !== undefined && isBeforeUni(entry)) {
      const { year } = parseYearMonthParts(effectiveDate(entry));
      return {
        beforeEntryId: entry.id,
        year,
        index,
      };
    }
  }
  return null;
}

export function isBeforeUni(entry: Pick<TimelineEntry, "tags">): boolean {
  return entry.tags.includes(HIDDEN_ROW_TAG);
}

/** Gold and silver stars are the Highlights. */
export function isHighlight(entry: Pick<TimelineEntry, "star">): boolean {
  return entry.star === "gold" || entry.star === "silver";
}

/**
 * Reorders entries that are already newest first. Both "best" orders put uni entries ahead of
 * the ones from before uni, then go by star. Entries without a star go by whether they placed.
 * Entries that tie stay newest first.
 * "best-year" is for one year's entries at a time, "best" for the whole list.
 */
export function orderEntries<T extends Pick<TimelineEntry, "tags" | "star" | "placing">>(
  newestFirst: readonly T[],
  order: TimelineOrder,
): T[] {
  if (order === "newest") return [...newestFirst];
  if (order === "oldest") return [...newestFirst].reverse();
  const rank = (entry: T) =>
    entry.star
      ? STAR_LEVELS.indexOf(entry.star)
      : STAR_LEVELS.length + (deriveMedalTone(entry.placing) ? 0 : 1);
  return [...newestFirst].sort(
    (a, b) => Number(isBeforeUni(a)) - Number(isBeforeUni(b)) || rank(a) - rank(b),
  );
}

/**
 * Distinct years in Year in review, descending.
 */
export function availableReviewYears(entries: readonly TimelineEntry[]): number[] {
  const years = new Set<number>();
  for (const entry of entries) {
    years.add(parseYearMonthParts(reviewMonth(entry)).year);
  }
  return [...years].sort((a, b) => b - a);
}

/**
 * Builds the Year in review data for a single year.
 * Ordered with months first (chronological ascending), then highlights (gold and silver stars).
 */
export function deriveYearInReview(entries: readonly TimelineEntry[], year: number): YearInReview {
  const yearPrefix = `${String(year).padStart(4, "0")}-`;
  const yearEntries = sortEntriesNewestFirst(entries).filter((entry) =>
    reviewMonth(entry).startsWith(yearPrefix),
  );

  const byMonth = new Map<YearMonth, TimelineEntry[]>();
  const categoryCounts: Record<Category, number> = {
    research: 0,
    work: 0,
    cyber: 0,
    ai: 0,
    other: 0,
  };

  for (const entry of yearEntries) {
    const category = deriveCategory(entry.tags);
    categoryCounts[category] += 1;

    const month = reviewMonth(entry);
    const existing = byMonth.get(month);
    if (existing !== undefined) {
      existing.push(entry);
    } else {
      byMonth.set(month, [entry]);
    }
  }

  const months: YearReviewMonth[] = [...byMonth.entries()]
    .sort(([monthA], [monthB]) => compareYearMonth(monthA, monthB))
    .map(([month, monthEntries]) => ({
      month,
      monthNumber: parseYearMonthParts(month).monthNumber,
      entries: monthEntries,
    }));

  const highlights = yearEntries.filter(isHighlight);

  const sections: readonly [YearReviewMonthsSection, YearReviewHighlightsSection] = [
    { kind: "months", months },
    { kind: "highlights", entries: highlights },
  ];

  return {
    year,
    totalEntries: yearEntries.length,
    months,
    highlights,
    categoryCounts,
    sections,
  };
}

export function toggleTagFilter(state: TimelineFilterState, tag: TimelineFilter): TimelineFilterState {
  return {
    ...state,
    tags: toggleTag(state.tags, tag),
  };
}

export function clearTimelineFilter(): TimelineFilterState {
  return EMPTY_TIMELINE_FILTER;
}

export function isFilterActive(state: TimelineFilterState): boolean {
  return activeFilterCount(state) > 0;
}

export function activeFilterCount(state: TimelineFilterState): number {
  return state.tags.length + Number(state.scope !== "all");
}

/** Every filter an entry answers to: its tags, plus its star and its kind of placing. */
export function entryFilters(entry: Pick<TimelineEntry, "tags" | "star" | "placing">): TimelineFilter[] {
  const tone = deriveMedalTone(entry.placing);
  return [
    ...(entry.star ? [STAR_FILTER[entry.star]] : []),
    ...(tone ? [PLACING_FILTER[tone]] : []),
    ...entry.tags,
  ];
}

export function inScope(entry: Pick<TimelineEntry, "star">, scope: TimelineScope): boolean {
  return scope === "all" || isHighlight(entry);
}

/** Any selected tag within a group matches. Each selected group must match. */
export function matchesTimelineFilter(entry: FilterableEntry, state: TimelineFilterState): boolean {
  return inScope(entry, state.scope) && matchesTags(entryFilters(entry), state.tags, FILTER_GROUPS);
}

export function filterTimelineEntries<T extends FilterableEntry>(
  entries: readonly T[],
  state: TimelineFilterState,
): T[] {
  return entries.filter((entry) => matchesTimelineFilter(entry, state));
}

function normalizeHashId(hash: string): string {
  const withoutPrefix = hash.startsWith("#") ? hash.slice(1) : hash;
  const trimmed = withoutPrefix.trim();
  if (trimmed === "") {
    return "";
  }
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

/**
 * Resolves a direct `#<id>` link against a saved Timeline filter.
 * If the hash targets a real entry that the saved filter would hide, the filter is cleared.
 * Otherwise the saved filter is preserved.
 */
export function resolveFilterForHash<T extends FilterableEntry>(
  entries: readonly T[],
  savedFilter: TimelineFilterState,
  hash: string,
): HashFilterResolution<T> {
  const targetId = normalizeHashId(hash);
  if (targetId === "") {
    return {
      filter: savedFilter,
      targetEntry: null,
      clearedFilter: false,
    };
  }

  const targetEntry = entries.find((entry) => entry.id === targetId) ?? null;
  if (targetEntry === null) {
    return {
      filter: savedFilter,
      targetEntry: null,
      clearedFilter: false,
    };
  }

  if (matchesTimelineFilter(targetEntry, savedFilter)) {
    return {
      filter: savedFilter,
      targetEntry,
      clearedFilter: false,
    };
  }

  return {
    filter: EMPTY_TIMELINE_FILTER,
    targetEntry,
    clearedFilter: true,
  };
}

/**
 * Accessible result-count text for the Timeline filter live region.
 */
export function formatFilterAnnouncement(count: number, state: TimelineFilterState): string {
  const noun = count === 1 ? "entry" : "entries";
  if (count === 0) {
    return "No entries match the current filter";
  }
  const adjective = state.scope === "highlights" ? "highlighted " : "";
  const tagged = state.tags.length ? ` tagged ${state.tags.join(", ")}` : "";
  return `${count} ${adjective}${noun}${tagged}`;
}

/** Logo file name for an entry's tile, looked up by host, or by id when the entry has no host. */
export function entryLogo(
  entry: Pick<TimelineEntry, "id" | "host">,
  logos: Readonly<Record<string, string>>,
): string | undefined {
  return logos[entry.host ?? entry.id];
}
