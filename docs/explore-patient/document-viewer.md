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

In the embedded patient view, a **Close document** control returns focus to the rest of the view. Use the collapse/expand control in the card header to fold the whole viewer to a slim strip and back. Within the viewer, the **concept column** has its own collapse control, so you can widen the note text when you don't need the concept list.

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

- A **legend** maps each concept group to a color.
- Each concept shows its **mention count** in the note.
- Concepts are listed by **family** (Anatomy, Attribute, Device, Disorder, Finding, Intervention, Severity). **Group by label** shows one list; **Group by type** puts a heading on each family.
- Select one or more concept **chips** to outline their mentions in the text; **Clear** removes the selection. The other concepts keep their colors.
- Click a highlighted **text mention** to toggle its concept on or off. The text does not move when you do.
- A **negated** concept (recorded as absent) has a red **⊘** before its name, and its mentions in the text have one at their top right corner.
- Hover a mention for its details — the **concept**, **group**, **confidence** (of the concept or the mention, whichever the Confidence Filter uses), and its **negated**, **uncertain**, and **historic** status.
- Where mentions overlap, the color is that of the one with the highest confidence.

## Group Filter

The **Group Filter** tab turns whole concept groups on or off.

![The Group Filter tab with group checkboxes and CHECK ALL / UNCHECK ALL](../assets/screenshots/end-user/document-viewer-group-filter.png)

- Enable or disable a group with its checkbox.
- **CHECK ALL** and **UNCHECK ALL** switch every group at once.
- Mentions of a disabled group stay in the text in plain grey, with no outline.
- Your group, tab, and By Concept / By Mention choices stay as you move between notes of the same patient.

## Confidence Filter

The **Confidence Filter** tab greys out mentions below a confidence threshold. It starts at 0%, with every mention highlighted.

![The Confidence Filter tab with the threshold histogram and By Mention / By Concept options](../assets/screenshots/end-user/document-viewer-confidence-filter.png)

- Drag or click the **histogram** or use the slider to set the threshold in **1%** steps; the current **confidence percentage** is shown.
- Mentions below the threshold turn grey with a **dashed outline** in the text, and stay clickable.
- A word can belong to several concepts, and takes the color of the most certain one. If any of the others is below the threshold, the word keeps its color but gets the dashed outline too, and its tooltip names them.
- Concepts below the threshold get the same mark in the **Concept List**, and the legend above the list names it. In **By Mention** mode, a concept is marked when all of its mentions in the note are below.
- **By Mention** counts **every** mention in each confidence bucket.
- **By Concept** (the default) counts each concept **once**, at the concept's own confidence.
- A **help** control explains the difference between the two counting modes.

## When a note has no text

Some documents arrive without their full text. When that happens, the viewer shows a notice — *"This document payload does not include text. Mention overlays require full text."* — because the highlights and concept overlays need the note's text to place them.

:::caution

Concept highlights are produced by natural-language processing and may be incomplete or wrong. Read the surrounding text and confirm important findings against the source record.

:::
