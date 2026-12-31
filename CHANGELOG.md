# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **Filter page**: new sections, with the cards of each in order of importance, from Demographics to
  Possible Comorbidities. There are no more **More cards** buttons: every card is in view (#80)
- **Filter page**: 23 types of concept that are rarely used to choose patients, such as Body Part and
  General Qualifier, no longer have a card. They are still in the Document Viewer (#77)
- **Clinical Course of Disease** and **Test Results** are one card each instead of two. A value is
  listed once, and a patient who has it in either list is counted once (#78, #79)
- **Cancer card**: lists the diagnoses from OMOP, the ones DeepPhe found in the notes, or both, with
  each value's source marked. It replaces the Neoplasm card (#84)
- **Filter page**: the HER2 IHC Score card (0, 1+, 2+, 3+) is gone. DeepPhe has no attribute of that
  name: the card was made from the values of its HER2 Test Results. The HER2/Neu Status and Test
  Results cards are unchanged (#61)
- The three combined cards need a matching dphe-data-api; with an older one the cards stay separate
- **Filter page**: a **Sort** box in the toolbar sorts the values in every card, alphabetically or by
  count, and reverses the order. Your browser remembers it. A card can still be sorted on its own in
  its Filter Details dialog. Behavior, which used to start sorted by count, now follows the box too
- **Filter page**: cancer values and tumor values are counted and filtered separately, and each card's
  title says which it shows, such as "Grade (Cancer)" and "Grade (Tumor)". Location, both Topography
  cards, Laterality, Grade and Test Results used to add the two together (#62). This needs a
  database loaded with the matching dphe-db-pipeline and dphe-data-api; with older ones the cards
  stay as they were
- **Low confidence**: findings below the confidence level no longer stand out. In the Document Viewer's
  text they read as plain text. In its concept list and in the Patient Summary they are hidden, a line
  says how many, and a button shows them and hides them again (#85). This replaces the grey boxes with
  dashed outlines (#48, #52)
- **Document Viewer**: the confidence filter always works by concept, so all mentions of a concept are
  highlighted or none are. The **By Mention** option is gone, and the chart counts concepts (#86)
- **Document Viewer**: each family of concept groups has one color that is easy to tell from the others,
  also for color-blind readers. It is the same in the text, the concept list, the Group Filter and the
  chart. The legend shows each color once with the names of its groups, and a thin line separates
  touching mentions of two groups that share a color. The red ⊘ on negated text is on a white disc, so
  it shows on every color and theme, and stays beside the last word of a mention that wraps (#19)
- **Patient Summary**: the "historic" and "uncertain" labels are gone, and historic findings have the
  same color as others, on the patient page and in an expanded row of the Selected Patients table. Every
  finding is still listed, and "negated" stays (#49)
- **Patient View**: opens with no document open, so the Document Viewer no longer covers the timelines.
  The most recent document used to open by itself (#54)
- **Patient dots**: a row whose dots would touch is a plain bar. In narrow cards such dots ran together
  into a white bar (#58)
- **Patient dots**: where dots are close together, a click lists the row's patients, starting at the
  nearest one, instead of opening whichever dot was on top
- **Patient timelines**: an **Unlink** button beside either timeline's date slider lets each one zoom
  and pan on its own. The same button links them again, at the dates of the timeline you press it
  in (#44, #91)
- **Patient Document Timeline**:
  - Episode markers are larger, in new colors that differ in lightness as well as hue and stay
    apart for color-blind readers. Documents with an unknown episode are now a black or white X,
    which doesn't blend into the row's line (#89)
  - The open document's marker has a gap between it and its outline, so the outline shows around
    every color (#89)
  - The key lists the episodes in the order of care, with Unknown last (#87)
  - The key always lists all six episodes. One with no documents reads "(0)", is dimmed and can't be
    clicked (#88)
  - Click an episode in the key to hide its documents, and again to show them. A note at the start
    of the key says how many documents are hidden
  - The title, the key and the controls fit on one line at 1440 pixels. In a narrower window the key
    gets shorter before it moves to its own line (#90)
  - A symbol in the key explains, in a tooltip, that stacked markers are separate documents (#90).
    It is also a button that collapses the stacks: documents of one type and episode that overlap
    become one marker with their number, and the rows get shorter. Click that marker to list its
    documents and open one (#43)
  - Rows are only as tall as their own stacks. Documents of different types on one date used to make
    every row taller
  - The date range line under the chart is gone; the date axes already show the range (#65)
  - The "Selected:" line under the chart is gone. The Document Viewer shows the open document's
    episode under its name instead, however the document was opened
- **Filter cards**:
  - Each card ends with a **Total** of its counts and, when that is not the number of
    patients, the reason: some patients have none of the values, some more than one, or both
  - When some patients have none of a card's values, the card ends with a **Not documented** row that
    counts them and can be selected like any value (#35). It is not part of the total. This needs a
    matching dphe-data-api; with an older one the cards have no such row. If the count fails, the page
    says so
  - Counts read "48 of 185", like the "122 selected of 500 patients" beside the page title, which
    is also the key to the two parts of each bar
  - A selected value stays in its place in a long card's list, so nothing moves when you pick
    one. The card names all of its selected values in a strip at the bottom, and grows to fit
    it; click a value there to remove it. Each has its count beside it (#82)
  - A long list says how many of its values fit at once, such as "7 of 209 rows", on the same line
    as the total (#81)
  - A long card shows seven rows before it scrolls, or fits all of them in when only one would be
    hidden, and no space is left blank between its list and its total
- **Selected Patients drawer**: starts as a slim bar, so a selection no longer covers the
  cards; click anywhere on the bar (or choose a tab) to open it, and again to fold it. It
  eases open and shut, remembers how you left it, and uses a chevron instead of the
  ambiguous + / - for Collapse / Expand. Double-clicking the bar no longer maximizes it
  (the Maximize button still does). Maximizing or restoring keeps you on the page that
  holds the first patient you were reading instead of going back to page 1
- **Patient Summary in the drawer**: values of one attribute are grouped under a single
  heading with a count (for example "Treatments (20)"), and a list of more than five shows
  five with a "+ N more" button; concept groups fold the same way
- **Text size**: the setting in the Accessibility menu enlarges all text on every page, up to 150%. It
  used to change the filter cards only. Rows, charts and both timelines grow to fit the text (#66)
- **Text**: the whole app uses one set of text sizes, four weights and one typeface per theme, and no
  text is smaller than 11 pixels at 100%. The Patient Summary's smallest labels were under 10 (#66)
- **User guide**: new screenshots of the current app, and every page brought up to date with it

### Fixed
- **Filter page**: the patient dots no longer vanish for a moment right after the page appears
- **Filter cards**: when you move to a value with the keyboard, its full label appears above the row
  instead of in the corner of the page
- **Tooltips**: the text size buttons in the Accessibility menu, and in the Selected Patients table the
  arrow that opens a row and the buttons that size a column, now show their names on hover and
  keyboard focus (#18)
- **Accessibility**: eight WCAG 2.2 AA failures (#47, #67 to #73). Crowded patient dots, Event Timeline rows and
  compact filter rows are large enough to click; concept highlights have an edge of 3:1 or better;
  long cards and long patient summaries can be scrolled from the keyboard, and keep the focus; and
  the Accessibility Statement links to every page
- **Document Viewer** and **Event Timeline**: a pathologic TNM value and a generic one no longer have
  the same label. Pathologic values start with "p", such as pT3 (#59)
- **Patient drawer**: a strip in the drawer's color no longer covers the top of the patient view, and
  the view's background reaches the last card
- The summary for a patient dot lists each test result, treatment, procedure, stage and biomarker
  value once, instead of once for the cancer and again for each tumor that has it
- **Filter cards**: in a section with several long lists, the cards could get so narrow that
  their counts were cut off
- **Filter cards**: selecting several values in a long card hid some of them in a small box and
  cut off the rows below it
- **Filter page**: when a card grew, whole columns could jump off the side of the page for a moment
- **Filter page**: extra space below each section's cards, most noticeable above "More cards"
- **Filter page**: after the window was resized, some cards stayed taller than their content and
  the cards beside them no longer lined up
- **Selected Patients drawer**: the mouse wheel did nothing over the table at normal size,
  so an expanded patient summary could not be scrolled to the end
- **Unknown patient ID**: the Patient View now says that no patient was found. Before, it
  showed an empty patient under the ID you typed
- **Accessibility (WCAG 2.2 AA audit)**:
  - Keyboard: the focused control is no longer hidden behind the toolbar or the
    drawer, and the focus is no longer lost when a patient tab opens or closes or
    when the first document closes. The Cohort Explorer starts with a skip link
  - Zoom: at 400% the toolbar scrolls away and filter cards stack in one column
  - Patient Document Timeline: each episode has its own marker shape as well as a color, and
    screen readers can reach the documents and sliders in the chart
  - Contrast: small labels in the patient views and the Event Timeline's bars are darker, or
    lighter in the dark themes
  - Patient table: the **Columns** button opens a panel with **−** and **+** buttons that
    resize each column, and an empty search is announced. The Document Viewer's concept
    column has the same two buttons
  - Section titles are headings, every page has its own title, button names match their
    visible text, and small buttons are at least 24 pixels tall
  - Patient dots: the patient summary also opens with the keyboard, stays open while the
    pointer is on it and closes with **Escape**. Dots are drawn at full strength
  - Filter values: values that can't be chosen are still announced as buttons, and the
    expand arrows are 24 pixels wide

### Added
- **Filter page**: an example card above the others explains each part of a card. Close it, and bring
  it back with the **?** button in the toolbar (#83)
- **Filter page**: each card says whether its values are DeepPhe **attributes** or **concepts**, on
  hover, on keyboard focus, to screen readers and in its Filter Details dialog. The example card names
  the marks of both, and the user guide defines them (#9)
- **Accessibility menu** in the toolbar of the Cohort Explorer and the standalone Patient
  View: text size, high contrast and reduced motion, the WCAG
  conformance status, and links to the Accessibility Statement and to report a problem
  (no report link in real-data builds). The Patient View now follows the saved high
  contrast and reduced motion settings
- **Filter page**: a "Unit of analysis: Patient" label beside the patient count, with an
  explanation on hover and focus and for screen readers
- **Document Viewer**: selecting a concept outlines its mentions and chip in black
  instead of filtering (nothing is selected when a document opens); the viewer starts at 0%
  confidence with its own level, separate from the Patient Summary slider;
  the Group Filter also removes unchecked groups from the Concept List; each concept shows
  document and patient mention counts, concept confidence and group (tooltip and a scrollable
  detail under the list); overlapping mentions are all highlighted (the text is split at
  every mention boundary, the tooltip lists every covering mention, Shift-click selects them
  all); a draggable, keyboard-operable divider between the concept column and the text
  (md and wider; double-click resets)
- **Event Timeline** panel on the patient view: temporal relations packed into
  overlap-free lanes by Finding, Disease, Stage/Grade, and Treatment, with
  relation-specific end caps (On / Overlaps / After / Before), a per-lane
  density strip when a lane is collapsed, and a Patient Age axis derived from
  the patient's date of birth
- **Overview + detail date range** on both the **Patient Document Timeline** and
  the **Event Timeline**, from one shared implementation. An overview strip under
  each chart shows every document or event across the full date range with fixed
  end dates, and its two handles select the range the chart shows. Each handle
  labels its date while zoomed, handles can't cross, and range changes are
  announced to screen readers. Both timelines share the same controls: zoom %,
  zoom in and out, pan earlier and later, reset, and the `+` / `-` / `0` /
  `←` / `→` keys
- The Patient Document Timeline and the Event Timeline are **linked**: they
  share one date range covering every document and event, a slider, button or
  key in either moves both, and their strips, handles and date axes line up
  vertically on screens 620px and wider. A handle released within a few pixels
  of either end snaps to it
- Selecting a mark in the Event Timeline highlights its concepts in the
  Document Viewer, and clearing the concept there clears the mark
- Patient demographics (gender, race, birth date) are filled from a bundled
  demographics asset when the API does not supply them
- Minimum-confidence filter on the **Patient Summary** card: a header slider
  (0–100%, in 5% steps) that hides findings below the chosen extraction
  confidence, keeps findings that have no confidence score, and announces how
  many findings are hidden via an `aria-live` region
- Collapse/expand controls on the **Cancer & Tumor Summary**, **Documents**, and
  **Document Viewer** cards (matching the Patient Summary card), plus a
  collapsible concept column inside the Document Viewer
- Clickable **Patient Summary** findings that open their source note in the
  Document Viewer
- A **View** control on the patient view switches between the **Improved**
  presentation (default) and the **Alpha** one, and remembers the choice. The
  improved view compares the cancers in one matrix with tumors nested and
  undocumented fields shown as a dash, drops a level of nested borders,
  bands alternate event lanes, marks negated events with a
  dashed line as well as red, names the visible date range against the whole
  range, and replaces the two magnifier icons with + and −
- The improved Cancer and Tumor Detail keeps its height down: TNM reads as one
  row ("T1 M0") rather than three, rows with nothing to compare (nothing
  documented, or a tumor only repeating its cancer) fold behind a count, and in
  the patient drawer the panel opens folded to its header. Nothing is dropped: the completeness count still
  counts every field, and one click shows the folded rows
- A **Beta** option on the **View** control: Improved with the cancer comparison
  flipped so the cancers are rows and the attributes are columns, sized to their
  values. It is a header and a few short rows rather than a row per attribute,
  opens expanded, adds tumor columns only where a tumor differs from its cancer,
  and falls back to the vertical matrix when the panel is too narrow to fit the
  columns without scrolling sideways. Improved and Alpha are unchanged

### Changed
- **Feedback** is a button in the header bar of the Cohort Explorer and the Patient View.
  It no longer floats over the page
- **Demographics** in the patient drawer is its own titled section, beside **Cancer and Tumor
  Detail** instead of above it. The "attributes differ" count is gone
- Category labels in the patient summaries use the theme's blue instead of green, which looked
  like a status
- The palette icon beside the **Theme** menu is gone
- The hidden form field behind each menu no longer shows up as a contrast error in WAVE
- **Document Viewer** opens at 75% of the window's width (was at most 1040 pixels)
- **Document Viewer**: a concept's details list only the flags DeepPhe set on a mention
  (Negated, Uncertain, Historic). "Affirmed", "Certain" and "Current" are gone, since
  DeepPhe has no such labels
- **Negated findings** in the Patient Summary keep DeepPhe's name and get a "negated" tag, so
  a negated Heart no longer reads "No Heart". Patient dot details say "negated" too, in place
  of "neg ✓" and "Ruled out"
- **Document Viewer**: an unknown episode or document type just says "unknown", without a
  reason that DeepPhe doesn't give
- **DeepPhe's own names in more places.** The Event Timeline has one lane per DeepPhe concept
  group instead of Finding, Disease, Stage, Grade and Treatment. The patient dot details are
  headed Cancers, Treatments, Procedures and Test Results (were DX, Tx and Path), and the
  patient table's "Active Dx" column is now "Cancers", since it includes historic ones. A dash
  in Cancer and Tumor Detail means DeepPhe extracted no value, not that the notes lack one
- **Patient Document Timeline**: the rings around dots ("Open in viewer" and "Relevant
  document") and their key are hidden for now, because the circles were confusing
- **Filter cards** show gene, drug and procedure names as DeepPhe writes them, such as
  "ABI SOLiD Sequencing" (was "ABISO Li D Sequencing")
- The Accessibility Statement targets WCAG 2.2 Level AA (was 2.1), includes the results of a
  full audit (42 of 55 criteria met, 2 not met, 11 that do not apply), and says how to
  report a problem in place of a blank email address
- **Filter bars match their counts once there is a selection.** For a count such
  as 20/500, the solid bar is now the 20 selected patients, in front of an
  outlined bar for all 500 with the value. Before, the solid bar showed the 500
- **Selected values come first in a long filter's Details dialog.** A list long
  enough to scroll moves each value to a **Selected (n)** container above the
  list as soon as it is picked. The container does not scroll with the list, and
  it stays in view while searching. Too many values to show as rows become chips
  with the value and its count. Both parts follow the chosen sort order. A list
  that fits keeps its order. Selecting a value from the keyboard keeps focus on it
- All confidence sliders start at 0%, showing every finding: **Patient Summary** (was
  100%) and the patient table's detail panel (was 50%), like the Document Viewer
- **Standard theme is now "pearl-gray clinical light mode".** Still light, but
  without the white glare: a cool blue-gray page (#EEF3F6), slightly lighter
  surfaces (#F8FAFB), navy/slate text instead of black, a muted medical blue
  accent, hairline blue-gray borders, 6px panel corners and almost no shadow.
  The GOV.UK yellow focus ring is replaced by a 2px blue outline. Timelines keep
  their semantics with softer tones (theme-tunable via `theme.custom.timeline`:
  marker, relation, negation, grid and navigator colors). Reference colors that
  fell below WCAG AA were darkened just enough to pass. Obsidian and Vapor are
  unchanged.
- **Quieter section chrome in the Improved and Beta patient views.** Cancer and
  Tumor Detail, Patient Document Timeline, and Event Timeline each sit in a soft
  section (hairline border, 6px corners, no shadow) on a pale canvas, with more
  space between sections. The rules under section headers, the frame around the
  document timeline plot, and the Event Timeline legend rule are gone; table
  rows use a lighter hairline. The patient metadata strip is a pale fill with
  labels over values. Data encoding is unchanged, and Alpha is unchanged.
- **Filter cards use the free space beside them.** In Standard density a long
  filter card is capped and scrolls even when the column next to it has empty
  room. Each section's real columns are now planned (the same shortest-column-
  first placement the grid uses), and a scrolling card grows into free space in
  its own column, in whole rows, never taller than its own content. Short cards
  keep their natural size. This covers every filter section, including the
  Cancer Type & Primary Site section where attribute cards share a grid with
  the OMOP cards
- Scrolling filter cards now end on a whole row instead of mid-row, at any font
  size, so the last visible row is complete and the cut-off is unmistakable
- The Patient Document Timeline's date range slider was drawn against the full
  date range but sat under the zoomed axis, so its handle positions were easy to
  misread by months. Its handles now sit on the overview strip's own fixed axis
- The Event Timeline no longer zooms on mouse-wheel scroll (the page scrolls,
  as on the document timeline), zooms up to 1600% rather than without limit, and
  labels its axes with evenly spaced dates. Event and birth dates are now built
  at local midnight, like document dates, so linked timelines print the same
  calendar date for the same position in every time zone. Its pan buttons
  move a fifth of the visible range; they previously moved a fifth of the whole
  range, which skipped past events at high zoom
- `d3-zoom`, `d3-brush`, `d3-selection`, and `d3-axis` are no longer
  dependencies. `d3-scale` and `d3-interpolate`, which the Event Timeline
  imports directly, are now declared rather than resolved through `@mui/x-charts`
- **Patient Details** and **Cancer and Tumor Detail** now flow across the full
  panel width instead of stacking in a single column, reclaiming roughly 300px
  of vertical space above the fold on a wide screen
- Responsive layout improvements for smaller screens across the patient view
- Faster filter counting and patient-detail loading
- **Document Viewer**: negated text has a red ⊘ instead of a small °, on every piece a negated
  mention covers
- **Document Viewer**: the confidence level moves in 1% steps; concepts are
  listed by family; a red ⊘ marks negated concepts; text of a switched-off group turns grey
  instead of losing its highlight; overlapping mentions take the color of the concept with
  the highest confidence; the mention tooltip shows that confidence; tab and group choices are
  kept for the patient; clicking a mention or concept no longer scrolls the text

### Fixed
- **Cohort Explorer**: a filter value's total counted a patient once for each form DeepPhe found
  the value in (affirmed, negated, uncertain, historic), so a bar could read 36 while selecting it
  gave 33. Totals now count distinct patients, from the data API's new `value_num_patients`
  (older APIs keep the old sum), and rolled-up parents (T1, N0, …) take their total from the
  same count a selection runs
- **Filter page**: a value's `included/total` numerator now counts the currently selected
  patients who have the value (each patient once), on every card including the card that
  holds the selection, so it never exceeds the number of selected patients; a value is
  disabled only when it matches no patients under the other cards' filters; a failed count leaves the numerator
  blank instead of showing the full total; value hover text and accessible names spell out
  the count and how many patients selecting the value would add
- **Document Viewer**: concepts that share mentions are counted in the confidence chart and
  show their mention confidence; a picked fact no longer replaces a later selection when the next
  document opens; the concept tooltip no longer covers neighbouring concepts; concept and
  mention tooltips let clicks through to the text under them
- Returning visitors kept a stale Event Timeline or demographics file for up to a
  year after a redeploy; both files are now revalidated on load
- **Event Timeline** was empty against any DeepPhe run other than the one its data
  file came from, because concept IDs change with every run. Relations whose ID is
  not found now match by concept class, preferred text and negation
- **Vapor theme: Patient Summary and floating panels were unreadable.** Summary
  sections faded Vapor's 4%-white glass surface with MUI `alpha()`, which
  replaces the opacity, so they rendered as 70% white behind light text (the
  patient grid's detail panel had the same bug). The patient drawer, the
  document drawer, menus, popovers and dialogs were near-transparent glass over
  the page. Overlays now use a 95%-opaque surface (`overlaySurface`), and
  translucent surfaces fade relative to their own opacity (`fadeSurface`).
- Screen-reader-only text was sized `width: 1` in MUI's `sx`, which resolves to
  `100%` rather than `1px` and pushed a horizontal scrollbar onto the patient
  view at wide viewports
- Patient drawer failing to load due to a JavaScript error
- Removed a mislabeled UI label

## [2.0.0] - 2026-06-29

### Added
- Cohort Explorer filters view (`/`) with configurable filter sets, modal
  filter details, compact/compact-plus density modes, theme builder, and a
  Selected Patients bottom drawer with pagination, CSV export, and
  window-style minimize/maximize controls
- Patient view (`/patient`) with demographics, cancer/tumor summary, document
  timeline chart, and a document viewer with concept overlays
- Embedded patient view inside the filter drawer (open patients as tabs)
- Concept (NLP phenotype) filters wired through a new concepts controller
- Batch filter-count endpoint support with per-row count caching and a
  concurrency-limited fallback to individual requests
- Tallest-aligned filter section layout with dedicated columns for long
  filters, scrollable card caps, and slack distribution bounded by content
  height (`filterLayout.js`)
- Performance tracker spans and milestones (`utils/perfTracker.js`)
- Task-oriented Docusaurus user guide for building cohorts, reviewing selected
  patients, opening patient details, and exporting results
- Feature-documentation pipeline that captures screenshots, builds the guide,
  and exports the printable user-guide PDF (`npm run docs:generate`)
- Read-only piper files server (`server.js` + `src/piper-server/config.js`)
- Comprehensive unit testing infrastructure
- GitHub Actions CI/CD pipeline

### Changed
- Filter sets restructured: "Pathology" became "Pathology & Grade", new
  "Tumor Anatomy" set, Cancer Type and Primary Site merged into one section
- Patient view reworked into a denser three-panel layout
- Filter visibility now gated on data load to remove the loading flash

### Fixed
- Test suite restored to green (161 tests across 22 suites): repaired a
  corrupted `useDataLoader` test file, unparseable `HorizontalBarFilter`
  tests, and stale expectations across the FiltersView, filterSets, patient,
  and route suites
- Generated artifacts (`site/`, `output/`, `.idea/`) untracked from git

## [0.1.0] - 2026-03-17

### Added
- Initial project setup with CRACO
- Material-UI 5.16 integration
- React Router 6.30 for navigation
- Debug view with data visualization
  - OMOP data section
  - Attributes section
  - Concepts section
  - Cancers section
- Modular architecture
  - Custom hooks (useDataLoader)
  - Reusable components (FilterableValueCountTable, SummaryChart, SectionJumpLinks)
  - Utility functions (dataProcessing)
  - API client auto-generated from OpenAPI spec
- Accessibility features
  - WCAG 2.1 AA compliance
  - axe-core runtime testing
  - ESLint jsx-a11y plugin
  - Keyboard navigation support
- Data visualization components
  - Bar charts with Material-UI X-Charts
  - Filterable and sortable tables
  - Age decile distribution analysis
  - Category distribution charts
- API integration
  - DeepPhe Data API client
  - Support for OMOP, attributes, concepts, and cancers endpoints
  - Error handling and loading states
- Development tools
  - ESLint 8.57 with accessibility rules
  - Prettier code formatting
  - Hot module replacement
- Documentation
  - README.md with badges and comprehensive docs
  - ACCESSIBILITY.md with WCAG guidelines
  - CONTRIBUTING.md with development guidelines
  - LICENSE (Apache 2.0)

### Changed
- N/A (initial release)

### Deprecated
- N/A (initial release)

### Removed
- N/A (initial release)

### Fixed
- N/A (initial release)

### Security
- N/A (initial release)

---

## Version History

- **2.0.0** - DeepPhe Visualizer v2 release (June 29, 2026)
- **0.1.0** - Initial release (March 17, 2026)
