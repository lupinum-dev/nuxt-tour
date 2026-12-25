# Decisions

A short, dated log of choices a future maintainer or agent might otherwise undo.
Add one line per decision: `Dn (YYYY-MM-DD): decision — why.` Replace a line
when a decision changes; git keeps the history.

- D1 (2026-10-06): Adopt the Lupinum OSS `nuxt-module` standard — one release, security and CI setup for every Lupinum repository, so fixes to the standard apply everywhere. Changesets and `release.yml` replace `publish.yml` and changelogen. `CHANGELOG.md` keeps its old sections below the new ones.
- D2 (2026-10-06): CI runs the browser journeys in five Playwright projects and the packed consumer at the oldest and newest Nuxt and Vue, one on Windows — tours depend on engine-specific layout, focus and motion, and the oldest peer versions are a promise to users. The final `ci` job needs all of them. `pnpm verify` runs Chromium only, so it stays usable on a laptop.
- D3 (2026-10-06): Keep `docs/scripts/vercel-ignore.mjs` instead of the starter's inline `ignoreCommand` — the docs import the module from `src/`, so a change there must redeploy the site.
- D4 (2026-12-24): The docs run on Ginko 0.19 with flat pages, and a page with a live demo links the source of the demo — the old docs line is retired and breaks with the current Vite; copying 700 lines of demo source into the agent Markdown needed a plugin, a virtual module and a check of its own.
- D5 (2026-12-24): Nuxt 5 is accepted (`^5.0.0-0`) and called a preview until its stable release; CI tests one pinned alpha, moved by hand — a range without a test is a guess, and an unpinned alpha breaks CI without a change of ours. The runtime does not import `vue-router`: Nuxt 5 does not install it for an app without pages.
- D6 (2026-12-24): The size limit of the default UI is 32 KiB gzip (was 31) — 21 bytes were left, and a route function is needed for localized and record pages. Raise it again only for a feature, never to pass CI.
