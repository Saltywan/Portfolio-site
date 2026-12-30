# saltywan.com

My personal site: projects, competitions, work notes and a timeline. Live at [saltywan.com](https://saltywan.com).

Built with [Astro](https://astro.build) and [Bun](https://bun.sh).

```bash
bun install
bun run dev      # local server at http://localhost:4321
bun run check    # formatting, lint, types and unit tests
bun run build    # static files in dist/
bun run test:e2e # browser tests on the built site
bun run deploy   # build, check and publish (needs a Cloudflare login)
```

- `src/data/` and `src/content/`: the text and data
- `public/_headers`: security and caching rules
- `cloudflare.config.ts`: hosting settings for Cloudflare Workers
