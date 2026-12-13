```
          _      _            _             _ _
__      _(_) ___| | _____  __| | __ _  __ _(_) | ___
\ \ /\ / / |/ __| |/ / _ \/ _` |/ _` |/ _` | | |/ _ \
 \ V  V /| | (__|   <  __/ (_| | (_| | (_| | | |  __/
  \_/\_/ |_|\___|_|\_\___|\__,_|\__,_|\__, |_|_|\___|
                                      |___/
```

# wickedagile.com

Mike Parcewski’s personal home: writing on Medium, experiments at Wicked Labs and Wicked Bits, and the connections between them.

The homepage moves from Mike’s introduction through thinking, writing, practice, and background. The three newest Medium essays and the two peer experiments each have their own section. It keeps the Wicked typography, dark/light themes, and a complete no-JavaScript reading path. The five main sections fill the viewport below the shared header and snap into place. The footer uses its natural content height. Longer reading sections scroll within their own topic; native scroll chaining moves onward at the boundary. The thinking canvas fits a single screen. “Follow this thought” opens its connection notes in a side panel on desktop or a bottom sheet on phones, and “More ideas” opens the endpoint picker. Section links reset that topic to its beginning. `src/styles/chapters.css` owns the frame layout, and `tests/e2e/chapters.spec.ts` checks isolation, overflow access, wheel/keyboard navigation, and section links.

**`/#thinking`** is “A look inside my head,” embedded in the homepage. Three starting thoughts lead into a visual field of ideas, essays, tools, and Bits. Visitors can try another path, choose or drag points, and send a pulse directly on the canvas. The reading overlay holds the explained steps and share link, with Escape, focus containment, and focus restoration. Short screens use a compact path that keeps every stop visible. The introduction and footer link directly to this section. `/explore/` redirects here while preserving previously shared route parameters; without JavaScript, it provides a link home.

`src/components/ThinkingExplorer.astro` renders the experience. `src/data/explore.mjs` holds the editorial connections; each edge has an explanation. `src/lib/connection-paths.mjs` finds short routes through those explicit connections. No runtime AI or external fetch is involved. `npm run test:connections` checks every selectable pair, and `tests/e2e/explore.spec.ts` covers the interactions, responsive layouts, themes, copied links, keyboard use, dragging, and no-JavaScript fallback.

The previous interactive map remains at **`/connections/`** for existing shared links; it is not the promoted explorer. It retains the four frames (intro, graph, writing/bits, and Labs showcase), filters, threads, keyboard navigation, and detail panels. Previously shared map query links from the home route redirect to the new path. The graph’s source and behavior documentation below apply to that page.

## How it's built

- **Astro, static output, no client framework.** The page is HTML and CSS plus one script for the map
  (`src/scripts/map.js`; the layout code is ours, no graph library) and one for the hero's line
  (`src/scripts/braid-run.js`). It makes no request at run time.
- **The graph** is built before Astro runs, by `scripts/build-graph.mjs`, into `src/data/graph.built.json`:
  - the curated file `src/content/graph.json`: the threads (name, hook, stops, legs, the quotes that back each hook),
    the Related links, the map positions and short labels, the two door names (`labels`) and the hero;
  - the essays from the Medium feed, the bits (and, later, videos) from `bits.wickedagile.com/bits.json`, and the
    Work facts from the lab's exports (`wickedlabs.ai/data/products.json`, `capabilities.json`). Work facts are never
    typed here.
- **The sources** (`src/lib/sources.mjs`) are fetched at build time. Each falls back to the file this site last
  served (the build publishes what it used under `/data/`), then to a committed seed in `src/data/seed/`. The Medium
  feed carries only the newest ten posts, so the writing is the union of the live feed, the last served file and the
  seed; a post the feed cuts short keeps the text of its last complete copy. Each source passes a shape check of
  everything the build reads (ids are slugs, links plain https URLs, dates real) or the next one is used. The lab
  publishes its exports (wickedlabs.ai/data/products.json and capabilities.json, generated from the lab page), so the
  lab products seed is a snapshot of that export, kept as the last fallback; until bits publishes bits.json, its seed is
  the design's fixture. Medium essays are keyed by their post id (the hex
  at the end of the link), so a title edit keeps an essay's threads and links.
- **The build fails on any rule break**: unique ids, a position for every placed piece and a row for every Work mark,
  one edge kind per pair, the Platform placeholder with no edges and nothing but its name, a thread's Learn stops
  before its Work stops with a backing edge for every step, every hook quote found in its essay, every thread and
  Related link carrying `draft: true` or an approval `{by: operator, on: YYYY-MM-DD}`, short non-empty door names, one
  decided hero. A new post or bit lands in the tray (or the Learn list) and is listed as "not in a thread yet". Live
  data can still break a rule the curated file met (a topic that grows past four posts stops being a chain, and a thread
  step that stood on it loses its backing): then the build keeps the last served data, publishes that, and warns in
  the run, so the operator re-curates. A rule the curated file itself breaks fails the build.
  `npm run graph:selftest` proves the rules on broken copies of the inputs.
- **Draft marks are a render setting.** The threads and Related links stay `draft: true` in the data until the
  operator approves them; production hides every draft mark. `SHOW_DRAFTS=1 npm run build` shows them.
- **Door names are data.** `labels` in the curated file names the two doors; every visible use reads it, so "Work"
  becomes "Build" in one edit.

## Develop

```bash
npm install
npm run dev                         # builds the graph, then the dev server
WA_SOURCES=seed npm run build       # the graph from the seeds only (offline), then the static site in dist/
npm run preview                     # serve dist/
npm run graph:selftest              # the graph build's rules
# the e2e suites, as CI runs them: the renamed-door copy, then the site, both from the seeds, then the tests
export WA_SOURCES=seed && npm run build:renamed && npm run build && npm run test:e2e
```

## Tests

`tests/e2e/` (Playwright, Chromium) holds the ports of the design lane's suites; CI (`site-e2e.yml`) runs them on
Linux against the seed build:

| Spec | What it checks |
|---|---|
| `map.spec.ts` | the behaviour suite (test3): the data rules, hover, threads, filters, questions, phone, motion, fit, the review folds, no-JS, the hero, Learn, Work, the door names (with a renamed build), deep links, focus and the final review's folds |
| `oracle.spec.ts` | the layout oracle (audit3): the page's `__audit()` over 251 states at five viewports and both themes |
| `frames.spec.ts` | the frame rule: every frame centred and nothing cut off at five viewports; 40 px around the map at 1440x700 and 1280x660 |
| `chrome.spec.ts` | the family header and footer on this site |
| `smoke.spec.ts` | the render smoke: 19 states at 1440x700, 1280x660 and 390x844 in both themes, with no overflow, clipped text, fused words, contrast failures, requests to other origins or page errors |
| `v3.spec.ts` | the live page's smoke checks |

`window.__audit` (the layout oracle) and `window.__map` (the map's state and actions) are the hooks the suites drive.

## Deploy

GitHub Pages, from `.github/workflows/pages.yml`: on every push to `main`, nightly (so a new post or bit publishes
without a PR) and by hand. The deploy build fetches the live sources, runs the graph build and the layout audit
(the oracle and the frame rule), then publishes `dist/`. The custom domain is `public/CNAME` (`wickedagile.com`).

## Profile preview (December 2026)

The homepage introduces Mike, embeds “A look inside my head,” keeps “What I’m writing” as a section for Medium essays, and presents Wicked Labs and Wicked Bits under “What I’m putting into practice.” The explorer explains how the work connects; writing and practice provide direct destinations. Existing map URLs still resolve at `/connections/`, where the legacy behavior tests run.

This change is held on a review branch. Do not merge it or deploy it until Mike approves the site preview. Local preview: `npm ci`, `npm run build`, then `ASTRO_PREVIEW_BACKGROUND=1 npm run preview -- --host 127.0.0.1 --port 4336`. The profile homepage has responsive, keyboard, theme, no-JavaScript, and legacy-link checks in `tests/e2e/personal.spec.ts`.
