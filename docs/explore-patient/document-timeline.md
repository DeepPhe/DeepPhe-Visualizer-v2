---
title: Patient Document Timeline
sidebar_label: Patient Document Timeline
---

# Patient Document Timeline

The **Patient Document Timeline** plots a patient's notes over time so you can pick the one you want to read.

![The Patient Document Timeline, with report-type rows and date-positioned document points](../assets/screenshots/end-user/document-timeline.png)

## Read the timeline

- **Report types** are arranged as **rows** (for example, pathology, clinical notes).
- Each **document** is a point positioned by its **date**.
- **Episode shapes and colors** group documents that belong to the same care episode. The key beside the heading names them, in the order of care: Pre-diagnostic (circle), Diagnostic (square), Medical Decision-making (diamond), Treatment (triangle), Follow-up (upside-down triangle) and Unknown (X, in black or white).
- The key always lists all six episodes. An episode with no documents for this patient reads **(0)**, with a dimmed outline for its marker.
- **Stacked** points are separate documents of one type on the same or nearby dates. Zoom in to spread them out, or [collapse the stacks](#collapse-stacks). When a patient has any, the key ends with a symbol of two circles; point at it, or move to it with **Tab**, to read what stacks mean.
- A **document count** near the heading shows how many notes the patient has.

## Zoom into a date range

The chart has two parts:

- The **detail view** on top shows the documents in the selected date range. Its date axis always runs from the start to the end of that range.
- The **overview strip** underneath always shows the patient's full date range. A small tick marks every document, in its report type's row and episode color. The dates at its left and right ends never change.

Two handles on the overview strip select the range the detail view shows.

- **Drag a handle** to move that end of the range. Each handle shows its date underneath while you are zoomed in. The handles cannot cross.
- **Drag the shaded window** between the handles to move the range without changing its length.
- **Press the strip outside the window** to center the range there.
- Use the buttons beside the heading to **zoom in**, **zoom out**, **pan earlier**, **pan later**, or **reset** to the full range. The percentage shows the current zoom, up to 1600%.
- When zoomed in, you can also **drag the detail view** sideways to pan.

Scrolling the mouse wheel over the chart scrolls the page; it does not zoom.

With the keyboard:

| Key | Where | Action |
| --- | --- | --- |
| `+` / `-` | Anywhere in the chart | Zoom in / out |
| `0` | Anywhere in the chart | Reset to the full range |
| `←` / `→` | A document point | Pan earlier / later |
| `←` / `→` | A handle or the window | Move it by 5% of the full range (**Shift**: 20%) |
| `Home` / `End` | A handle or the window | Move to the start or end of the full range |

Screen readers announce the selected range, for example "Showing Nov 22, 2010 to Mar 4, 2011", shortly after you stop changing it.

### Linked to the Event Timeline

When the patient also has an [Event Timeline](event-timeline.md), the two timelines are linked:

- They share one date range, wide enough for every document and every event. If events go back further than the first document, the document timeline starts earlier too, with empty space before its first document.
- Moving a handle, a button, or a key in either timeline moves both.
- Their overview strips, handles, and date axes line up, so a date sits directly above the same date in the other timeline.

### Unlink the timelines

Press **Unlink**, to the left of the overview strip in either timeline (under it on narrow screens), to zoom and pan each timeline on its own. Nothing moves when you unlink, and the strips stay lined up.

The same button then reads **Link**. Press it to move the timelines together again. The other timeline moves to the dates of the one whose button you pressed. The timelines are linked again when you open another patient.

The strips line up on screens at least 620 pixels wide. On narrower screens the timelines stay linked but do not line up.

A handle released within a few pixels of either end snaps to that end.

## Hide an episode

Click an episode in the key to hide its documents, and click it again to show them. An episode with no documents can't be clicked. All episodes are shown at first, and again when you open another patient.

While an episode is hidden, its name is crossed out, an eye with a line through it replaces its marker, and a note at the start of the key says how many documents are hidden, for example "14 of 20 documents hidden", or "14/20 hidden" where there is less room. The counts beside the report types and the heading still include them.

## Collapse stacks

When many documents are close in date, their stacks make the rows tall. Press the button with two circles at the end of the key to collapse every stack. Press it again to expand them. In a wide window the button also reads **Collapse stacks**.

- Documents of the same type and the same episode that overlap become **one marker with a number**. The number is how many documents it stands for. It keeps the episode's shape and color.
- Documents of different episodes keep separate markers. If a patient has only stacks like that, the symbol explains them but isn't a button.
- A marker sits in the middle of its documents' dates. When they are spread out, a **thick line** through it runs from the first document to the last.
- **Click a marker with a number**, or move to it and press **Enter** or **Space**, to list its documents by date. Choose one to open it. **Esc** closes the list.
- The marker that holds the **currently open** document has the outline, and the list marks that document with a check.
- **Zoom in** and documents that no longer overlap get their own markers again.

Collapsing hides nothing: the counts beside the report types, in the key and in the heading stay the same, and the overview strip still marks every document. Stacks stay collapsed while you open one document after another. They are expanded again when you open another patient.

## In a narrow window

The key gets shorter to stay on one line with the heading: first its label, then the episode names, such as "Pre-diag." for Pre-diagnostic. Point at an episode to read its full name. If there is still no room, the key moves to its own line under the heading.

## Open a document

- **Click a point** to open that document in the [Document Viewer](document-viewer.md).
- With the keyboard, move focus to a point and press **Enter** or **Space**.
- A point with a number [lists its documents](#collapse-stacks) first.
- The **currently open** document is drawn as a slightly larger point with an outline around it, so you can see where you are. The Document Viewer shows its episode.

## When dates collapse

Sometimes a dataset does not carry usable, distinct timestamps — for example, when every note resolves to a single date. When that happens, the ordinary date-positioned timeline is replaced by **episode dropdowns**:

{/* Uncomment once a collapsed-date patient is captured (set COLLAPSED_DATE_PATIENT_ID) & committed:
![The timeline's episode-dropdown fallback, shown when document dates collapse](../assets/screenshots/end-user/collapsed-date-episode-controls.png)
*/}

- Each episode that has documents gets a dropdown, in the same order as the key, labeled with the episode and its document count.
- **Show all documents** keeps every document in that episode visible.
- **Hide this episode** removes that episode's documents from view; the timeline reports how many documents are hidden.
- Choose a specific document from the dropdown to open it.

:::note

The episode-dropdown controls appear **only** when timestamps collapse. Most patients show the ordinary date-positioned timeline.

:::
