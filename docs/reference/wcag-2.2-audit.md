---
title: WCAG 2.2 audit
sidebar_label: WCAG 2.2 audit
---

# WCAG 2.2 Level AA audit

**First audit December 21, 2026. Fixes rechecked December 22, 2026.** Of the 55 Level A and AA criteria, **44 are met, none is known to be not met and 11 do not apply**. The first audit found 27 met and 17 not met. No one has tested the Visualizer with a screen reader yet, so it still says it is partially conformant and can't carry the W3C conformance logo.

This page has what a developer needs to fix what is left, and what was found and fixed. The result for every criterion is on the Accessibility Statement (`/accessibility`), which reads it from `src/constants/wcagAudit.js`.

## What is still open

| Problem | Criteria | What it needs |
| --- | --- | --- |
| No screen reader test | All | A person, with VoiceOver and NVDA |

## Fixed after the recheck

A third pass on December 22, 2026 closed what was open and found five more problems, now fixed too.

| Problem | Criteria | Fix |
| --- | --- | --- |
| Patient dots were too close together (finding 9). Their targets overlapped, so a click could open the neighbor's patient | 2.5.8 | Where dots are less than 24 pixels apart, the strip of dots is one button that lists its patients, starting at the one nearest the click |
| Event Timeline rows were 15 pixels apart | 2.5.8 | Rows are 24 pixels apart (`LANE.height` in `src/constants/eventRelationTimeline.js`). The sample patient's chart is about 30% taller |
| Rows were 20 pixels tall in the compact layout | 2.5.8 | 24 pixels |
| Nothing linked to the standalone Patient View (finding 17) | 2.4.5 | The Accessibility Statement ends with a list of every page |
| Concept highlights in the Document Viewer were as pale as 1.1:1 | 1.4.11 | A line in a darker shade of the same color, at 3:1 or better, on highlights, the concept list, the legend and the confidence chart |
| A scrolling card in which every value shown was unavailable could not be scrolled from the keyboard | 2.1.1 | The list itself takes the focus then |
| A patient summary with more than fits could not be scrolled from the keyboard | 2.1.1 | **Page Down** and **Page Up** scroll it while the focus stays on the dot, and a line in it says so. axe-core still reports it, because it only looks for something inside that takes the focus |
| Scrolling a long card far enough dropped the focus | 2.4.3 | The focused value is kept |

The third pass repeated the axe-core scans and the target-size check on every page in all three themes, at 1600 and 390 pixels wide. It did not repeat the zoom, text-spacing and high-contrast checks on every page.

## What was tested

- **Pages:** the Cohort Explorer, the Patient View, the Accessibility Statement, the filter settings page (`/filter-sets-config`) and `/debug`, with their dialogs, menus, drawers and error states. That is 27 states in all.
- **Themes:** Standard, Obsidian and Vapor, with high contrast on and off.
- **Data:** the real API with 500 synthetic patients.
- **Checks:** axe-core 4.11 scans, a separate contrast check that also covers chart text, Tab and Shift+Tab walks, focus after opening and closing things, hover content, 200% and 400% zoom, WCAG text spacing, target sizes and Chromium's accessibility tree.

The recheck repeated these checks on the fixed pages. axe-core found no WCAG failures in any state, theme or contrast setting. No control was hidden while it had the focus.

**Not tested:** any screen reader, speech input, Windows High Contrast, Firefox, Safari or a real touch device. The findings marked *needs a screen reader* rest on the page's code and Chromium's accessibility tree.

## What the first audit found

Each finding describes the app before the fixes. Its heading says where it stands now.

## Serious: blocks or misleads people

### 1. Keyboard focus is hidden behind the drawer and the toolbar (2.4.11, AA) — fixed

With the Selected Patients drawer left open, 77 of 120 Tab stops after a selection were completely covered by it. The drawer remembers being left open, so this happens on every later selection. Folded, it hid none. Tabbing backwards, the sticky toolbar covered up to 20 of 120 stops.

- **Where:** `src/views/filters/PatientDrawer.jsx`, `src/views/filters/FiltersToolbar.jsx`
- **Fix:** keep focused controls clear of both, for example with `scroll-padding` on the page that matches the toolbar's height and the drawer's reach (`--dphe-bottom-dock` already holds the second). Give the page enough space at the bottom for the last cards to scroll clear.

### 2. The Patient Document Timeline is exposed as one image (4.1.2, A) — fixed

The chart's SVG has `role="img"` but holds a button for each document and three sliders. A role of image tells assistive technology to ignore what is inside. *Needs a screen reader.*

- **Where:** `src/components/patient/PatientDocumentsCard.jsx`, the `<svg role="img">`
- **Fix:** use `role="group"` with the same label, as the Event Timeline does.

### 3. The page breaks at 400% zoom (1.4.10, AA) — fixed

At 320 pixels wide, which is 400% zoom on a 1280-pixel screen, the sticky toolbar is 257 pixels tall and the window is 256, so it covers everything. The Cancer, Location and Topography, major cards shrink to 70 pixels each and show no bars or counts.

- **Where:** `src/views/filters/FiltersToolbar.jsx`, the layout of the Cancer Type & Primary Site section in `src/views/filters.jsx`
- **Fix:** don't stick the toolbar on narrow or short windows, and stack that section's cards in one column like the other sections.

### 4. The patient summary works only with a mouse (2.1.1, A and 1.4.13, AA) — fixed

Pointing at a patient dot opens a summary. Focusing the dot does not. The summary also closes when the pointer moves onto it, and Escape does not close it.

- **Where:** `src/components/HorizontalBarFilter.jsx` (`handlePatientDotMouseEnter`, `handlePatientDotMouseLeave`), `src/components/PatientSummaryTooltip.jsx`
- **Fix:** open it on keyboard focus, keep it open while the pointer is on it, and close it with Escape.

### 5. Keyboard focus is lost (2.4.3, A) — fixed

Focus drops to the top of the page in three cases: opening a patient tab with **Show in Document Viewer**, closing a patient tab, and closing the document that opens by itself when a patient is loaded.

- **Where:** `src/views/filters.jsx`, `src/views/filters/PatientDrawer.jsx`, `src/views/patient.jsx`
- **Fix:** move focus to the new tab, then to the next tab or **Selected Patients** when one closes, and to the patient's heading when the first document closes.

### 6. A document's episode is shown only by color (1.4.1, A) — fixed

The timeline's key says "Dot color = episode". Pre-diagnostic and Unknown are nearly the same blue in all three themes.

- **Where:** `src/components/patient/PatientDocumentsCard.jsx`
- **Fix:** give each episode its own marker shape in the chart and the key.

## Moderate: makes things harder

### 7. Text that is too faint (1.4.3, AA) — fixed

Each needs a contrast of 4.5:1.

| Text | Theme | Contrast |
| --- | --- | --- |
| **Uncertain** in the patient table's details | Standard | 2.66 |
| **Negated** in the patient table's details | Standard | 3.05 |
| **Negated** in the patient table's details | Obsidian, Vapor | 3.86 to 3.90 |
| Group labels in the patient table's details, such as **Cancer** | Standard | 4.49 |
| **uncertain** in the Patient Summary | Standard | 4.42 |
| Group labels in the Patient Summary | Obsidian, Vapor | 3.04, 3.37 |
| White text on blue, such as **1 cancer** and **13 docs** | Obsidian, Vapor | 2.30 |

High contrast does not fix these.

- **Where:** `src/components/patientGrid/PatientDetailPanel.jsx`, `src/components/patient/PatientSummaryCard.jsx`, `src/components/patient/CancerTumorSummaryCard.jsx`, `src/components/patient/PatientDocumentsCard.jsx`

### 8. Chart marks that are too faint (1.4.11, AA) — fixed

These need 3:1. In the Standard theme, Event Timeline bars reach 2.12 (green) and 2.52 (red, negated). Patient dots, drawn at about half strength over a tinted track, reach 1.60 to 1.82.

- **Where:** `src/components/patient/EventRelationTimelineCard.jsx`, `src/components/HorizontalBarFilter.jsx`, `src/themes.js`

### 9. Small, crowded targets (2.5.8, AA) — fixed

Targets need to be 24 by 24 pixels or have that much space around them.

- **Patient dots:** 16 by 16, and as close as 6 pixels apart.
- **Expand arrows on filter values:** 18 by 30, directly against the value they expand.
- **Patient Summary items:** about 18 high. axe-core reported up to 100 on one page.
- **Column resize handles:** 10 wide.

Points on the timelines are also small. They sit where their dates put them, which WCAG treats as essential, so they aren't counted.

### 10. Columns can only be resized by dragging (2.5.7, AA) — fixed

This affects the patient table's columns and the concept column in the Document Viewer. The arrow keys work, but WCAG also asks for a way to do it with single clicks.

- **Where:** `src/components/PatientGrid.jsx`, `src/components/patient/PatientDocumentViewerCard.jsx`

### 11. Section titles are not headings (1.3.1, A) — fixed

**Patient Document Timeline**, **Event Timeline**, **Patient Summary** and the document's name are plain text, so people who move by heading can't find them. In the patient table's details, **Patient Summary** jumps from level 2 to level 6.

- **Fix:** set the title's component on each `CardHeader`.

### 12. Checkboxes inside a menu (1.3.1 and 4.1.2, A) — fixed

The patient table's **Columns** button opens a `role="menu"` that holds checkboxes, which a menu may not.

- **Where:** `src/components/PatientGrid.jsx`
- **Fix:** use a `Popover` with a labeled group, or `menuitemcheckbox` items.

### 13. Unavailable filter values have no role (4.1.2, A) — fixed

A value that no selected patient has keeps its label, `aria-pressed` and `aria-disabled`, but loses `role="button"`. Without a role, screen readers may skip the label. One selection produced 99 of these.

- **Where:** `src/components/HorizontalBarFilter.jsx`, the row overlay
- **Fix:** keep the role.

### 14. Spoken names differ from visible text (2.5.3, A) — fixed

A card's button shows "Age at Dx Details" but is named "Open Age at Dx filter". A section's button shows "Concepts: 2 cards" but is named "Concepts in Tumor Anatomy". Someone using voice control says what they see.

- **Fix:** start each name with the visible text.

### 15. Changes that are not announced (4.1.3, AA) — fixed

- The patient table's "No patients match your search." is not in a live region.
- The patient count's live region hides its text from assistive technology and relies on `aria-label`, which some screen readers don't announce. *Needs a screen reader.*
- **Where:** `src/components/PatientGrid.jsx`, `src/views/filters/FiltersToolbar.jsx`

## Minor

### 16. Every page has the same title (2.4.2, A) — fixed

All of them are "DeepPhe Cohort Filter". Give each page its own, with the patient's ID on the Patient View only where that is safe to show in a browser tab.

### 17. Nothing links to the standalone Patient View (2.4.5, AA) — fixed

It opens only from a typed address. A link from the Cohort Explorer was added and then removed, because having two patient views confused people. The Accessibility Statement now lists every page instead.

### 18. The email field has no autofill hint (1.3.5, AA) — fixed

Add `autoComplete="email"` in `src/components/FeedbackWidget.jsx`.

### 19. References to missing panels (4.1.2, A) — fixed

Some collapse buttons have an `aria-controls` that names a panel that isn't on the page: the drawer's button while a patient tab is open, and **Patient Summary** when it is empty.

## Not WCAG failures, but worth fixing

- **An unknown patient ID looked like a real patient.** Fixed: the page now says that no patient was found.
- **Theme Builder's Reset buttons all had the same name.** Fixed.
- **Fast tabbing right after a selection can lose focus.** It happened once in the first audit, when tabbing with no pause while new counts were loading. It did not happen at normal speed or with Tab held down.
- **Long tab order.** A row of crowded dots is now one Tab stop instead of up to 20, and a skip link passes the toolbar. Arrow keys within a card would be quicker still.

## Before claiming full conformance

1. Repeat all of the checks above on the current version.
2. Test the main tasks with VoiceOver and with NVDA.
3. Check Firefox and Safari.
4. Write a W3C conformance claim with the date, the pages covered and the technologies relied on. The logo needs one, and it is the owner's statement, because W3C does not verify it.
