---
title: Select and combine filters
sidebar_label: Selecting filters
---

# Select and combine filters

## Select a value

Click a value's label or bar. Selected values are highlighted, and the card header reports how many values are selected. The value stays where it is in the list. A card with more values than fit also names your selections in a **Selected** strip at the bottom of the card, with their counts and in the order you picked them, so you can see them all wherever the list is scrolled. The card grows to make room for it. Click a value in the strip to remove it.

![The Age at Dx card with one value selected and a "1 selected" header](../assets/screenshots/end-user/active-filter-selection.png)

Click a selected value again to remove it.

## Multiple values in one card mean OR

Values chosen within a single card are **alternatives**. Selecting both `Stage II` and `Stage III` includes patients matching **either** stage.

## Patients without a value

Select **Not documented** at the end of a card to choose the patients who have [none of its values](screen-overview.md#not-documented). It combines like any other value. `Stage II` and **Not documented** together include patients with stage II and patients with no stage. With a selection in another card, a patient must match both.

## Different cards mean AND

Selections in different cards combine to **narrow** the cohort. For example:

- Race: `white` or `black`
- Stage: `Stage III`

The cohort must satisfy the race selection **and** the stage selection.

## Read the counts and bars once you have a selection

Each value's count becomes two numbers, such as **20 of 500**: 20 of the selected patients have the value, out of the 500 patients in the whole dataset who have it. The bar shows the same two numbers. The **solid** part is the selected patients, and the **outlined** part behind it is everyone with the value. The patient count beside the page title is the key to both. The **Total** at the bottom of each card has the same two.

## Values that can't add anyone are disabled

As you add criteria, some values match no patients under your criteria on the other cards. Those values are **dimmed and cannot be selected**, because choosing one would add no patients. This prevents accidental empty results.

![A filter card with dimmed, unselectable values that would add no patients](../assets/screenshots/end-user/filter-disabled-values.png)

- A value is disabled when selecting it would add **no patients** under the criteria in your other cards. Its own numerator can be 0 without disabling it: in a card that already has a selection, an unselected value with none of the selected patients still adds patients, because values in one card combine with OR. The hover text says how many.
- A value you have **already selected** is never disabled, so you can always clear it.

## Hierarchical values

Some clinical cards group detailed values under a parent.

![A filter card with a parent value expanded to show its indented child values](../assets/screenshots/end-user/filter-hierarchical-values.png)

- Use the **expand control** beside a parent to reveal its children. Expanding a group does **not** select it — you can browse children without changing the cohort.
- Selecting a **parent** includes the underlying values it represents; the Visualizer translates the parent into those specific values when it runs the query.

Grouping is common for stage, grade, and behavior values.

## Age at diagnosis

Age may be offered as ranges for easier selection. When the query runs, a selected range is translated into the individual ages it represents.

## Reset filters

**Reset filters** in the toolbar does more than clear your selections. In one action it:

- clears all active filter values;
- returns every card to the order set in the toolbar's [Sort box](../customization/display-settings.md#sort);
- collapses any expanded hierarchy groups;
- clears the search in the [Filter Details dialog](filter-details.md); and
- closes the Filter Details dialog if it is open.

Reset filters returns the Explorer to its unfiltered state. It does **not** change your theme, text size, or other display preferences.
