---
title: Patient Summary
sidebar_label: Patient Summary
---

# Patient Summary

The **Patient Summary** card gives a structured, at-a-glance overview of a patient and lets you jump from any finding to the note it came from. It appears in both the embedded and the standalone [patient view](overview.md).

![The Patient Summary card with grouped findings and source-linked items](../assets/screenshots/end-user/patient-summary-card.png)

## What it groups

The card shows DeepPhe's output as DeepPhe produced it, with its own names, values and grouping:

- one section per **cancer**, listing its attributes as *name: value* (for example, `Stage: II`);
- one section per **tumor**, with that tumor's attributes; and
- one section per DeepPhe **concept group** (for example, *Neoplasm*, *Finding*, *Intervention or Procedure*).

Use the collapse/expand control in the card header to fold the card to a slim strip and back.

## Reading the indicators

**Negated** items (findings recorded as absent) keep their DeepPhe name, are dimmed, and carry a **`negated`** chip. Nothing else is labeled.

## Filter by confidence

Each finding carries an **extraction confidence** — how sure the natural-language processing was about it. A **Confidence** slider in the card header hides findings below a chosen level so you can focus on the most certain results.

![The Patient Summary confidence slider, with a message noting how many findings are below the level](../assets/screenshots/end-user/patient-summary-confidence-slider.png)

- Drag the slider between **0%** and **100%** (in 5% steps) to set the minimum confidence.
- Findings below the level are hidden; one exactly at the level stays. A line under the header says how many, for example *"81 of 245 findings are below 85% confidence and hidden."* Each section with hidden findings says how many of its own are hidden, also when that is all of them.
- **Show findings below 85%**, beside that line, lists them at the end of their section, under a *"Below 85% confidence"* heading and with their confidence. They still open their notes. The same button hides them again.
- Findings with **no confidence score** are never hidden.
- A finding's confidence here is the highest confidence of its mentions in the notes. The Document Viewer goes by the concept's own confidence, which can be higher or lower, and it has its own slider. The two can treat the same finding differently.

:::note

The slider starts at **0%**, so the card opens with nothing hidden. It changes only this card, never the filter page or its patient counts.

:::

## Follow an item to its source note

An item that resolves to one or more source notes is shown as an **interactive link**:

- A **single-source** item opens its source note directly in the [Document Viewer](document-viewer.md).
- A **multi-source** item shows a **count** (for example, "(4)") and, when clicked, opens a **document picker** listing its sources.

In the picker:

- sources are **ranked by confidence**, highest first, with the percentage beside each;
- the note that is **currently open** has a check mark; and
- choosing a note opens it in the Document Viewer.

![The multi-source document picker, ranked by confidence](../assets/screenshots/end-user/patient-summary-source-picker.png)

Selecting the same **single-source** item again clears the selection and closes its note.

:::note

Not every summary item has a resolvable source note. Items that cannot be tied to a note are shown as plain text rather than links.

:::
