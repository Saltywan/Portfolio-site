import { defineCollection, reference } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { HOME_COMPETITION_LIMIT, RESEARCH_STATUSES, STAR_LEVELS, TIMELINE_TAGS } from "./lib/timeline";

const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a quoted "YYYY-MM" month');
const link = z.object({ label: z.string().min(1), href: z.string().min(1) });

// Field shapes only. Cross-entry rules (unique ids, end after start) live in
// validateTimelineEntries() in src/lib/timeline.ts, which every page calls.
const timeline = defineCollection({
  loader: file("src/data/timeline.yaml"),
  schema: z.object({
    id: z.string(),
    date: yearMonth,
    end: yearMonth.optional(),
    /** True when date and end are two separate months, shown as "Jul, Oct". */
    separateMonths: z.boolean().optional(),
    title: z.string().min(1),
    short: z.string().min(1).optional(),
    placing: z.string().optional(),
    tags: z.array(z.enum(TIMELINE_TAGS)).min(1),
    star: z.enum(STAR_LEVELS).optional(),
    host: z.string().optional(),
    research: z
      .object({
        title: z.string().min(1).optional(),
        venue: z.string(),
        status: z.enum(RESEARCH_STATUSES),
        url: z.url().optional(),
      })
      .optional(),
    competition: z
      .object({
        name: z.string().min(1).optional(),
        blurb: z.string().optional(),
        photo: z.string().optional(),
        alt: z.string().optional(),
      })
      .optional(),
    /** One line under the title on the Timeline. Longer details go in src/content/entries. */
    detail: z.string().min(1).optional(),
    /** Other pages about the entry, shown as buttons on its Timeline row. */
    links: z.array(link).optional(),
    draft: z.boolean().optional(),
  }),
});

const site = defineCollection({
  loader: file("src/data/site.yaml"),
  schema: z.object({
    name: z.string(),
    brand: z.string(),
    tabTitle: z.string().min(1),
    description: z.string(),
    lastPatched: yearMonth,
    selectedCompetitions: z.array(z.string().min(1)).max(HOME_COMPETITION_LIMIT),
    email: z.string().refine((value) => !value.includes("@"), 'Write it as "name [at] domain [dot] com"'),
    nav: z.array(z.object({ key: z.string(), label: z.string(), href: z.string() })).min(1),
    elsewhere: z.array(link),
    tagline: z.string(),
    intros: z.array(z.string()).min(1),
    heroPhotos: z.array(
      z.object({ caption: z.string(), photo: z.string().optional(), alt: z.string().optional() }),
    ),
    facts: z.array(z.string()).min(1),
    about: z.object({
      blurb: z.string(),
      front: z.array(z.string().min(1)),
      facts: z.array(z.object({ label: z.string(), value: z.string() })),
    }),
    uniDivider: z.string(),
    logos: z.record(z.string(), z.string()),
    weather: z.object({
      mode: z.enum(["calendar", "off"]),
      seed: z.string().min(1),
      afternoonStorms: z.boolean(),
      rainyDays: z.array(z.number().int().min(0)).length(12).optional(),
      overrides: z.record(z.string(), z.enum(["sunny", "storm"])).optional(),
    }),
    meteor: z.object({
      mode: z.enum(["off", "always", "showers", "seeded"]),
      seed: z.string().optional(),
      nightsPerMonth: z.number().int().min(0).optional(),
    }),
  }),
});

// About page: the owner's own words. Photos show their label as a placeholder for now.
const aboutSection = z.object({ heading: z.string().min(1), paragraphs: z.array(z.string()).min(1) });
const aboutPhoto = z
  .object({
    /** Shown in the empty print while there is no photo. */
    label: z.string().min(1).optional(),
    caption: z.string().optional(),
    photo: z.string().optional(),
    alt: z.string().min(1).optional(),
  })
  .refine(({ label, photo, alt }) => (photo ? alt : label), "Needs a photo with an alt text, or a label");
const about = defineCollection({
  loader: file("src/data/about.yaml"),
  schema: z.object({
    intro: z.array(z.string()),
    story: aboutSection.extend({ photo: aboutPhoto }),
    outside: aboutSection.extend({ photo: aboutPhoto }),
  }),
});

// Toolbox: groups of tools, plus what is "postponed" (wanted, not learned yet).
const toolbox = defineCollection({
  loader: file("src/data/toolbox.yaml"),
  schema: z.object({
    /** Page order. Astro returns file() entries sorted by id, not in file order. */
    order: z.number().int(),
    name: z.string(),
    note: z.string().default(""),
    tools: z.array(z.string()).min(1),
  }),
});

// Projects: a file with a body gets /projects/<id>; without one the card links to `url`.
const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/projects" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      summary: z.string(),
      /** Opening line on the project page, when it should differ from the card summary. */
      lede: z.string().optional(),
      tags: z.array(z.string()).default([]),
      when: z.string().optional(),
      /** Month used for sorting. Undated projects stay at the end. */
      sortMonth: yearMonth.optional(),
      team: z.string().optional(),
      /** Timeline entry id of the event this project was made for (links the placing). */
      timeline: z.string().optional(),
      /** Other appearances of this project, such as awards at different events. */
      relatedTimeline: z.array(z.string()).default([]),
      url: z.url().optional(),
      links: z.array(link).default([]),
      image: image().optional(),
      imageAlt: z.string().optional(),
      featured: z.number().int().positive().optional(),
      backlog: z.boolean().default(false),
      draft: z.boolean().optional(),
    }),
});

// Entries: the longer story of a Timeline entry that isn't a project, at /timeline/<id>.
// The file name is the entry's id; the title, date, placing and links come from timeline.yaml.
const entries = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/entries" }),
  schema: z.object({
    /** Opening line on the page, and its description. */
    summary: z.string().min(1),
    draft: z.boolean().optional(),
  }),
});

// Notes: one per job. They feed the Front's Work rows, the Journal and /notes/<id>.
const notes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/notes" }),
  schema: z.object({
    title: z.string(),
    company: z.string(),
    timeline: z.string().optional(),
    role: z.string(),
    start: yearMonth,
    end: yearMonth.optional(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    logo: z.string().optional(),
    preview: z.string().min(1).optional(),
    summary: z.string(),
    draft: z.boolean().optional(),
  }),
});

// Posts: the Journal's writing. Drafts build only when SHOW_DRAFTS=true.
const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/posts" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    summary: z.string().optional(),
    project: reference("projects").optional(),
    draft: z.boolean().optional(),
  }),
});

export const collections = { timeline, site, about, toolbox, projects, entries, notes, posts };
