---
title: View an individual patient
sidebar_label: View an individual patient
---

# View an individual patient

Opening a patient lets you move from a cohort-level summary to the **source notes** behind each finding. There are two ways to view a patient.

## Two ways to open a patient

**Embedded patient view (inside the Selected Patients drawer).** Open it from the Cohort Explorer by:

- clicking a [patient dot](../cohort-explorer/patient-dots.md) on a filter card, or
- expanding a row in the [Selected Patients table](../cohort-explorer/patients-table.md) and selecting **Show in Document Viewer** (or right-clicking the row and choosing **Open in new tab**).

The patient opens as a tab in the drawer.

![The embedded patient view with demographics, Cancer and Tumor Detail, the document timeline, and the Patient Summary](../assets/screenshots/end-user/embedded-patient-view.png)

**Standalone Patient View (at `/patient`).** A separate page where you look a patient up by ID. It has the same sections as the embedded view, without the cohort around it. See [Standalone Patient View](standalone-patient-view.md).

## What the patient view contains

Depending on the available data, the view can include:

- **Demographics** — details such as first and last encounter, gender, age at diagnosis, and race.
- **[Cancer and Tumor Detail](cancer-tumor-detail.md)** — a table of the patient's cancers and tumors, with facts you can select.
- **[Patient Document Timeline](document-timeline.md)** — the patient's notes plotted over time.
- **[Event Timeline](event-timeline.md)** — extracted concepts plotted against the dates they relate to.
- **[Patient Summary](patient-summary.md)** — everything DeepPhe found for the patient, grouped by cancer, tumor and concept group.
- **[Document Viewer](document-viewer.md)** — the text of the selected note, with concept highlights and filters.

:::note

Sections are **omitted when their supporting data is unavailable**. For example, a patient with no temporal relation data has no Event Timeline.

:::

## Follow a finding to its source

The most powerful thing this view does is let you **trace a finding to the note it came from**:

- Select a fact in [Cancer and Tumor Detail](cancer-tumor-detail.md), or a linked item in the [Patient Summary](patient-summary.md), to open its source note in the [Document Viewer](document-viewer.md).

Always confirm extracted findings against the source note before relying on them clinically.
