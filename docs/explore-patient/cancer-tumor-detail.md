---
title: Cancer and Tumor Detail
sidebar_label: Cancer and Tumor Detail
---

# Cancer and Tumor Detail

The **Cancer and Tumor Detail** panel compares a patient's cancers and tumors in one table. Selecting a fact opens the note it came from, so you can verify it against the source.

## Read the table

- Each **row** is one cancer.
- Each **column** is one attribute, such as **Location**, **Laterality**, **Grade**, **Stage**, **Gene(s)** or **TNM**. Only attributes that have a value for at least one cancer get a column.
- Attributes of a tumor have their own columns, under a **Tumor** heading. A cancer can have more than one tumor.
- A **dash** means that DeepPhe found no value. It isn't a negative result.
- The small number beside a cancer, such as **7/8**, is how many of its fields have a value.

If the panel is too narrow for the columns, the table turns on its side: attributes become rows and cancers become columns.

Use the collapse/expand control in the panel header to fold the panel to a slim strip and back, giving more room to the other sections.

## Select a fact

![A selected cancer fact, with the note it came from open in the Document Viewer](../assets/screenshots/end-user/patient-fact-linked-timeline.png)

Select a value in the table. If it is linked to a source note, that note opens in the [Document Viewer](document-viewer.md) with the matching concept selected.

Select the same value again to clear it and its highlights.

:::note

Not every fact links to a note. Selecting a fact with no source note highlights it in the table but does not open a document.

:::

Related notes shown for a fact carry their own context in the Document Viewer's breadcrumb — see [Use the Document Viewer](document-viewer.md#where-the-document-came-from).
