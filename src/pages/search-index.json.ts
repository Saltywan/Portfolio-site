// The search index as a static JSON file (/search-index.json), built from the content.
// Projects, Journal and pages join here as they are built.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { isPublished, parseShowDraftsEnv } from "../lib/publish";
import { buildIndex, type SearchRecord } from "../lib/search";
import { formatEntryDate, validateTimelineEntries } from "../lib/timeline";

export const GET: APIRoute = async () => {
  const showDrafts = parseShowDraftsEnv(import.meta.env.SHOW_DRAFTS);
  const timeline = validateTimelineEntries((await getCollection("timeline")).map((e) => e.data));
  const records: SearchRecord[] = [
    ...timeline.map((entry) => ({
      kind: "timeline" as const,
      title: entry.placing ? `${entry.title}, ${entry.placing}` : entry.title,
      href: `/timeline#${entry.id}`,
      date: entry.date,
      meta: formatEntryDate(entry.date, entry.end),
      tags: entry.tags,
      ...(entry.host ? { summary: entry.host } : {}),
      ...(entry.draft ? { draft: true } : {}),
    })),
    {
      kind: "page",
      title: "Timeline",
      href: "/timeline",
      summary: "Papers, work, awards, competitions and events",
    },
  ];
  const index = buildIndex(records, { isPublished: (record) => isPublished(record, { showDrafts }) });
  return new Response(JSON.stringify(index), { headers: { "Content-Type": "application/json" } });
};
