---
title: Standalone Patient View
sidebar_label: Standalone Patient View
---

# Standalone Patient View

The **Patient View** is a separate page for looking up one patient by ID. Open it by adding `/patient` to the Visualizer's address, or from the page list in the Accessibility Statement.

![The standalone Patient Lookup form with a Patient ID field, Load Patient, and Random](../assets/screenshots/end-user/standalone-patient-lookup.png)

## Look up a patient

1. In **Patient Lookup**, enter a **Patient ID**.
2. Select **Load Patient**.

Or select **Random** to load a randomly chosen patient — useful for demonstrations.

- A **Patient ID** is required; the button stays unavailable until you enter one.
- If the ID cannot be loaded, the page shows an error message. Check the ID and that the services can return that patient.

## After a patient loads

No document is open when the patient loads, so you start with the whole page in view. Select a document, a fact or a summary item to open its note in the Document Viewer.

The standalone view shows:

- **Patient demographics** — an overview panel.
- **[Cancer and Tumor Detail](cancer-tumor-detail.md)** — a table of the patient's cancers and tumors, with facts you can select.
- **[Patient Document Timeline](document-timeline.md)** — the patient's notes over time.
- **[Event Timeline](event-timeline.md)** — extracted concepts plotted against the dates they relate to.
- **[Patient Summary](patient-summary.md)** — DeepPhe's findings for the patient, linked to their source notes.
- **[Document Viewer](document-viewer.md)** — the selected note, with concept highlights and filters.

To see a patient beside the cohort they belong to, open them from the Cohort Explorer instead. See [View an individual patient](overview.md).
