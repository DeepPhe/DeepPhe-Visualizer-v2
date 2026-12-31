---
title: Patient dots
sidebar_label: Patient dots
---

# Patient dots

When a filter value represents a **small** group, the Visualizer draws one **dot per patient** on that value's row instead of a single solid bar. Dots let you preview and open individual patients without changing your cohort.

![The Age at Dx card showing rows of individual patient dots](../assets/screenshots/end-user/age-at-diagnosis-filter.png)

## When dots appear

Dots appear only when **all** of these are true:

- the value represents **20 or fewer** patients;
- patient IDs are available for that value; and
- the dots fit side by side in the row without touching.

Any other value is a plain bar, which you click to select the value. A narrow card fits fewer dots. The same value can have dots in the [Filter Details dialog](filter-details.md), where the rows are wider. A faint bar behind the dots shows the scale. The **Bars behind dots** toolbar control hides or shows it, and your browser remembers the choice.

## Hover a dot to preview a patient

Point at a dot, or move to it with **Tab**, to open a **patient summary** tooltip. It stays open while the pointer is on it, and **Escape** closes it. Depending on the available data, the summary can include cancers, stage, biomarkers, treatments, procedures, test results, negated findings, uncertainty flags, and a note count. If it is longer than the space it has, scroll it, or press **Page Down** and **Page Up**. Hovering never changes your cohort.

## Click a dot to open a patient

What a click does depends on **where** the dot is:

- **On a main Cohort Explorer card** — clicking a dot opens that patient as a **tab in the Selected Patients drawer**. This works even when no filters are active, and it does **not** select the filter value or change the cohort.
- **Where dots are close together** — clicking opens a **list of the row's patients**, starting at the one nearest your click, so you can't open a neighbor by mistake. Point at a name for its summary, or choose it.
- **In the [Filter Details dialog](filter-details.md)** — clicking a dot **pins** the summary in place so you can read it. It does not open a patient tab.

:::note

Clicking a patient dot never selects the filter value. To narrow the cohort, click the value's label or bar instead — see [Select and combine filters](selecting-filters.md).

:::

Continue with [Explore a patient](../explore-patient/overview.md) to see what opens when you open a patient tab.
