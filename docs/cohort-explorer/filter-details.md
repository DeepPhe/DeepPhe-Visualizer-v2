---
title: Search and sort filter values
sidebar_label: Filter Details dialog
---

# Search and sort filter values

Select a card's **Details** header to open its **Filter Details** dialog. Use it when a card has many values or truncated labels.

![The Filter Details dialog, showing the value search, sort control, and selectable values](../assets/screenshots/end-user/filter-details-dialog.png)

Under the title, the dialog says whether the values are [attributes or concepts](screen-overview.md#attribute-cards-and-concept-cards).

## Search values

Type in **Search values** to limit the list to labels containing your text. If nothing matches, the dialog shows **No matching values**.

Searching only changes what is visible in the dialog. It does not change the cohort until you select a value.

## Sort values

Choose:

- **Count** to order values by patient frequency, or
- **Label** to order values alphabetically.

Use the adjacent direction button to switch between ascending and descending order. This sorts only the card you opened. To sort every card, use the [Sort box](../customization/display-settings.md#sort) in the toolbar.

Sorted by label, some cards use a **clinical order** instead — for example, stage values follow their natural stage sequence.

**Not documented** is always last, whatever the order.

## Selected values come first in a long list

In this dialog, when a filter has more values than fit in the list, the values you have selected move to a **Selected (n)** container above the list. It stays in view while you scroll the list or search it, and both parts follow the sort you chose. With too many selections to show as rows, they appear as chips, each with its value and count; click one to remove it. The container scrolls on its own only when the chips don't fit either. For grouped values, selecting a child brings its whole group up while the selections are rows; as chips, only the selected values move.

A list that fits on screen keeps its order, because every selected value is already visible. On the filter page, a card's list always keeps its order: the selected values are named [at the bottom of the card](selecting-filters.md#select-a-value) instead.

## Make and remove selections

Selections in the dialog are the same selections shown on the compact card. Click a value to select it, click it again to remove it. In a long list, a value you pick moves to the **Selected** container right away, and a value you remove moves back to its place in the list. Disabled values that cannot add a matching patient behave the same as on the card. You can [expand hierarchy groups](selecting-filters.md#hierarchical-values) here to browse and select children.

## Patient dots in the dialog

If a value represents a small number of patients, its [patient dots](patient-dots.md) appear here too. **In the Filter Details dialog, clicking a dot pins that patient's summary** in place so you can read it — it does **not** open a patient tab in the drawer. (On a main Cohort Explorer card, clicking a dot opens a patient tab instead.)

## Close the dialog

Close the dialog when finished. Your selections remain active on the card and in the cohort.
