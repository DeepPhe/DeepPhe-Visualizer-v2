---
title: Patient Summary
sidebar_label: Patient Summary
---

# Patient Summary

The **Patient Summary** card gives a structured, at-a-glance overview of a patient and lets you jump from any finding to the note it came from. It appears in the [embedded patient view](overview.md) when the patient has summary data.

![The Patient Summary card with grouped findings and source-linked items](../assets/screenshots/end-user/patient-summary-card.png)

## What it groups

The card shows DeepPhe's output as DeepPhe produced it, with its own names, values and grouping:

- one section per **cancer**, listing its attributes as *name: value* (for example, `Stage: II`);
- one section per **tumor**, with that tumor's attributes; and
- one section per DeepPhe **concept group** (for example, *Neoplasm*, *Finding*, *Intervention or Procedure*).

Use the collapse/expand control in the card header to fold the card to a slim strip and back.

## Reading the indicators

Items are styled to convey clinical meaning:

- **Negated** items (findings recorded as absent) keep their DeepPhe name, are dimmed, and carry a **`negated`** chip.
- **Historic** items appear muted and carry a small labeled chip.
- **Uncertain** items carry a small labeled chip.

## Filter by confidence

Each finding carries an **extraction confidence** — how sure the natural-language processing was about it. A **Confidence** slider in the card header greys out findings below a chosen threshold so you can focus on the most certain results.

![The Patient Summary confidence slider, with a message noting how many findings are below the threshold](../assets/screenshots/end-user/patient-summary-confidence-slider.png)

- Drag the slider between **0%** and **100%** (in 5% steps) to set the minimum confidence.
- Findings below the threshold turn grey with a **dashed outline**, but stay in place and still open their notes. A live message reports how many — for example, *"3 findings below 85% confidence greyed out."*
- Findings with **no confidence score** are never greyed out.

:::note

The threshold starts at **0%**, so the card opens with nothing greyed out. Raise the slider to make the more certain findings stand out.

:::

## Follow an item to its source note

An item that resolves to one or more source notes is shown as an **interactive link**:

- A **single-source** item opens its source note directly in the [Document Viewer](document-viewer.md).
- A **multi-source** item shows a **count** (for example, "(4)") and, when clicked, opens a **document picker** listing its sources.

In the picker:

- sources are **ranked by confidence**, highest first;
- the **highest-confidence** source is labeled;
- the note that is **currently open** is marked; and
- choosing a note opens it in the Document Viewer.

![The multi-source document picker, ranked by confidence](../assets/screenshots/end-user/patient-summary-source-picker.png)

Selecting the same **single-source** item again clears the selection and closes its note.

:::note

Not every summary item has a resolvable source note. Items that cannot be tied to a note are shown as plain text rather than links.

:::
