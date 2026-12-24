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
| **How to read a card** (the **?** button) | Shows or hides an example card that explains each part of a filter card. Shown at first. | No |
| **Bars behind dots** | Shows or hides the faint bar behind [patient dots](patient-dots.md). On at first. | No |
| **Bar length** (the **%** button) | Switches what a full-length bar means: the card's largest value (at first), or all patients. See [Bar length](../customization/display-settings.md#bar-length). | No |
| **Reset filters** | Clears all filter selections and related view state. See [what Reset filters does](selecting-filters.md#reset-filters). | Yes — clears it |
| **Theme** | Chooses a supplied theme (**Standard**, **Obsidian**, **Vapor**) or opens the **Theme Builder**. See [Theme and Theme Builder](../customization/theme-builder.md). | No |
| **Accessibility** | Opens text size, high contrast and reduced motion settings, the WCAG conformance status, and the Accessibility Statement. See [Accessibility](../customization/accessibility.md). | No |
| **Feedback** | Opens a form for sending comments. Installations that serve real patient data don't show it. | No |

Only **Reset filters** affects your cohort. Everything else changes appearance or accessibility.

:::note What is remembered

Your browser stores these display preferences between visits: **theme**, **Theme Builder** color changes, **text size**, **high contrast**, **reduced motion**, **bars behind dots**, **bar length**, whether the **example card** is shown, and the **source** chosen on the Cancer card.

:::

## Filter sections

Cards are grouped by subject. Common sections include:

- Demographics
- Cancer Major Attributes
- Tumor Attributes
- Staging and Disease Extent
- Pathology and Grade
- Clinical Status
- Biomarkers
- Treatments and Interventions
- Possible Comorbidities

Only sections present in the current dataset appear. See [Filter categories](../reference/filter-categories.md).

## Filter cards

Each card shows the filter name, its values, a bar for relative frequency, and a patient count per value. A long card **scrolls internally** so it never pushes the rest of the page down, and it always ends on a whole row, so the last row you see is complete. The line under the list says how many of its values fit at once (**↕ 7 of 209 rows**), so you know there is more to scroll to, and gives the card's total. Where a neighboring column has free space, a long card grows into it, never taller than its own list, so space is not left empty while a card scrolls beside it. Its rows are then drawn slightly taller or shorter to fill the card exactly. Short cards keep their natural size. When you select values in a long card, a **Selected** strip at the bottom of the card names them with their counts, and the card grows to make room for it. Select the card header (**Details**) to open a larger, searchable, sortable list — see [Filter Details dialog](filter-details.md).

The **Total** at the bottom of a card adds up its counts. It can differ from the number of patients, and when it does the card says why: some patients have none of the values, some have more than one, or both.

### Not documented

When some patients have none of a card's values, the card ends with a **Not documented** row, in italics under a dashed line. Its number is how many patients have none. DeepPhe found no value for them in their documents, or, on the demographic cards, their OMOP record has none. That does not mean the patient has none: the notes may simply not say.

- The row is always last, however the card is sorted. In a long card, scroll to the end of the list to see it; the line under the card gives its number too.
- It is not one of the values, so it is not in the **Total** or in the number of rows.
- It has a bar only when [bar length](../customization/display-settings.md#bar-length) is a share of all patients.
- When every patient has a value, there is no row.
- A recorded **Unknown** (Race, Ethnicity) and **No value** on the HER2/Neu Status card are values of their own, with their own rows.
- On a [combined card](#combined-cards), it counts the patients who have no value in any of the card's lists. On the Cancer card, it goes by the source you chose.

You can [select it](selecting-filters.md#patients-without-a-value) like any value.

Some types of concept, such as body parts and general qualifiers, have no card here because they are rarely used to choose patients. They are still in the [Document Viewer](../explore-patient/document-viewer.md).

### Attribute cards and concept cards

DeepPhe's results come in two kinds, and most cards show one of them:

- An **attribute** is a value DeepPhe gave to a patient's cancer or to one of its tumors. The card's name ends in **(Cancer)** or **(Tumor)**.
- A **concept** is a term DeepPhe found in a patient's notes, whether or not it is an attribute of a cancer or tumor. The card has a circled **C** beside its name.

For example, under Treatments and Interventions, **Treatments (Cancer)** is an attribute card and **Pharmacologic Substance** is a concept card. Both list Letrozole. The attribute card counts the patients whose cancer has Letrozole as a treatment. The concept card counts every patient whose notes mention it.

DeepPhe makes each attribute from concepts, so the same term can be on both kinds of card, usually with more patients on the concept card. A concept card also counts a mention that says the patient does **not** have something, such as "no axillary lymphadenopathy". To see how a note uses a term, read it in the [Document Viewer](../explore-patient/document-viewer.md).

Hover a card's name, or move to it with the keyboard, to read which kind it is. The card's [Details dialog](filter-details.md) says so too. Cards with neither mark show the patient's OMOP record, such as **Race**, or [combine two lists](#combined-cards).

### The Cancer card

The Cancer card lists diagnoses from two sources: the **OMOP** record, and the ones DeepPhe found in the notes (**NLP**). Choose **OMOP**, **NLP (DeepPhe)** or **Both** at the top of the card. With both, each value starts with its source, OMOP's first. Point at a name that is cut off to read all of it.

The choice changes the values listed, not your cohort. A value you selected stays selected and listed when you switch to the other source. Values of the two sources combine like any others in one card: a patient needs only one of them.

### Combined cards

**Clinical Course of Disease** and **Test Results** each combine what DeepPhe recorded for a cancer or tumor with the concepts it found in the notes. Each value is listed once, and a patient who has it in either list is counted once.

DeepPhe gives some findings to a cancer and some to one of its tumors, and the two can differ. For example, a cancer can be Grade 3 while a tumor in it is Grade 2. A card shows one or the other, never both, and its title says which: **Grade (Cancer)** or **Grade (Tumor)**. The two cards count and filter separately. Selecting a value on each finds patients who match both.

The ER, PR and HER2 status cards show DeepPhe's result (Positive, Negative) for each patient, and "No value" when DeepPhe gave a status without a result.

## Selected Patients drawer

The drawer appears when a result is available. It starts as a slim bar with the count and your filters; click the bar to open it. You can also maximize it, and switch between the cohort table and any open **patient tabs**. Press **Escape** to leave the maximized state or fold an open drawer. See [Selected Patients drawer](selected-patients.md).
