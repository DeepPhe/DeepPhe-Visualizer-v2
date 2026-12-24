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
/** Used where the header has no room for the full label. */
export const EPISODE_KEY_SHORT_LABEL = "Episode:";
export const EPISODE_HIDE_EXPLANATION = "Hide this episode's documents on the timeline";
export const EPISODE_SHOW_EXPLANATION = "Show this episode's documents on the timeline";
export const EPISODE_EMPTY_EXPLANATION = "This patient has no documents in this episode";
export const STACKED_DOCUMENTS_KEY_LABEL = "Stacked";
export const STACKED_DOCUMENTS_EXPLANATION =
  "Stacked markers are separate documents, close in date. Zoom in to spread them out.";
/** The button that takes the place of that symbol when a stack can be collapsed. */
export const COLLAPSE_STACKS_LABEL = "Collapse stacks";
export const COLLAPSE_STACKS_EXPLANATION = `${STACKED_DOCUMENTS_EXPLANATION} Click to show each stack as one marker with its number of documents. Each episode keeps its own marker.`;
export const EXPAND_STACKS_EXPLANATION =
  "A marker with a number stands for that many documents of one type and episode, close in date. A thick line through it runs from the first to the last of them. Click the marker to list them. Click here to show a marker for every document again.";
export const STACKS_COLLAPSED_STATUS =
  "Stacks collapsed. Markers with a number stand for that many documents.";
export const STACKS_EXPANDED_STATUS = "Stacks expanded. Every document has its own marker.";

/** The button that unlinks the document and event timelines, and links them again. */
export const TIMELINES_LINKED_EXPLANATION =
  "The timelines are linked: zooming or panning one moves both. Unlink them to move each on its own.";
export const TIMELINES_UNLINKED_EXPLANATION =
  "The timelines are not linked. Link them to move both together again; the other one moves to the dates shown here.";

/** Shown while any episode is hidden on the Patient Document Timeline. */
export function describeHiddenDocuments(hiddenCount, totalCount) {
  return `${hiddenCount} of ${plural(totalCount, "document")} hidden`;
}

/** The same, where the header has no room for it. The badge in that header says "20 docs". */
export function describeHiddenDocumentsShort(hiddenCount, totalCount) {
  return `${hiddenCount}/${totalCount} hidden`;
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

/** The Document Viewer's Confidence Filter tab. */
export const CONFIDENCE_FILTER_HELP_LABEL = "Confidence filter help";
export const CONFIDENCE_FILTER_HELP =
  "The filter works by concept. The chart counts each concept in the note once, at the concept's own confidence (the highest confidence of its mentions when it has none). When a concept is below the level, it is hidden in the Concept List and none of its mentions is highlighted.";

/**
 * How many findings or concepts are below the confidence level, and whether they are on the page.
 * `scope` narrows the total, for example " in the groups that are on".
 */
export function describeBelowLevel({ count, total, level, noun, isShown = false, scope = "" }) {
  const subject =
    count < total
      ? `${count} of ${plural(total, noun)}${scope} ${count === 1 ? "is" : "are"}`
      : total === 1
      ? `The only ${noun}${scope} is`
      : `All ${plural(total, noun)}${scope} are`;
  return `${subject} below ${level}% confidence and ${isShown ? "shown" : "hidden"}.`;
}

/** Heading over the findings or concepts below the level, while they are shown. */
export function describeBelowLevelHeading(count, level) {
  return `Below ${level}% confidence (${count})`;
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

/** The "C" marker on concept filter cards. Attribute cards have "(Cancer)" or "(Tumor)" after their name instead. */
export const CONCEPT_MARKER_LABEL = "C";

const ATTRIBUTE_HOLDER = Object.freeze({
  cancer: "a patient's cancer",
  tumor: "one of a patient's tumors",
});

/**
 * What the values of a filter card are, in DeepPhe's own terms, or null for a card that shows only the
 * OMOP record. An attribute is a value DeepPhe gave to a cancer or tumor; a concept is a term it found in
 * the notes. DeepPhe lists every concept once per patient, the negated ones too, and a card counts them all.
 * @param {{ filterType: string, level?: string, combinesSources?: boolean }} card `level` is "cancer" or
 *   "tumor" for an attribute card that shows one of them; `combinesSources` as in views/filters/mergedCards
 * @returns {string | null}
 */
export function describeCardKind({ filterType, level = "", combinesSources = false }) {
  if (filterType === "omop") {
    return combinesSources
      ? "OMOP and concept: diagnoses from the patient's OMOP record, and terms DeepPhe found in the notes (NLP)."
      : null;
  }
  if (combinesSources) {
    return "Attribute and concept: values DeepPhe gave to a patient's cancer or tumor, and terms it found in the notes.";
  }
  if (filterType === "concepts") {
    return "Concept (C): a term DeepPhe found in a patient's notes, whether or not it is an attribute of a cancer or tumor. A note saying the patient does not have it counts too.";
  }
  return `Attribute: a value DeepPhe gave to ${ATTRIBUTE_HOLDER[level] || "a patient's cancer or tumor"}.`;
}
