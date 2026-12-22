// Results of the WCAG 2.2 Level AA audit, one entry per Level A and AA criterion.
// The Accessibility Statement shows these, and the conformance line in the
// Accessibility menu is counted from them. How each failure was found, where it
// is and how to fix it: docs/reference/wcag-2.2-audit.md. Change a result only
// after testing it again.
export const WCAG_RESULT = {
  MET: "Met",
  NOT_MET: "Not met",
  NOT_APPLICABLE: "Does not apply",
};

const { MET, NOT_MET, NOT_APPLICABLE } = WCAG_RESULT;

export const WCAG_AUDIT_DATE = "December 22, 2026";

export const WCAG_AUDIT_CRITERIA = [
  ["1.1.1", "Non-text Content", "A", MET, ""],
  ["1.2.1", "Audio-only and Video-only (Prerecorded)", "A", NOT_APPLICABLE, "There is no audio or video."],
  ["1.2.2", "Captions (Prerecorded)", "A", NOT_APPLICABLE, "There is no audio or video."],
  ["1.2.3", "Audio Description or Media Alternative (Prerecorded)", "A", NOT_APPLICABLE, "There is no audio or video."],
  ["1.2.4", "Captions (Live)", "AA", NOT_APPLICABLE, "There is no audio or video."],
  ["1.2.5", "Audio Description (Prerecorded)", "AA", NOT_APPLICABLE, "There is no audio or video."],
  [
    "1.3.1",
    "Info and Relationships",
    "A",
    MET,
    "",
  ],
  ["1.3.2", "Meaningful Sequence", "A", MET, ""],
  ["1.3.3", "Sensory Characteristics", "A", MET, ""],
  ["1.3.4", "Orientation", "AA", MET, ""],
  [
    "1.3.5",
    "Identify Input Purpose",
    "AA",
    MET,
    "",
  ],
  [
    "1.4.1",
    "Use of Color",
    "A",
    MET,
    "",
  ],
  ["1.4.2", "Audio Control", "A", NOT_APPLICABLE, "There is no audio."],
  [
    "1.4.3",
    "Contrast (Minimum)",
    "AA",
    MET,
    "",
  ],
  ["1.4.4", "Resize Text", "AA", MET, ""],
  ["1.4.5", "Images of Text", "AA", MET, ""],
  [
    "1.4.10",
    "Reflow",
    "AA",
    MET,
    "",
  ],
  ["1.4.11", "Non-text Contrast", "AA", MET, ""],
  ["1.4.12", "Text Spacing", "AA", MET, "Some long labels are cut short sooner. The full text shows on hover."],
  [
    "1.4.13",
    "Content on Hover or Focus",
    "AA",
    MET,
    "",
  ],
  ["2.1.1", "Keyboard", "A", MET, ""],
  ["2.1.2", "No Keyboard Trap", "A", MET, ""],
  ["2.1.4", "Character Key Shortcuts", "A", MET, ""],
  ["2.2.1", "Timing Adjustable", "A", MET, ""],
  ["2.2.2", "Pause, Stop, Hide", "A", MET, ""],
  ["2.3.1", "Three Flashes or Below Threshold", "A", MET, ""],
  ["2.4.1", "Bypass Blocks", "A", MET, "Headings, landmarks and, on the Cohort Explorer, a skip link."],
  ["2.4.2", "Page Titled", "A", MET, ""],
  [
    "2.4.3",
    "Focus Order",
    "A",
    MET,
    "",
  ],
  ["2.4.4", "Link Purpose (In Context)", "A", MET, ""],
  ["2.4.5", "Multiple Ways", "AA", NOT_MET, "No page links to the standalone Patient View. It opens only from its address."],
  ["2.4.6", "Headings and Labels", "AA", MET, ""],
  ["2.4.7", "Focus Visible", "AA", MET, ""],
  [
    "2.4.11",
    "Focus Not Obscured (Minimum)",
    "AA",
    MET,
    "",
  ],
  ["2.5.1", "Pointer Gestures", "A", MET, ""],
  ["2.5.2", "Pointer Cancellation", "A", MET, ""],
  [
    "2.5.3",
    "Label in Name",
    "A",
    MET,
    "",
  ],
  ["2.5.4", "Motion Actuation", "A", NOT_APPLICABLE, "Nothing responds to moving the device."],
  [
    "2.5.7",
    "Dragging Movements",
    "AA",
    MET,
    "",
  ],
  [
    "2.5.8",
    "Target Size (Minimum)",
    "AA",
    NOT_MET,
    "In crowded rows, patient dots are smaller than 24 by 24 pixels and too close together. So are Event Timeline rows.",
  ],
  ["3.1.1", "Language of Page", "A", MET, ""],
  ["3.1.2", "Language of Parts", "AA", NOT_APPLICABLE, "All content is in English."],
  ["3.2.1", "On Focus", "A", MET, ""],
  ["3.2.2", "On Input", "A", MET, ""],
  ["3.2.3", "Consistent Navigation", "AA", MET, ""],
  ["3.2.4", "Consistent Identification", "AA", MET, ""],
  ["3.2.6", "Consistent Help", "A", MET, ""],
  ["3.3.1", "Error Identification", "A", MET, ""],
  ["3.3.2", "Labels or Instructions", "A", MET, ""],
  ["3.3.3", "Error Suggestion", "AA", MET, ""],
  [
    "3.3.4",
    "Error Prevention (Legal, Financial, Data)",
    "AA",
    NOT_APPLICABLE,
    "Nothing here is a legal or financial transaction or changes stored data.",
  ],
  ["3.3.7", "Redundant Entry", "A", NOT_APPLICABLE, "No process asks for the same information twice."],
  ["3.3.8", "Accessible Authentication (Minimum)", "AA", NOT_APPLICABLE, "There is no sign-in."],
  [
    "4.1.2",
    "Name, Role, Value",
    "A",
    MET,
    "",
  ],
  [
    "4.1.3",
    "Status Messages",
    "AA",
    MET,
    "",
  ],
].map(([id, name, level, result, note]) => ({ id, name, level, result, note }));

export function countWcagResults(criteria = WCAG_AUDIT_CRITERIA) {
  const count = (result) => criteria.filter((criterion) => criterion.result === result).length;
  return {
    total: criteria.length,
    met: count(MET),
    notMet: count(NOT_MET),
    notApplicable: count(NOT_APPLICABLE),
  };
}
