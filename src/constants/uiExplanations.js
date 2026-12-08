// Hover text for labels and numbers whose meaning is not obvious from the
// screen alone. Kept in one place so the wording stays consistent and can be
// checked against the code it describes.

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export const DIFFERS_EXPLANATION =
  "The cancers do not all have the same value here. A missing value (—) counts as different.";

export function describeDifferingCount(count) {
  return `${plural(count, "row")} tagged "differs": the cancers do not all have the same value there. A missing value counts as different.`;
}

export function describeCancerCount(count) {
  return `DeepPhe identified ${plural(count, "separate cancer")} for this patient, compared side by side below. Each cancer lists its own tumors.`;
}

export function describeDocumentCount(count) {
  return `${plural(count, "document")} for this patient. Each dot is one document, placed on its date; its color is the document's episode (key below the chart).`;
}

export function describeRelationCount(label) {
  return `${label}. Each relation places one event relative to two dates (before, on, overlapping or after each), read from this patient's event-timeline file.`;
}

export const DEMOGRAPHIC_FIELD_EXPLANATIONS = Object.freeze({
  "First Encounter": "Date of the patient's earliest document, not an OMOP visit date.",
  "Last Encounter": "Date of the patient's latest document, not an OMOP visit date.",
  "Birth Date": "Birth date from the patient record.",
  Gender: "From the patient's OMOP record (the DeepPhe patient record if OMOP has none).",
  "Age at Dx": "Age at diagnosis as stored in the patient's OMOP record. It is not computed from the dates shown here.",
  "Race/Ethnicity":
    "From the patient's OMOP record. A part recorded as unknown is left out, so only race may appear.",
  "Cancer Type(s)": "Cancer types from the patient's OMOP record.",
});

/**
 * Hover text for one filter row. `included` is the number of patients with
 * this value who also match the current filters; it is undefined until a
 * filter is active.
 */
export function describeFilterRowCount(label, total, included) {
  const safeTotal = Math.max(0, Math.round(Number(total) || 0));
  const totalText = `${safeTotal.toLocaleString()} patient${safeTotal === 1 ? "" : "s"} with this value`;
  const numericIncluded = Number(included);
  if (!Number.isFinite(numericIncluded)) {
    return `${label}: ${totalText}.`;
  }
  const safeIncluded = Math.max(0, Math.round(numericIncluded));
  if (safeIncluded === safeTotal) {
    return `${label}: ${totalText}, all of whom match the current filters.`;
  }
  return `${label}: ${safeIncluded.toLocaleString()} of the ${totalText} match the current filters.`;
}

export const EPISODE_KEY_LABEL = "Dot color = episode:";

/**
 * The Event Timeline's caption count, in plain words. Relations in the same row
 * with the same two dates share one bar, so bars can be fewer than relations.
 */
export function describeRelationBars(relationCount, barCount) {
  const relations = `${relationCount} ${relationCount === 1 ? "relation" : "relations"}`;
  if (relationCount === barCount) {
    return `${relations}, one bar each`;
  }
  const bars = `${barCount} ${barCount === 1 ? "bar" : "bars"}`;
  return `${relations} on ${bars}: relations in the same row with the same start and end dates share a bar`;
}

/**
 * The rings around Document Timeline dots. The fill color is the episode (see
 * EPISODE_KEY_LABEL); a ring adds one fact about the document. A dot can carry
 * several rings at once.
 */
export const DOCUMENT_RING_KEY_LABEL = "Rings:";
export const DOCUMENT_RING_EXPLANATIONS = {
  selected: {
    label: "Open in viewer",
    explanation:
      "Large dark ring: the document currently open in the Document viewer below. Click any dot to open that document instead; exactly one document is open at a time.",
  },
  eventLinked: {
    label: "Event-linked",
    explanation:
      "Solid gold ring: this document mentions at least one concept from the Event Timeline bar(s) you clicked. Click a bar on the Event Timeline to see which documents it came from; click it again to clear. With no bar clicked, no dot has this ring.",
  },
  factLinked: {
    label: "Fact-linked",
    explanation:
      "Dotted ring: this document is cited as evidence for the fact you selected in Cancer and Tumor Detail or the patient summary. Select a different fact to move these rings; with no fact selected, no dot has this ring.",
  },
};

/** Hover text for the Document Timeline's "Reset selection" button. */
export const RESET_SELECTION_EXPLANATION =
  "Clear every selection: closes the open document, deselects the fact chosen in Cancer and Tumor Detail or the summary, and unclicks every Event Timeline bar. All rings disappear from the Document Timeline and the Event Timeline shows no bar as selected. Zoom is not changed (use the ↻ button for that).";
export const RESET_SELECTION_NOTHING_SELECTED =
  "Nothing is selected: no document is open, no fact is chosen, and no Event Timeline bar is clicked, so there are no rings to clear.";

/**
 * The "C" marker on concept filter cards and on each section's Concepts toggle.
 * Concept filters come from DeepPhe's concept groups (concepts found in the
 * notes, grouped by semantic type); attribute filters come from the values
 * DeepPhe assigned to a cancer or tumor.
 */
export const CONCEPT_MARKER_LABEL = "C";
export const CONCEPT_FILTER_EXPLANATION =
  "C = concept filter. Each row is a concept DeepPhe found in a patient's notes, grouped by type (for example Body Part, Finding or Gene). A patient counts once they have at least one such concept, wherever it appeared: it is not tied to a particular cancer or tumor. Cards without a C are attribute filters (values DeepPhe assigned to a cancer or tumor, such as a tumor's Quadrant or Laterality) or structured record fields (such as Age at Dx or Race).";
