// The search index as a static JSON file (/search-index.json), built from the content.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { buildJournalList } from "../lib/journal";
import { entryHref, projectHref } from "../lib/projects";
import { filterPublished, isPublished, parseShowDraftsEnv } from "../lib/publish";
import { buildIndex, type SearchRecord } from "../lib/search";
import { formatEntryDate, validateTimelineEntries } from "../lib/timeline";

function placingPhrase(placing: string | undefined): string | undefined {
  if (!placing) return undefined;
  if (/^(1st|2nd|3rd|\d+th)$/i.test(placing)) return `${placing} place`;
  if (/^(Gold|Silver|Bronze)$/i.test(placing)) return `${placing} medal`;
  return undefined;
}

export const GET: APIRoute = async () => {
  const showDrafts = parseShowDraftsEnv(import.meta.env.SHOW_DRAFTS);
  const timeline = validateTimelineEntries((await getCollection("timeline")).map((e) => e.data));
  const projects = filterPublished(await getCollection("projects"), { showDrafts });
  const posts = filterPublished(await getCollection("posts"), { showDrafts });
  const notes = filterPublished(await getCollection("notes"), { showDrafts });
  const toolbox = await getCollection("toolbox");
  const pages = new Map(
    filterPublished(await getCollection("entries"), { showDrafts }).map((page) => [
      page.id,
      page.data.summary,
    ]),
  );
  const summaries = new Map<string, string>();
  for (const p of posts) if (p.data.summary) summaries.set(`/posts/${p.id}`, p.data.summary);
  for (const n of notes) summaries.set(`/notes/${n.id}`, `${n.data.role}. ${n.data.summary}`);
  const records: SearchRecord[] = [
    ...timeline.map((entry) => {
      const summaryParts = [
        entry.host && entry.host !== "[host?]" ? entry.host : undefined,
        entry.short,
        entry.research?.title,
        entry.research ? `${entry.research.status} at ${entry.research.venue}` : undefined,
        entry.competition?.name,
        entry.competition?.blurb,
        entry.detail,
        pages.get(entry.id),
        placingPhrase(entry.placing),
      ].filter((part): part is string => Boolean(part));
      const summary = [...new Set(summaryParts)].join(" · ");
      return {
        kind: "timeline" as const,
        title: entry.placing ? `${entry.title}, ${entry.placing}` : entry.title,
        href: pages.has(entry.id) ? entryHref(entry.id) : `/timeline#${entry.id}`,
        date: entry.date,
        meta: formatEntryDate(entry.date, entry.end, entry.separateMonths),
        tags: entry.tags,
        ...(summary ? { summary } : {}),
        ...(entry.draft ? { draft: true } : {}),
      };
    }),
    ...projects.map((project) => ({
      kind: "project" as const,
      title: project.data.name,
      href: projectHref(project),
      meta: "Project",
      tags: project.data.tags,
      summary: project.data.summary,
    })),
    ...buildJournalList(posts, notes).map((item) => ({
      kind: item.kind,
      title: item.title,
      href: item.href,
      date: item.month,
      meta: `${item.kind === "post" ? "Post" : "Note"} · ${formatEntryDate(item.month)}`,
      tags: item.tags,
      ...(summaries.has(item.href) ? { summary: summaries.get(item.href) ?? "" } : {}),
    })),
    ...toolbox.map((group) => ({
      kind: "page" as const,
      title: `Toolbox: ${group.data.name}`,
      href: `/toolbox#${group.id}`,
      summary: group.data.tools.join(", "),
    })),
    { kind: "page", title: "Projects", href: "/projects", summary: "Things I built" },
    { kind: "page", title: "Toolbox", href: "/toolbox", summary: "Tools and topics I've worked with" },
    { kind: "page", title: "About", href: "/about", summary: "Who I am" },
    { kind: "page", title: "Journal", href: "/journal", summary: "Posts and work notes" },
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
