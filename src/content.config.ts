import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";
import { RESEARCH_STATUSES, TIMELINE_TAGS } from "./lib/timeline";

const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a quoted "YYYY-MM" month');

// Field shapes only. Cross-entry rules (unique ids, end after start) live in
// validateTimelineEntries() in src/lib/timeline.ts, which every page calls.
const timeline = defineCollection({
  loader: file("src/data/timeline.yaml"),
  schema: z.object({
    id: z.string(),
    date: yearMonth,
    end: yearMonth.optional(),
    title: z.string().min(1),
    placing: z.string().optional(),
    tags: z.array(z.enum(TIMELINE_TAGS)).min(1),
    star: z.boolean().default(false),
    host: z.string().optional(),
    research: z
      .object({ venue: z.string(), status: z.enum(RESEARCH_STATUSES), url: z.url().optional() })
      .optional(),
    competition: z
      .object({
        featured: z.number().int().positive().optional(),
        blurb: z.string().optional(),
        photo: z.string().optional(),
        alt: z.string().optional(),
      })
      .optional(),
    draft: z.boolean().optional(),
  }),
});

export const collections = { timeline };
