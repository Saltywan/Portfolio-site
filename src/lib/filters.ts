/** Within a group, any selected tag matches. Across groups, every group must match. */
export interface FilterGroup {
  readonly label: string;
  readonly tags: readonly string[];
}

export function collectionGroups(tags: readonly string[]): FilterGroup[] {
  const activity = new Set(["Competition", "Hackathon", "Research", "Work", "Award", "Program", "Hobby"]);
  const context = new Set(["Uni", "Before uni"]);
  return [
    { label: "Topics", tags: tags.filter((tag) => !activity.has(tag) && !context.has(tag)) },
    { label: "Activity", tags: tags.filter((tag) => activity.has(tag)) },
    { label: "Context", tags: tags.filter((tag) => context.has(tag)) },
  ].filter((group) => group.tags.length > 0);
}

export function matchesTags(
  tags: readonly string[],
  selected: readonly string[],
  groups: readonly FilterGroup[],
): boolean {
  return groups.every(
    (group) =>
      !group.tags.some((tag) => selected.includes(tag)) ||
      group.tags.some((tag) => selected.includes(tag) && tags.includes(tag)),
  );
}

export function toggleTag<T extends string>(selected: readonly T[], tag: T): T[] {
  return selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag];
}

// Count each option with the other groups still active, so a second choice can widen a group.
export function tagCounts(
  items: readonly (readonly string[])[],
  selected: readonly string[],
  groups: readonly FilterGroup[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const group of groups) {
    const other = selected.filter((tag) => !group.tags.includes(tag));
    const eligible = items.filter((tags) => matchesTags(tags, other, groups));
    for (const tag of group.tags) counts.set(tag, eligible.filter((tags) => tags.includes(tag)).length);
  }
  return counts;
}

/** Stable for equal months. Keep undated items last in both directions. */
export function compareMonths(a: string | undefined, b: string | undefined, oldest: boolean): number {
  if (!a || !b) return Number(!!b) - Number(!!a);
  return oldest ? a.localeCompare(b) : b.localeCompare(a);
}

export function readTags(params: URLSearchParams, allowed: readonly string[]): string[] {
  return [...new Set(params.getAll("tag").filter((tag) => allowed.includes(tag)))];
}

export function writeTags(params: URLSearchParams, tags: readonly string[]): void {
  params.delete("tag");
  for (const tag of tags) params.append("tag", tag);
}
