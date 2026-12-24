// Hover text for labels and numbers whose meaning is not obvious from the
// screen alone. Kept in one place so the wording stays consistent and can be
// checked against the code it describes.

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function describeCancerCount(count) {
  return `DeepPhe identified ${plural(count, "separate cancer")} for this patient, compared side by side below. Each cancer lists its own tumors.`;
}

export function describeDocumentCount(count) {
  return `${plural(count, "document")} for this patient. Each dot is one document, placed on its date; its shape and color show the document's episode (see the key).`;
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

export const UNIT_OF_ANALYSIS_DESCRIPTION =
  "Each patient is counted once per filter value, however many times the value appears in their records.";

export const DISABLED_FILTER_ROW_EXPLANATION = "Unavailable: no patients with this value match the other filters.";

/** What a card's "Not documented" row counts, by where the card's values come from. */
export const NOT_DOCUMENTED_EXPLANATIONS = Object.freeze({
  nlp: "DeepPhe found no value for this in the patient's documents. That does not mean the patient has none.",
  omop: "The patient's OMOP record has no value for this. That does not mean the patient has none.",
  both: "The patient's OMOP record has no value for this, and DeepPhe found none in the documents. That does not mean the patient has none.",
});
export const NOT_DOCUMENTED_FAILED_MESSAGE =
  "The patients without a value could not be counted, so the cards have no \"Not documented\" row. The other counts are complete. Reload the page to try again.";
export const DISABLED_NOT_DOCUMENTED_EXPLANATION =
  "Unavailable: every patient who matches the other filters has a value documented.";

/**
 * Hover text and accessible name for one filter row. `included` is the number
 * of currently selected patients who have this value; it is undefined until a
 * filter is active. `available` is how many patients selecting the row as well
 * would match (other cards' filters applied); pass it only for an unselected
 * row, and the text then says how many patients selecting it would add.
 * `isNotDocumented` is for the row of the patients who have none of the values.
 */
export function describeFilterRowCount(label, total, included, available, isNotDocumented = false) {
  const safeTotal = Math.max(0, Math.round(Number(total) || 0));
  const totalText = `${safeTotal.toLocaleString()} patient${safeTotal === 1 ? "" : "s"} with ${
    isNotDocumented ? "no value documented" : "this value"
  }`;
  const numericIncluded = Number(included);
  if (included === undefined || included === null || !Number.isFinite(numericIncluded)) {
    return `${label}: ${totalText}.`;
  }
  const safeIncluded = Math.max(0, Math.round(numericIncluded));
  const verb = safeTotal === 1 ? "is" : "are";
  let text =
    safeIncluded === safeTotal
      ? `${label}: ${totalText}, ${safeTotal === 1 ? "who is" : "all of whom are"} in the current selection.`
      : `${label}: ${safeIncluded.toLocaleString()} of the ${totalText} ${verb} in the current selection.`;
  const numericAvailable = Number(available);
  if (available !== undefined && available !== null && Number.isFinite(numericAvailable)) {
    const added = Math.max(0, Math.round(numericAvailable)) - safeIncluded;
    if (added > 0) {
      text += ` Also selecting it would add ${added.toLocaleString()} patient${added === 1 ? "" : "s"}.`;
    }
  }
  return text;
}

/**
 * Why the total under a filter card is not the number of patients, or null when nothing needs
 * explaining. `patientsWithValue` is how many patients have at least one of the card's values. Until
 * it is known the total itself decides: a total below the patient count means some have none, and
 * one above it means some have more than one. `notDocumentedCount` is the count of the card's "Not
 * documented" row as shown, such as "51 of 147". It is the last word on whether some have none, and it
 * is said here because in a long card that row is out of view.
 */
export function describeCardTotal({ total, patientCount, patientsWithValue, notDocumentedCount = "" }) {
  if (!Number.isFinite(patientCount) || patientCount <= 0) {
    return null;
  }
  const isKnown = Number.isFinite(patientsWithValue);
  const someHaveNone = (isKnown ? patientsWithValue : total) < patientCount;
  const someHaveSeveral = total > (isKnown ? patientsWithValue : patientCount);
  if (notDocumentedCount) {
    return `${notDocumentedCount} not documented${someHaveSeveral ? ", some have more than one" : ""}`;
  }
  if (someHaveNone && someHaveSeveral) {
    return "Some have none, some more than one";
  }
  if (someHaveNone) {
    return "Some patients have none";
  }
  return someHaveSeveral ? "Some patients have more than one" : null;
}

export const EPISODE_KEY_LABEL = "Episode (click to hide):";
export const EPISODE_HIDE_EXPLANATION = "Hide this episode's documents on the timeline";
export const EPISODE_SHOW_EXPLANATION = "Show this episode's documents on the timeline";
export const STACKED_DOCUMENTS_KEY_LABEL = "Stacked = separate documents, close in date";

/** The button that unlinks the document and event timelines, and links them again. */
export const TIMELINES_LINKED_EXPLANATION =
  "The timelines are linked: zooming or panning one moves both. Unlink them to move each on its own.";
export const TIMELINES_UNLINKED_EXPLANATION =
  "The timelines are not linked. Link them to move both together again; the other one moves to the dates shown here.";

/** Shown while any episode is hidden on the Patient Document Timeline. */
export function describeHiddenDocuments(hiddenCount, totalCount) {
  return `${hiddenCount} of ${plural(totalCount, "document")} hidden`;
}

/**
 * The Event Timeline's caption count, in plain words. Relations in the same row
 * with the same two dates share one bar, so bars can be fewer than relations.
 * totalCount, when given, is the patient's total while the list shows fewer ("1 of 3 relations").
 */
export function describeRelationBars(relationCount, barCount, totalCount) {
  const relations =
    totalCount === undefined
      ? `${relationCount} ${relationCount === 1 ? "relation" : "relations"}`
      : `${relationCount} of ${totalCount} ${totalCount === 1 ? "relation" : "relations"}`;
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
// Off for now: the circles were confusing. True brings back both rings and their key.
export const SHOW_DOCUMENT_RINGS = false;
export const DOCUMENT_RING_KEY_LABEL = "Rings:";
export const DOCUMENT_RING_EXPLANATIONS = {
  selected: {
    label: "Open in viewer",
    explanation:
      "Large dark ring: the document currently open in the Document viewer below. Click any dot to open that document instead; exactly one document is open at a time.",
  },
  relevant: {
    label: "Relevant document",
    explanation:
      "Solid gold ring: this document is cited as evidence for the fact you selected in Cancer and Tumor Detail or the patient summary, or it mentions a concept from the Event Timeline bar(s) you clicked. Select a different fact or click a bar to move these rings; with no fact selected and no bar clicked, no dot has this ring.",
  },
};

/** Hover text for the Document Timeline's "Reset selection" button. */
export const RESET_SELECTION_EXPLANATION =
  "Clear every selection: closes the open document, deselects the fact chosen in Cancer and Tumor Detail or the summary, and unclicks every Event Timeline bar. No dot or bar is marked as selected. Zoom is not changed (use the ↻ button for that).";
export const RESET_SELECTION_NOTHING_SELECTED =
  "Nothing is selected: no document is open, no fact is chosen, and no Event Timeline bar is clicked, so there is nothing to clear.";

/**
 * The "C" marker on concept filter cards.
 * Concept filters come from DeepPhe's concept groups (concepts found in the
 * notes, grouped by semantic type); attribute filters come from the values
 * DeepPhe assigned to a cancer or tumor.
 */
export const CONCEPT_MARKER_LABEL = "C";
export const CONCEPT_FILTER_EXPLANATION =
  "C = concept filter. Each row is a concept DeepPhe found in a patient's notes, grouped by type (for example Neoplasm, Finding or Gene). A patient counts once they have at least one such concept, wherever it appeared: it is not tied to a particular cancer or tumor. Cards without a C are attribute filters (values DeepPhe assigned to a cancer or tumor, such as a tumor's Quadrant or Laterality) or structured record fields (such as Age at Dx or Race). Clinical Course of Disease, Test Results and Cancer combine concepts with one of these, and have no C.";
