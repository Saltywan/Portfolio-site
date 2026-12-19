/**
 * Single shared visibility rule for routes, lists, sitemap, search index and backlinks.
 * Drafts fail safe: excluded unless `showDrafts` is explicitly `true`.
 */

export type Publishable =
  | { readonly draft?: boolean | undefined }
  | { readonly data: { readonly draft?: boolean | undefined } };

export interface PublishOptions {
  readonly showDrafts?: boolean;
}

function isDraft(item: Publishable): boolean {
  if ("data" in item) {
    return item.data.draft === true;
  }
  return item.draft === true;
}

/**
 * Returns whether an item should be included in the built site.
 * Works with both plain records (`{ draft }`) and Astro collection entries (`{ data: { draft } }`).
 */
export function isPublished(
  item: Publishable,
  options: PublishOptions = {},
): boolean {
  if (options.showDrafts === true) {
    return true;
  }
  return !isDraft(item);
}

/**
 * Filters a list of items using the shared `isPublished` rule.
 */
export function filterPublished<T extends Publishable>(
  items: readonly T[],
  options: PublishOptions = {},
): T[] {
  return items.filter((item) => isPublished(item, options));
}

/**
 * Parses `SHOW_DRAFTS` from an environment value without coercion.
 * Only boolean `true` or exact string `"true"` enables drafts.
 */
export function parseShowDraftsEnv(
  value: string | boolean | undefined,
): boolean {
  return value === true || value === "true";
}
