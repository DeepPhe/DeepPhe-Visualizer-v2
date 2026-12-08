// How the patient view presents its panels.
//
// "alpha" keeps the reading the Event Timeline was ported with, faithful to
// DeepPhe-Viz-v2-alpha's committed code, and the panel layouts that shipped
// with it. "improved" applies the readability work: one containment level, a
// four-step type scale, a cancer comparison matrix, demoted unknown values, and
// timeline chrome that names what it is showing. "beta" is "improved" plus a
// more compact cancer table (the cancers as rows, the attributes as columns),
// so it counts as part of the improved family everywhere except that table.
//
// Only "improved" (shown as "Default") and "beta" (shown as "Compact") are
// offered; "alpha" is no longer selectable, and a stored "alpha" falls back to
// the default.

export const PATIENT_VIEW_PRESENTATION_STORAGE_KEY = "patientViewPresentation";

export const PATIENT_VIEW_PRESENTATION = Object.freeze({
  ALPHA: "alpha",
  IMPROVED: "improved",
  BETA: "beta",
});

export const DEFAULT_PATIENT_VIEW_PRESENTATION = PATIENT_VIEW_PRESENTATION.IMPROVED;

export const PATIENT_VIEW_PRESENTATION_OPTIONS = Object.freeze([
  {
    value: PATIENT_VIEW_PRESENTATION.IMPROVED,
    label: "Default",
    description: "Comparison matrix, one type scale, clearer timelines",
  },
  {
    value: PATIENT_VIEW_PRESENTATION.BETA,
    label: "Compact",
    description: "Default, with the cancers as rows: a shorter, wider comparison table",
  },
]);

export function normalizePatientViewPresentation(value) {
  return PATIENT_VIEW_PRESENTATION_OPTIONS.some((option) => option.value === value)
    ? value
    : DEFAULT_PATIENT_VIEW_PRESENTATION;
}
