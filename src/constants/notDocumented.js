// The "Not documented" row of a filter card: the patients who have none of the card's values. It is not
// a DeepPhe value, so it is left out of whatever counts or compares the values. Selections and row keys
// hold these sentinels; requests send { noneOf: [the card's classes] } (see resolveRequestFilters).
export const NOT_DOCUMENTED_LABEL = "Not documented";

/** No value in any source of the card. */
export const NOT_DOCUMENTED = "__not_documented__";
// The Cancer card can list one source at a time. These say which one the row was about, so switching
// the source never changes the patients a selection stands for.
export const NOT_DOCUMENTED_OMOP = "omop:__not_documented__";
export const NOT_DOCUMENTED_NLP = "nlp:__not_documented__";

const DISPLAY_LABELS = new Map([
  [NOT_DOCUMENTED, NOT_DOCUMENTED_LABEL],
  [NOT_DOCUMENTED_OMOP, `OMOP: ${NOT_DOCUMENTED_LABEL}`],
  [NOT_DOCUMENTED_NLP, `NLP: ${NOT_DOCUMENTED_LABEL}`],
]);

export const isNotDocumentedValue = (value) => DISPLAY_LABELS.has(value);

/** The name of a selected "Not documented" row, with its source where the row was about one. */
export const getNotDocumentedDisplayLabel = (value) => DISPLAY_LABELS.get(value);
