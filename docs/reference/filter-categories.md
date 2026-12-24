---
title: Filter categories
---

# Filter categories

The filters shown depend on the available dataset. The Visualizer organizes recognized filters into these sections.

| Section | Typical content |
| --- | --- |
| Demographics | Age at diagnosis, race, ethnicity, gender |
| Cancer Major Attributes | Cancer (from OMOP and from the notes), location, topography, histology |
| Tumor Attributes | Laterality, quadrant, clockface, tissue |
| Staging and Disease Extent | Overall stage, TNM stage, behavior, lymph involvement, metastatic site, severity |
| Pathology and Grade | Grade systems, differentiation, Gleason grade, pathologic process |
| Clinical Status | Clinical course of disease, comorbidities, performance status |
| Biomarkers | HER2, estrogen and progesterone receptor status, microsatellite status, BRCA, genes and gene products |
| Treatments and Interventions | Treatments, procedures, therapy regimens, pharmacologic substances |
| Possible Comorbidities | Findings, diseases or disorders and their qualifiers, test results |

Cards are in order of importance within a section. A kind of data the Visualizer doesn't recognize gets a card in an **Uncategorized** section at the end, so nothing is left out silently.

## Why filters can vary

A configured filter is displayed only when the current services return the corresponding class or data. Different datasets, pipelines, and DeepPhe configurations may therefore show different cards.

A finding that DeepPhe gives to both cancers and tumors, such as Grade or Laterality, has a card for each: **Grade (Cancer)** and **Grade (Tumor)**.

Clinical Course of Disease, Test Results and Cancer each [combine two lists](../cohort-explorer/screen-overview.md#combined-cards). This needs a matching version of dphe-data-api; with an older one the lists have separate cards.

The [Not documented](../cohort-explorer/screen-overview.md#not-documented) row at the end of a card needs a matching version of dphe-data-api too. With an older one the cards don't have it.

Some cards combine detailed source values into clinically useful parent groups. Expand a grouped value when you need its more specific children.
