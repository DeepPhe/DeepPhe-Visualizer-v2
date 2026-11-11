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
