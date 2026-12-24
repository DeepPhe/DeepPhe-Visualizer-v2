---
title: Use the Document Viewer
sidebar_label: Document Viewer
---

# Use the Document Viewer

The **Document Viewer** shows the text of a source note and highlights the clinical concepts found in it. It is where you confirm a finding against what the record actually says.

![The Document Viewer with the concept list and highlighted text mentions](../assets/screenshots/end-user/document-viewer-concept-list.png)

## Open a document

A note opens in the viewer when you:

- open a patient (the **most recent** note opens automatically);
- select a point on the [Patient Document Timeline](document-timeline.md);
- select a [cancer or tumor fact](cancer-tumor-detail.md);
- select an item in the [Patient Summary](patient-summary.md); or
- select a **linked** note related to a fact.

The viewer opens as a panel over the patient view. Close it with **×** or **Escape** to go back to the rest of the view. On a narrow screen the concept list sits above the note text, and has its own control to fold it away.

## Where the document came from

The document's **episode** is under its name, with the marker it has on the timeline.

A **breadcrumb** line below that tells you how the current note was chosen. It names the source context — for example:

- **Auto-selected · most recent document**;
- **Timeline**;
- **Cancer fact** or **Tumor fact**;
- **Linked document**; or
- **Patient summary**.

Where available, it also shows the document **type** and **date**. For a Patient Summary selection, it can show the **confidence** and the number of **sources** the finding was drawn from.

## Concept List

The **Concept List** tab lists the concepts found in the current note and drives the text highlights.

- Each **family** of concept groups has one color, the same in the text, the concept list, the Group Filter and the confidence chart. Groups of no family, such as Organ System, are light grey.
- A **legend** shows each color once, with the names of its groups in the note. To see which group a mention belongs to, hover it or move to it with the keyboard.
- Each concept shows its **mention count** in the note.
- Concepts are listed by **family** (Anatomy, Attribute, Device, Disorder, Finding, Intervention, Severity). **By label** shows one list; **By type** puts a heading on each family.
- Select one or more concept **chips** to outline their mentions in the text; **Clear** removes the selection. The other concepts keep their colors.
- Click a highlighted **text mention** to toggle its concept on or off. The text does not move when you do.
- A **negated** concept (recorded as absent) has a red **⊘** before its name, and its mentions in the text have one at their top right corner.
- Hover a mention for its details — the **concept**, **group**, **concept confidence**, and its **negated**, **uncertain**, and **historic** status.
- Where mentions overlap, the color is that of the one with the highest confidence.
- A thin line separates touching mentions of two groups that share a color.

## Group Filter

The **Group Filter** tab turns whole concept groups on or off.

![The Group Filter tab with group checkboxes and CHECK ALL / UNCHECK ALL](../assets/screenshots/end-user/document-viewer-group-filter.png)

- Enable or disable a group with its checkbox.
- **CHECK ALL** and **UNCHECK ALL** switch every group at once.
- Mentions of a disabled group stay in the text in plain grey, with no outline.
- Your group and tab choices stay as you move between notes of the same patient.

## Confidence Filter

The confidence filter hides concepts below a confidence level. It starts at 0%, with every concept listed and highlighted. Set the level with the slider above the tabs, or in the **Confidence Filter** tab.

![The Confidence Filter tab with the chart of concepts by confidence](../assets/screenshots/end-user/document-viewer-confidence-filter.png)

- The filter works by **concept**, at the concept's own confidence: all mentions of a concept are highlighted, or none are. A concept exactly at the level stays.
- Drag or click the **chart** or use the slider to set the level in **1%** steps; the current **confidence percentage** is shown. The chart counts each concept in the note **once**.
- In the text, mentions of a concept below the level read as plain text.
- A word can belong to several concepts. Only those at or above the level color it; its tooltip names the others.
- In the **Concept List**, concepts below the level are hidden. A line under the slider says how many, for example *"11 of 28 concepts are below 70% confidence and hidden."* The button beside it lists them under their own heading, with their confidence, and hides them again.
- When every concept in the note is below the level, a line above the text says so.
- If you open a note for a concept that is below the level, for example from the Patient Summary, its mentions are still **outlined**, and the details under the Concept List say that it is below the level.
- A **help** button explains how the filter works.

## When a note has no text

Some documents arrive without their full text. When that happens, the viewer shows a notice — *"This document payload does not include text. Mention overlays require full text."* — because the highlights and concept overlays need the note's text to place them.

:::caution

Concept highlights are produced by natural-language processing and may be incomplete or wrong. Read the surrounding text and confirm important findings against the source record.

:::
