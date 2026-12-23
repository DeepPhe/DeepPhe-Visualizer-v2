---
title: Screen overview and toolbar
sidebar_label: Screen overview
---

# Screen overview and toolbar

![The Cohort Explorer with grouped filter cards and the toolbar across the top](../assets/screenshots/end-user/cohort-explorer-overview.png)

## Toolbar

The toolbar stays near the top of the screen as you scroll.

### Patient count

Beside the title, a running count tells you the size of your cohort:

- Before you select anything, it reads **All *N* patients** — the whole dataset.
- After you select filters, it reads ***N* selected of *total* patients**.
- While a new result is being calculated, the count **dims** to show it is updating, then brightens when the new number is ready.
- Beside it, **Unit of analysis: Patient** says what the counts on the page are counts of. Each patient is counted once per filter value, however many times the value appears in their records. Hover or focus the label for that explanation.
- With filters on, it is also the key to the rows: **15 selected of 500 patients** at the top and **2 of 23** on a row mean the same thing, for everyone and for the patients with that value. The solid and outlined boxes beside the numbers are the two parts of each bar.

### Controls

| Control | What it does | Changes the cohort? |
| --- | --- | --- |
| **Home** | Returns to the Cohort Explorer. | No |
| **Bars behind dots** | Shows or hides the faint bar behind [patient dots](patient-dots.md). On at first. | No |
| **Bar length** (the **%** button) | Switches what a full-length bar means: the card's largest value (at first), or all patients. See [Bar length](../customization/display-settings.md#bar-length). | No |
| **Reset filters** | Clears all filter selections and related view state. See [what Reset filters does](selecting-filters.md#reset-filters). | Yes — clears it |
| **Theme** | Chooses a supplied theme (**Standard**, **Obsidian**, **Vapor**) or opens the **Theme Builder**. See [Theme and Theme Builder](../customization/theme-builder.md). | No |
| **Accessibility** | Opens text size, high contrast and reduced motion settings, the WCAG conformance status, and the Accessibility Statement. See [Accessibility](../customization/accessibility.md). | No |
| **Feedback** | Opens a form for sending comments. Installations that serve real patient data don't show it. | No |

Only **Reset filters** affects your cohort. Everything else changes appearance or accessibility.

:::note What is remembered

Your browser stores these display preferences between visits: **theme**, **Theme Builder** color changes, **text size**, **high contrast**, **reduced motion**, **bars behind dots**, and **bar length**.

:::

## Filter sections

Cards are grouped by subject. Common sections include:

- Patient
- Cancer Type & Primary Site
- Tumor Anatomy
- Staging & Disease Extent
- Pathology & Grade
- Molecular Markers & Biomarkers
- Clinical Status
- Treatment & Interventions

Only sections present in the current dataset appear. See [Filter categories](../reference/filter-categories.md).

## Filter cards

Each card shows the filter name, its values, a bar for relative frequency, and a patient count per value. A long card **scrolls internally** so it never pushes the rest of the page down, and it always ends on a whole row, so the last row you see is complete. The line under the list says how many values are out of view (**↓ 9 more**), or **End of list** when you reach the bottom, and gives the card's total. Where a neighboring column has free space, a long card grows into it, never taller than its own list, so space is not left empty while a card scrolls beside it. Its rows are then drawn slightly taller or shorter to fill the card exactly. Short cards keep their natural size. When you select values in a long card, a **Selected** strip at the bottom of the card names them, and the card grows to make room for it. Select the card header (**Details**) to open a larger, searchable, sortable list — see [Filter Details dialog](filter-details.md).

The **Total** at the bottom of a card adds up its counts. It can differ from the number of patients, and when it does the card says why: some patients have none of the values, some have more than one, or both.

Some sections have more cards that start folded. The **More cards** button at the end of the section names them; select it to show or hide them.

DeepPhe gives some findings to a cancer and some to one of its tumors, and the two can differ. For example, a cancer can be Grade 3 while a tumor in it is Grade 2. A card shows one or the other, never both, and its title says which: **Grade (Cancer)** or **Grade (Tumor)**. The two cards count and filter separately. Selecting a value on each finds patients who match both.

The ER, PR and HER2 status cards show DeepPhe's result (Positive, Negative) for each patient, and "No value" when DeepPhe gave a status without a result.

The HER2 IHC Score card (0, 1+, 2+, 3+) reads the IHC score words DeepPhe matched in its HER2 Test Results. A patient whose notes give more than one score counts in each of those bars. A patient with no score word isn't on the card.

## Selected Patients drawer

The drawer appears when a result is available. It starts as a slim bar with the count and your filters; click the bar to open it. You can also maximize it, and switch between the cohort table and any open **patient tabs**. Press **Escape** to leave the maximized state or fold an open drawer. See [Selected Patients drawer](selected-patients.md).
