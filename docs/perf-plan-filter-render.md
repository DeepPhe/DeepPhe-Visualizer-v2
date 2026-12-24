# Filter page load: render-performance plan

Written 2026-11-10. The goal is to make the filter page (`src/views/filters.jsx`, `FiltersView`) usable sooner after load, **without changing anything it shows**.

## Where the time goes today

These are measured numbers. Production build `d3c45f9` on deep, loaded through an SSH tunnel on a heavily loaded Mac:

- **API:** after `dphe-data-api` 996cbcc, the server is no longer the bottleneck. A 200-query count batch takes about 12 ms.
- **When the page is ready:** "Loading filters…" goes away at about 9 s. The main thread is blocked for about 6 s of that.
- **Commits:** `FiltersView` commits 15–17 times during load. In the dev build each heavy commit takes 0.4–2.8 s, which is roughly 3–5× the production cost.
- **Row counts:** the page queues 12,161 row counts. Before commit `2abae45` it queued them twice. `2abae45` (this branch) dedupes the pass and sends 25 requests instead of 122. On its own it did **not** make the page ready sooner, because rendering dominates.

What's already in place: `FilterSectionCard` and `HorizontalBarFilter` are `memo`'d. `HorizontalBarFilter` already virtualizes its rows (`visibleRowRange`). `stabilizeStyle` caches some style objects. React 18 with `createRoot` already batches state updates automatically.

## Likely causes, to confirm with the profiler before fixing

1. **`memo` is defeated by props that are new on every render.**
   - Known: `getCardSx()` returns a fresh object on every call. The `classChartDataForRender` / `*WithIncludedByClass` arrays are rebuilt for **every** class whenever any count changes. Some JSX passed down is created inline.
   - Consequence: every card, and possibly every `HorizontalBarFilter`, re-renders on every `FiltersView` commit.
2. **Heavy work in the `FiltersView` render body.**
   - What: `buildSectionLayout(...)` for every section, `stabilizeStyle` (a `JSON.stringify` per card per render), `getAttributeFilterChartData`, and the `renderOmopFilterSet` / `renderAttributeFilterCards` closures.
   - When: all of it reruns on every commit, including commits that only change a measured height.
3. **Measure → setState → re-render loops.**
   - What: card measurement state (`cardDesiredHeightByKey`, `cardRowMetricsByKey`, measured heights), the `ResizeObserver` reveal gate, and MUI `Masonry` re-layout.
   - Each measurement round can cost a full `FiltersView` commit, plus browser layout and paint that the React Profiler does not show.
4. **State that initializes in separate commits after the data loads.** This covers the selection, sort-mode and expanded-parent syncs. The fix for the count pass is in `2abae45`; the extra renders remain.

## Plan

### Phase 0: measure (this decides what gets done)
- **React Profiler:** add a `<Profiler id="FiltersView">`, gated behind `?profile=1` or `REACT_APP_PROFILE`. It logs each commit's `actualDuration` and the commit count. In development, also record per-component render counts (a small counter hook, or the Profiler `id` on cards).
- **Production profiling build:** in `craco.config.js`, alias `react-dom$` → `react-dom/profiling` and `scheduler/tracing` → `scheduler/tracing-profiling`, only when `REACT_APP_PROFILE=1`. That way production numbers are measurable.
- **Browser-side metrics,** read from the page with JS and nothing else:
  - `readyAt`: when "Loading filters…" goes away.
  - Total main-thread blocked time: a setInterval lag sampler, counting gaps over 60 ms.
  - Number of `count/batch` requests.
  - React commit count and the sum of `actualDuration`.
  - Blocked time minus React time approximates layout, style and paint (Masonry and ResizeObserver).
- **Variance:** the Mac is often heavily loaded (VMware), so every comparison is A/B back to back. Run at least 3 alternating runs per variant and compare medians.

### Phase 1: stop wasted re-renders (lossless)
- **Stable card props:** memoize or stabilize every prop passed to `FilterSectionCard` and `HorizontalBarFilter`.
  - `getCardSx` → cached per (index, theme custom); route it through `stabilizeStyle`, or a `useMemo` map.
  - `contentAreaSx` → already stabilized; check it.
  - Inline objects, arrays and closures → hoist or memoize them.
- **Per-class identity in `*WithIncludedByClass` (omop/attributes/concepts):** reuse the previous class array, and the previous row objects, when that class's counts and dot IDs did not change. Only cards whose numbers changed should re-render.
- **Verify the result:** during load, only cards whose inputs actually changed render (Profiler render counts).

### Phase 2: fewer commits during load
- **Measurement storms:** coalesce measurement updates (`cardDesiredHeightByKey`, row metrics, measured heights) into one state update per animation frame, and skip `setState` when nothing changed (shallow-equal). Make sure `ResizeObserver` callbacks don't trigger state for sub-pixel changes.
- **Load-time syncs:** initialize the selection, sort-mode and expanded-parent state in the same update that delivers the class lists, or derive it during render, instead of in follow-up effects.
- **Render body:** move `buildSectionLayout` and the per-section render preparation into `useMemo`s keyed on their real inputs.

### Phase 3 (only if Phases 1–2 aren't enough): layout cost
- **Masonry:** if blocked time minus React time is still large, look at `@mui/lab` `Masonry` re-layout during load. Options: freeze the layout until the reveal, or use precomputed columns (`useColumnWrappers` already exists).

### Batching from `2abae45`
- **What to keep:** the dedupe, the cancellation, and the larger cache.
- **What to test:** chunk size and concurrency (500×4 against 200×1) as part of the A/B. Keep whichever is faster or equal.

## Must not change
- **Data shown:** every count, every patient-ID dot, the ordering, the filter semantics, and what is shown when.
- **How to check it:** after the page is ready (and after a scripted filter selection), hash the text of each filter card, old build against new, and compare. Print only hashes and counts, never page text.
- **Scope:** no new dependencies unless clearly justified. Don't change the API. Don't touch the main worktree's uncommitted work.

## Done means
- **Tests:** all existing tests pass, and new tests cover any changed logic.
- **Same output:** the card-text hashes of old and new match, after load and after the scripted selection.
- **Faster:** the median `readyAt` and the median blocked time both improve in back-to-back production A/B against `d3c45f9`.
- **Deployed:** the result is live on deep (`VIZ_TAG`), or it's rolled back with numbers if it doesn't improve.

## Results (2026-11-11)

Commits on `perf/fewer-count-batches`: `deab329` (profiling hooks, stable rows, counts sent before the cards mount) and `a4cc1a2` (theme provider fix, streamed first count pass). `a4cc1a2` is what is live on deep.

### What the profiler showed (production profiling build, same page)
- `2abae45` before this work: 18–22 `FiltersView` commits, 521 chart renders, React time 4.5–7.7 s of 5–16 s blocked. The two biggest commits were a full re-render of all ~65 cards right after mount (1.1 s) and the same again when the counts landed (1.1–3.1 s).
- **Root cause found with a render-cause counter:** `ThemeProvider` from `@mui/material/styles` copies the theme on every render, so every `FiltersView` commit gave every themed component (all Boxes, Tooltips, all 65 charts) a new theme and re-rendered them. That defeated the `memo`s on the cards and charts completely. Fixed by using the system `ThemeProvider` (`StableThemeProvider.jsx`, with a test that shows the material one does re-render consumers).
- After the fixes: 26 commits but only 219 chart renders; React time about 2.7 s. Remaining cost is the first mount of ~65 charts (about 1 s, mostly one MUI `Tooltip` per visible row) and rendering the dots.

### What changed
- Profiling: `renderProfile.jsx` (Profiler, render counters, prop-diff and render-cause counters), `?profile=1` or `REACT_APP_PROFILE=1`, craco aliases `react-dom` to its profiling build when `REACT_APP_PROFILE=1`. Inert otherwise.
- `includedRows.js`: rows and class arrays keep identity unless their count or dots changed (tests compare against the old mapping).
- Selection, expanded-parent and sort-mode syncs return the previous state when nothing changed; empty selections share one array.
- Compact-density label/sort arrays are cached per class.
- The row-count pass is started before the sections mount (one extra cheap render), so the requests overlap the mount.
- The first count pass (grid still hidden) applies chunks as they arrive, at most every 150 ms; later passes still apply everything at once. `fetchDeepPheFilterCountBatch` got an `onChunk` callback.

### Not done, and why
- Batch size and concurrency: kept 500 x 4. 500 x 8 was no better in the (very noisy) local comparison; the browser limits HTTP/1.1 to 6 connections anyway.
- Measure-then-setState cascade (Phase 2) and Masonry (Phase 3): after the theme fix the cascade commits cost about 30-80 ms each, so left alone.
- Not touched: `HorizontalBarFilter` internals (a `Tooltip` per row makes the first mount ~1 s; per-render normalize and sort for classes with hundreds of rows, about 18 ms each). These are the next things to look at.

### A/B on deep, production builds, back to back (fresh visible tab per run; load average 3.4-4.7)
| run | d3c45f9 readyAt / blocked | a4cc1a2 readyAt / blocked |
|---|---|---|
| 1 | 8032 / 4328 ms | 6667 / 2858 ms |
| 2 | 8557 / 3318 ms | 6427 / 2944 ms |
| 3 | 11060 / 3360 ms | 6488 / 2673 ms |
| median | 8557 / 3360 ms | 6488 / 2858 ms |

Note: `d3c45f9`'s readyAt is when the grid is shown *without* the dots for ~12,000 rows (its 6 s safety timer fires first); `a4cc1a2` shows the grid only after the counts and dots are in. Batches: 122 (d3c45f9) vs 25.
Measuring in the Browser pane's hidden tab gave 3-5x slower and very noisy numbers for every build (timers and animation frames throttled); those runs were discarded.

### Equivalence (per-card hashes of text, row count, selected rows, patient-dot IDs; plus a layout hash), live d3c45f9 vs a4cc1a2, same tab
- After load, all dots in: content `fc0d8379c8`, layout `cbd82cd4f1` for both.
- After selecting the first row of the third card and letting the counts settle: content `8aea01fdf7`, layout `29c97a91b0` for both.

## Selection counts (2026-11-11)

Goal: after the user picks a filter, show the "included" numbers (`123 / 456`) sooner, with the same final numbers.

### Where the time went (a4cc1a2, production, through the tunnel, 800x470 viewport)
First selection (first row of the third card), about 19,000 row counts, 38 batches of 500:
- 1.2-1.4 s from the click to the first request: the selection render itself (every card redrawn with numerators) runs before the count effect.
- 2-3 s of network for the 38 batches (4 at a time, about 400 ms each on this link; 90 KB of request JSON per batch, 58 KB gzipped back).
- Then ONE update that applied all results at once: 1.0-1.1 s main-thread block. Every numerator appeared only then.
A second selection and a deselect: 36-37 batches, request at about 150-250 ms, all numbers at 3.4-4.1 s.
Network speed varied a lot during the day (the same pass took 3 s to 23 s); only back-to-back runs are comparable.

### What changed
- Every count pass (not just the first) applies results as chunks arrive. The first update goes out at once, later ones with growing gaps (300 ms steps, at most 1.2 s). Each handler checks the pass is still current (pass id plus the cancel flag), so a replaced pass cannot overwrite a newer one. The end state is still written in full when the pass finishes.
- Requests go in display order: the top 40 rows of cards on screen, then the rest of those cards, then everything else (`countRequestOrder.js`). Order only; every row is still asked once.
- The cards read the included counts through `useDeferredValue` once the page has been revealed. A click commits at once, so the request starts after about 0.3 s instead of 1.3 s, and the redraw can yield to arriving responses.
- Request bodies are sent gzipped when the browser has `CompressionStream` (500 queries: 90 KB to 1.7 KB). A server that refuses falls back to plain JSON.
- API `MAX_BATCH_SIZE` 500 to 5000 (dphe-data-api 4fccadf). The viewer sends one chunk of 500, then chunks of 2000: 11 requests instead of 38. Against an API that still caps at 500, the refused chunk is resent in pieces of 500.

### A/B (production builds on deep, back to back, same tab, fixed 800x470 viewport, ms after the click)
| step | a4cc1a2 first = all (3 runs) | new first (3 runs) | new all (3 runs) |
|---|---|---|---|
| select, third card | 4482, 4357, 5535 (median 4482) | 2216, 2084, 2066 (2084) | 4000, 3480, 3399 (3480) |
| select, seventh card | 3751, 4091, 4106 (4091) | 541, 579, 554 (554) | 2174, 2205, 2111 (2174) |
| deselect | 3950, 3383, 3888 (3888) | 256, 237, 237 (237) | 2626, 2539, 2476 (2539) |
Main-thread blocked time (medians over the same runs): 3138 / 1558 / 1981 ms before, 2632 / 1284 / 2006 ms after.
What is left after the network is done (about 1 s) is client rendering of the changed cards (a Tooltip per visible row), the next thing to look at.

### Equivalence
Per card (text, patient dots, row count, selected rows, disabled rows) after each of: select third card, select seventh, deselect seventh, deselect third. Old and new: 0 of 65 cards differ in all four steps. Card heights come out as 194 or 212 px depending on the run, for the old build as well (layout timing), so heights are not compared. Hashes also depend on the viewport size.

## Collapsible sections (2026-11-11)

> Since #80 there are no concept groups or **More cards** buttons: every card of a section is in one grid. The rest of this part still holds.

Goal: let the user fold filter sections, with the concept cards folded by default, and make a folded section cost nothing: no cards mounted, no row counts asked.

### What a "section" is
The page has no separate concept sections: a filter set mixes attribute and concept cards (only "Uncategorized Concepts" is concepts alone). So:
- every filter set is a section (id = the set id; omop and attribute/concept sets with the same id, such as cancer-type, are one section because the second is drawn inside the first);
- a set with concept cards among other cards also has a **concept group**, id `<set id>#concepts`, with its own button; its cards are in a grid of their own below the set's other cards;
- default rule (`collapsibleSections.js`): concept groups and concept-only sets are collapsed, everything else open. A set's `defaultExpanded: false` would collapse it too (none is configured).

### Behaviour
- Header: the label is a `button` inside the `h2` with `aria-expanded`, `aria-controls` (the section's grid id) and a chevron. The concept group's button is below the set's other cards and names its cards ("More cards: Disease or Disorder, Neoplasm", plus "2 selected"). A folded section shows "N cards" and "N selected", counted from the selection state, not from counts. Buttons are real `button`s, so Enter and Space work; focus shows an outline.
- Persistence: `localStorage` key `dphe.filters.collapsedSections.v1`, `{ "<id>": true|false }` (every user choice, both ways). Every read and write is in try/catch, a damaged value is ignored, ids that no longer exist are ignored, sections that are new use the default rule.
- Folded = not drawn: only the header is rendered (no Masonry, no layout planning, no card measurement, no reveal-gate wait). Selections stay in `activeFilters`, so they keep filtering every other card, the chips and the patient list.
- Row counts: the count effect works on `visibleChartClassRows` (cards that are drawn), so collapse state is part of the pass signature. The patients with any of a card's values (for the reason under its total) are asked for the same way, once per card, after the first counts are in. Opening a section adds only its rows to the next pass; the rows of the open sections come from the row-count cache.
- Cache and in-flight work (`filters.jsx`): a chunk that arrives after its pass was replaced is no longer dropped but written to the cache (the new pass finds it there); rows the cache answers are shown at once while the rest is fetched, so other sections' numbers do not fall back to plain counts. This is tested (the test fails without the cache write).
- Outer layout: the lanes are balanced into columns from measured heights. After the user folds or unfolds a section the lanes keep their columns (`buildFixedColumnMasonryLayout`) instead of being balanced again, so nothing else jumps. A change of data, density or column count balances again.
- Not done: the optional "Expand all / Collapse all" in the toolbar.

### A/B on deep (production builds, back to back, load average 3.4-4.8, iframe harness at 800x470, fresh frame per run)
Old = `33355e8`, new = `380bdce`, defaults (concepts folded), three alternating runs, median in brackets.

| step | old | new |
|---|---|---|
| ready ("Loading filters" gone), ms | 3833, 4472, 4317 (4317) | 2603, 2233, 2065 (2233) |
| main thread blocked until ready, ms | 3141, 3745, 3592 (3592) | 1853, 1749, 781 (1749) |
| blocked in 12 s, ms | 3431, 4431, 4241 (4241) | 2089, 2065, 1738 (2065) |
| count batches at load / response bytes | 7 / 376-399 KB | 4 / 148-150 KB |
| select third card: first numerators / all, ms | 2090, 2060, 1600 / 3576, 3585, 3508 (2060 / 3576) | 1821, 1733, 1796 / same (1796) |
| select seventh: first / all, ms | 213, 205, 213 / 2147, 2097, 2171 (213 / 2147) | 119, 120, 123 / 927, 990, 913 (120 / 927) |
| deselect seventh: all, ms | 2561, 2597, 2652 (2597) | 1122, 1129, 1073 (1122) |
| blocked after the three clicks (median), ms | 2633 / 1240 / 1839 | 1471 / 604 / 1013 |
| batches per click | 11, 10, 10 | 6, 5, 0 (deselect was answered from the cache) |

Opening the staging concept group (5 cards, a selection active), three runs: cards on screen after 207, 197, 178 ms (197), all numbers and dots after 490, 492, 542 ms (492), 2 batches, 180-210 ms blocked. With every section open the new build matches the old one (one run: ready 4202 ms, blocked 2690 ms at ready, 7 batches, same click timings), so the saving comes from the cards that are not drawn.

### Equivalence (per-card hash of text outside the rows, the first six rows' text, patient dots, selected and disabled flags, number of selected rows; keyed by section and title)
How many rows are drawn depends on the card height, which varies run to run, so only the first six rows are hashed. Old build against itself: 65 of 65 equal.
- All sections open (new) against old, after load and after each of select Gender, select Topography major, deselect it, deselect Gender: 65 of 65 equal in all five states.
- Defaults (new) against old, same five states: the 31 cards that are drawn are equal in all five states (the 34 concept cards are not drawn).
- Select a Lymph Node row with everything open (65 of 65 equal), fold the staging concept group (the other 60 equal), then fold Pathology & Grade as well (the other 56 equal).

### Rollback
Live: viz `380bdce`, API `4fccadf` (unchanged). Previous: viz `33355e8`. Switch back by setting `VIZ_TAG=33355e8` in `~/viz-serve/.env` and `docker compose up -d viz`.
