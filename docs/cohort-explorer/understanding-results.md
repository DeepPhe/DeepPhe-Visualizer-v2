---
title: Understand cohort results
sidebar_label: Understanding results
---

# Understand cohort results

The Visualizer gives you several kinds of feedback as you build a cohort. This page explains each one.

## The toolbar patient count

The count beside the title is the size of your cohort:

- **All *N* patients** before any selection — the whole dataset.
- ***N* selected of *total* patients** once filters are active.

While a new result is being calculated the count **dims**, then brightens when it is ready.

Next to the count, **Unit of analysis: Patient** says what every number on the page counts: patients. A patient is counted once per filter value, however many times the value appears in their records. Hover or focus the label for the explanation.

![The toolbar with a filter active, reading "4 selected of 500 patients"](../assets/screenshots/end-user/identified-patients-summary.png)

## Counts inside filter cards

When no filters are active, a value shows its total patient count. Once filters are active, each value shows two numbers:

```text
included of total
```

For example `12 of 40` means:

- **40** patients in the whole dataset have that value (the denominator), and
- **12** of your currently selected patients have it (the numerator).

The patient count beside the page title is written the same way, such as **15 selected of 500 patients**. A single number means that no filter is active.

Both numbers count patients, each patient once. The numerator therefore never exceeds the number of selected patients or the denominator. This holds on every card, including the card where you made a selection.

Hover a value for the same figures in words. On an unselected value in a card that already has a selection, the hover text also says how many patients selecting it as well would add, because values in one card combine with OR. A value that matches no patients under the other cards' filters is [disabled](selecting-filters.md#values-that-cant-add-anyone-are-disabled).

The **Total** at the bottom of a card is the sum of its counts. A patient with two of the values is in it twice, and a patient with none isn't in it (they are counted in the [Not documented](screen-overview.md#not-documented) row), so it can be higher or lower than the number of patients. The card says which of these applies.

## In the Selected Patients drawer

The [Selected Patients drawer](selected-patients.md) adds more context:

- The **Selected Patients** tab, which is also what you see on the folded bar, gives the **count and your filters**, for example *"Selected Patients (34) — Stage (Stage IV)"*. If the filters don't fit, hover the tab to read them all.

Each filter matches patients **independently**; your cohort is the **intersection** of those matches. A value can match many patients on its own and still contribute to a small cohort once combined with other cards.

## When no patients match

If your criteria produce zero patients, the drawer explains *why*, in one of two ways:

{/* Uncomment once `zero-result-guidance.png` is captured & committed:
![The identified-patients panel explaining why a cohort is empty](../assets/screenshots/end-user/zero-result-guidance.png)
*/}

- **One filter matched nobody.** If a single filter matches 0 patients on its own, the Visualizer names that filter — for example, *"Grade (Cancer) matched 0 patients before intersection. Check spelling and selected values."* Review that filter's selected values.
- **The filters don't overlap.** If every filter matches patients on its own but their intersection is empty, the Visualizer explains that the filters have no overlap and suggests broadening one — *"Each filter matches patients independently, but their overlap is 0. Try broadening one filter."*

To recover, remove or broaden your most recent criterion, or use **Reset filters** to start over.

## Data availability

A missing filter, value, or finding does not necessarily mean a clinical fact is absent. It may reflect the loaded data, the extraction configuration, service availability, or terminology normalization.

:::caution

Do not treat an absent Visualizer value as a confirmed negative clinical finding without checking the source record.

:::
