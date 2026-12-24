---
title: Accessibility
sidebar_label: Accessibility
---

# Accessibility

The Visualizer includes controls and keyboard support for a range of visual and motion needs.

## The Accessibility menu

Select **Accessibility** in the toolbar of the Cohort Explorer or the standalone Patient View.

![The Accessibility panel with text size, high contrast, reduce motion, conformance and links](../assets/screenshots/end-user/display-controls.png)

- **Text size** — makes all text smaller or larger, from 75% to 150%, on every page. Rows, charts and both timelines grow to fit it. For text larger than 150%, use your browser's zoom as well.
- **High contrast** — strengthens text, borders and focus outlines.
- **Reduce motion** — turns off animation and transitions. The application also follows your operating system's reduced-motion preference.
- **Conformance** — the WCAG level the Visualizer aims for and where it stands.
- **Accessibility statement** and **Report a problem** — open in a new tab, so you keep your filters. Reports are public on GitHub, so don't include patient information. Installations that serve real patient data don't show the report link.

The display settings are stored by your browser between visits, and they apply to every page.

## Keyboard navigation

- On the Cohort Explorer, the first **Tab** stop is a link that skips the toolbar.
- Move between controls with **Tab** and **Shift+Tab**. A visible **focus indicator** shows the active control.
- Activate a focused button or filter value with **Enter** or **Space**.
- Close dialogs, and exit the maximized Selected Patients drawer or fold it, with **Escape**.

Specific interactions that are keyboard-operable:

- **Filter values** — focus a value and press **Enter** or **Space** to select or clear it.
- **Hierarchy groups** — the expand controls beside grouped values are focusable and can be toggled from the keyboard.
- **Patient dots** — focus a dot to see the patient summary, use **Page Down** and **Page Up** if it is long, and press **Escape** to close it. Press **Enter** or **Space** to open that patient. Where dots are close together, the row of dots is one control: press **Enter** to list its patients, then use the arrow keys.
- **Drawer tabs** — patient tabs and their close controls are reachable by keyboard.
- **Timeline points** — focus a document point and press **Enter** or **Space** to open it.
- **Patient Summary links and menus** — source-linked items and their document pickers are operable by keyboard.
- **Document mentions** — highlighted text mentions in the Document Viewer can be toggled by keyboard.

## Live updates

The patient count and result updates are announced to assistive technology as they change, so you are not left with a stale number.

## Accessibility Statement

The **Accessibility Statement** is linked from the Accessibility menu. It records the current conformance:

- **Target:** WCAG 2.2 Level AA
- **Status:** Partially conformant
- **Audit:** December 22, 2026. Of 55 criteria, 44 are met, 0 are not, and 11 do not apply. Not yet tested with a screen reader. See the [WCAG 2.2 audit](../reference/wcag-2.2-audit.md)

If a control is difficult to use with assistive technology, note the page, the control's label, your browser, and your assistive-technology version when reporting the issue.
