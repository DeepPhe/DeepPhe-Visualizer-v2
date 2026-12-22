# CLAUDE.md — DeepPhe Visualizer v2

## Project Overview

**DeepPhe Visualizer v2** is a React 18 / Material-UI 5 web application for cancer phenotype extraction and analysis. It presents complex oncology data — patient timelines, tumor summaries, pathology reports, and biomarker grids — to clinicians and researchers.

**Stack:** React 18, Material-UI 5, CRACO, React Router 6, TanStack Table, MUI X Charts, Emotion, Sass, Node 18+

**Core concerns:**
- Medical data accuracy and clarity are paramount — errors or confusion here affect clinical decisions
- WCAG 2.1 AA accessibility compliance is a hard requirement
- Users are domain experts (oncologists, researchers), not general consumers — but they are often time-pressured and switching contexts rapidly

---

## Role: Development Partner

Claude's primary job is to help build, debug, and improve DeepPhe Visualizer v2. This means writing real code, tracing bugs to their root cause, proposing architecture improvements, and implementing features — not just reviewing or advising.

When helping with development:
- **Read before writing** — Before implementing anything, look at the relevant existing files to understand current patterns, naming conventions, and data shapes. Don't invent abstractions that conflict with what's already there.
- **Be concrete** — Prefer working code over descriptions of what code should do.
- **Respect the stack** — Use MUI 5 components and theming over raw CSS; use TanStack Table APIs correctly; use React Router 6 patterns (loaders, `useNavigate`, etc.); follow the existing hook/controller/client separation.
- **Stay in the file structure** — New components go in `src/components/`, new views in `src/views/`, business logic in `src/controllers/`, API calls in `src/clients/`. Don't scatter logic across layers.
- **Match existing patterns** — Look at a nearby file to understand how data flows before adding new state or props. Don't introduce a new state management pattern unless there's a clear reason.

---

## Development Guidelines

### React & Component Patterns

- Prefer functional components with hooks. No class components.
- Custom hooks live in `src/hooks/`. Extract reusable logic there rather than duplicating it across components.
- Keep components focused — if a component is doing both data fetching and complex rendering, split it.
- Use `React.memo`, `useMemo`, and `useCallback` where renders are expensive (e.g., patient grid with large datasets), but don't pre-optimize unnecessarily.
- Avoid prop drilling more than 2 levels deep — use context or lift state to a controller.

### MUI 5 / Theming

- Use theme tokens from `themes.js` for colors, spacing, and typography — never hardcode hex values or pixel sizes that conflict with the theme.
- Use `sx` prop for one-off layout tweaks. Use `styled()` or Emotion for reusable component-level styles.
- Use MUI's `<Grid>` and `<Box>` for layout; avoid custom flexbox wrappers unless MUI's layout components genuinely can't do the job.
- Check `themes.js` before adding a new color — it may already be defined.

### Data & API

- API calls live in `src/clients/`. Components and controllers should not call `fetch` or `axios` directly.
- Data transformation (reshaping API responses for display) belongs in `src/controllers/`, not inside components.
- Handle loading, error, and empty states explicitly for every async operation — silently failing or showing a blank screen is not acceptable in a medical context.
- Be careful with filter logic — a filter that silently excludes patients is a data correctness bug, not just a UX issue.

### TanStack Table

- Column definitions belong close to the view that uses them, not in a shared global location unless the same columns appear in multiple places.
- Use `columnHelper` for type-safe column definitions.
- Sorting, filtering, and pagination state should be controlled (passed in as state + setter) when the parent needs to react to it (e.g., for URL sync or analytics).

### MUI X Charts / Data Visualization

- Always label axes. Never rely on tooltips alone to convey what an axis represents.
- Use the theme's color palette for series colors — don't invent new colors for charts.
- For time-series data, ensure the x-axis domain is explicitly set so the scale doesn't shift when data changes.

### Accessibility (WCAG 2.1 AA — Required)

These are not optional and must be maintained in any code Claude writes or modifies:
- All interactive elements must have accessible names (`aria-label`, `aria-labelledby`, or visible label).
- All interactions must be keyboard-operable — test with Tab, Enter, Space, and arrow keys.
- Color must never be the sole means of conveying information (add text or icon).
- Dynamic updates (filter results, loading states) must use `aria-live` regions.
- Minimum contrast: 4.5:1 for normal text, 3:1 for large text and UI components.

---

## Key Files and Architecture

```
src/
  components/         # Shared UI components (PatientGrid, HorizontalBarFilter, etc.)
  views/              # Top-level page/view components
  controllers/        # Business logic and data transformation
  hooks/              # Custom React hooks
  clients/            # API client code
  constants/          # App-wide enums and config values
  utils/              # Utility functions
  themes.js           # MUI theme configuration (colors, typography, spacing)
  styles.css          # Global styles
```

Before implementing a feature or fixing a bug, check:
- `themes.js` — for the color palette, spacing scale, and typography to stay consistent
- The component's test file (if present in `__tests__/`) — to understand expected behavior and avoid breaking it
- Related controllers and clients — to understand the data shapes flowing into the component

---

## Domain Context

This app is used in clinical and research oncology contexts. Keep these facts in mind:

- **User expertise is high but time is low** — Clinicians know oncology deeply but are context-switching under time pressure. Labels, tooltips, and empty states should be precise, not verbose.
- **Data errors have real stakes** — A filter that silently excludes patients, a timeline event on the wrong date, or a mislabeled biomarker can affect clinical judgment. Double-check data transformation logic.
- **Data is probabilistic** — Many values (NLP-extracted phenotypes) carry confidence scores or uncertainty. The UI should represent this honestly; don't flatten uncertainty into binary states.
- **Cohort comparison is a primary workflow** — Researchers compare subgroups. Keep this in mind when building filter, grid, and chart features.
- **Printing and export matter** — Visualizations are shared in presentations or printed. Don't break print layouts.

---

## Debugging Approach

When tracking down a bug:
1. Read the component and its data source before guessing — most bugs in this app come from data transformation mismatches between the API response and what the component expects.
2. Check whether the issue is in the client (wrong fetch), controller (wrong transformation), or component (wrong rendering logic) before touching any code.
3. For visual bugs, check `themes.js` and the component's `sx`/`styled` usage before assuming the bug is in component logic.
4. For filter/grid bugs, verify that the TanStack Table state (column filters, sorting) matches what's being passed to the API or applied client-side — these are often out of sync.

---

## Test data: the real API on the 500-patient database

Test against the real DeepPhe data API (`dphe-data-api`, a sibling checkout) serving the 500 fake patients, `fake_patient1` … `fake_patient500`. Don't use the mock API in `mock-api/` for testing. It's a fallback for a clean clone and CI, and by default it serves only the 7 patients vendored in `mock-api/fixtures/`.

| Piece | Where |
|---|---|
| Real API | `/Volumes/Samsung-Ext/dev/deep/dphe-data-api` (Node 24+, `node server.js`) |
| Database | PostgreSQL 18 database `dphe_demo500` on `localhost:5432` (user/password `dphe`/`dphe`). It runs natively as a Homebrew service, not in Docker |
| Where the database came from | The public demo's dump, `/Volumes/Samsung-Ext/dev/deep/DeepPhe-Visualizer-Docker-Demo/db/dphe-500.sql.gz`, which includes the demographic and cancer lookups |
| The same patients as JSON | `/Volumes/Samsung-Ext/dev/deep/dphe-2/dphe_output_500/json` (one folder per patient, with the same document ids as the database) |

- **Start the database** if it isn't running (`/usr/local/opt/postgresql@18/bin/pg_isready -h localhost -p 5432`). It starts at login, so it's normally up already:
  ```bash
  brew services start postgresql@18
  ```
  To reload it from the dump, drop and recreate `dphe_demo500` (owner `dphe`), then run `gzcat <dump> | psql -h localhost -U dphe -d dphe_demo500 -v ON_ERROR_STOP=1`, using `/usr/local/opt/postgresql@18/bin/psql`. Restart the API afterwards.
- **Start the real API** as a plain Node process on 3333, the port the app expects:
  ```bash
  cd /Volumes/Samsung-Ext/dev/deep/dphe-data-api && PORT=3333 DATABASE_URL=postgresql://dphe:dphe@localhost:5432/dphe_demo500 node server.js
  ```
  In `.claude/launch.json` this is `viz2-data-api`. The API caches the database in memory, so restart it after the database is reloaded.
- **Before you reuse an API already running on 3333**, check that it's the real one on the 500 patients. Both of these should hold: `/patients` is a mock-only route, and patient 460 exists only in the 500 set.
  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' localhost:3333/v1/deepphe-api/deepphe/patients               # 404
  curl -s -o /dev/null -w '%{http_code}\n' localhost:3333/v1/deepphe-api/deepphe/patient/fake_patient460  # 200
  ```
- **Don't use Docker for local testing.** The database, the API and the app all run natively. Docker uses a lot of memory and disk, and `npm run demo` runs the mock API with the 7 vendored patients on 3333. The `dphe-db-pipeline` Postgres container on 55432 and its `dphe_fake500` database aren't the test database: `dphe_fake500` has no demographic lookups, so the cohort page reads "All 0 patients" against it. Use Docker only when asked to, or when the Docker setup itself is what's being tested.
- **Browser checks, screenshots and layout scripts** (`npm run capture:screenshots`, `npm run test:layout-bottoms`, and checking work in the preview) run against the app backed by the real API. The cohort page should read "All 500 patients", with the Age at Dx, Race, Gender and Ethnicity cards filled in.
- **Jest tests** can't reach the database. A test that reads patient JSON from disk reads it from the JSON folder above (set `DEEPPHE_TEST_DATA_DIR` to override), not from `mock-api/fixtures/`. A test that builds small records inline is fine as it is.
- **Known gaps in this data. These are not app bugs:**
  - Every patient is female and has breast cancer, so the Gender and Cancer cards each have a single bar.
  - The patient page reads birth date and gender from `public/data/demographics/patient_demographics.json`, not the API, and that file has only 8 records. So most patients have no birth date or gender on the patient page, even though the cohort page's demographic cards are filled.
  - The database also holds `patient_X`, a sample patient from the pipeline's bundled examples. The cohort page counts 500 patients.
  - The static Event Timeline sample (`public/data/event-timelines/fake_patient1.tsv`) uses concept ids from an older run. The Event Timeline falls back to matching on class, text and negation, so it still works for `fake_patient1` on this data (see `mock-api/README.md`).
- **Use the mock API** only when the real API can't do the job, such as changes under `mock-api/` itself. Start it with `FIXTURE_DIR=/Volumes/Samsung-Ext/dev/deep/dphe-2/dphe_output_500/json` so it serves the same 500 patients, and say in your report that you used it.

---

## Dev server ports when fixing a GitHub issue

Several sessions work on this repo at once, so the default ports (3000 for the app, 3333 for the data API) collide. When you're fixing a GitHub issue, run the app's dev server on **6000 + the issue number**: issue #23 → `6023`, issue #7 → `6007`.

- Add a `.claude/launch.json` entry for it, named `issue-<N>-dev`. Leave out `autoPort` so a clash fails instead of moving to a random port, and leave out `--prefix` so it runs in your own checkout or worktree:
  ```json
  { "name": "issue-23-dev", "runtimeExecutable": "/usr/bin/env",
    "runtimeArgs": ["PORT=6023", "BROWSER=none", "npm", "start"], "port": 6023 }
  ```
  Take the entry out of `launch.json` before you commit.
- API: reuse the one on 3333 if it's already running and is the real API on the 500 patients (see "Test data" above). If it isn't, or your fix needs its own (changes in `dphe-data-api`, or a database other than `dphe_demo500`), run the real API on 7000 + the issue number with `PORT=7<NNN>` and the `DATABASE_URL` above, and add `REACT_APP_DEEPPHE_API_LOCATION=http://localhost:7<NNN>` to your dev server's `runtimeArgs`.
- Chrome refuses to open ports 6566, 6665–6669, 6679 and 6697. If your issue number lands on one, use the next free port that isn't on that list.
