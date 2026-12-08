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
