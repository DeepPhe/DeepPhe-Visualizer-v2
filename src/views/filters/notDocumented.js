import {
  NOT_DOCUMENTED,
  NOT_DOCUMENTED_LABEL,
  NOT_DOCUMENTED_NLP,
  NOT_DOCUMENTED_OMOP,
  getNotDocumentedDisplayLabel,
} from "../../constants/notDocumented";
import { NOT_DOCUMENTED_EXPLANATIONS } from "../../constants/uiExplanations";
import { CANCER_SOURCE } from "../../hooks/useFilterPagePreferences";
import { getFilterClassKey, getNotDocumentedSources } from "./filterRequest";

// The "Not documented" row of each filter card (see constants/notDocumented).

/** One text for a set of classes, whatever their order: what a count of patients without a value is kept under. */
export const getSourcesKey = (sources) =>
  sources
    .map(({ type, className }) => getFilterClassKey(type, className))
    .sort()
    .join("|");

/**
 * The sets of classes to count the patients without a value for: each loaded class, and each combined
 * card's classes together. Both are asked, because the cards stay separate when they cannot be combined.
 * @param {Record<string, Record<string, Array>>} summaryByType type -> class key -> rows
 * @param {Array} mergePlan from planMergedCards
 * @returns {Array<Array<{ type: string, className: string }>>}
 */
export function getNotDocumentedQuestions(summaryByType, mergePlan) {
  const singles = Object.entries(summaryByType).flatMap(([type, summaryByClass]) =>
    Object.keys(summaryByClass || {})
      .filter((className) => summaryByClass[className]?.length > 0)
      .map((className) => [{ type, className }])
  );
  return [...singles, ...mergePlan.map((card) => card.sources)];
}

function getExplanation(sources) {
  const hasOmop = sources.some(({ type }) => type === "omop");
  const hasNlp = sources.some(({ type }) => type !== "omop");
  return NOT_DOCUMENTED_EXPLANATIONS[hasOmop && hasNlp ? "both" : hasOmop ? "omop" : "nlp"];
}

/**
 * A card's rows with its "Not documented" row at the end. Without one when no patient lacks a value, or
 * when the counts are not known.
 * @param {Array} rows the card's values
 * @param {Array<{ type: string, className: string, valuePrefix?: string }>} sources the card's classes
 * @param {Record<string, number>} countBySources getSourcesKey -> patients without a value
 * @param {{ source: string, selectedValues: string[] }} [cancer] the source chosen on the Cancer card, and
 *   its selected values: a selected row of another source stays listed, as the card's values do
 */
export function withNotDocumentedRow(rows, sources, countBySources, cancer = null) {
  if (rows.length === 0) {
    return rows;
  }
  const shownValue =
    cancer?.source === CANCER_SOURCE.OMOP
      ? NOT_DOCUMENTED_OMOP
      : cancer?.source === CANCER_SOURCE.NLP
        ? NOT_DOCUMENTED_NLP
        : NOT_DOCUMENTED;
  const otherValues = [NOT_DOCUMENTED, NOT_DOCUMENTED_OMOP, NOT_DOCUMENTED_NLP].filter(
    (value) => value !== shownValue && cancer?.selectedValues.includes(value)
  );
  const notDocumentedRows = [shownValue, ...otherValues].flatMap((value) => {
    const rowSources = getNotDocumentedSources(value, sources);
    const count = countBySources[getSourcesKey(rowSources)];
    if (!(count > 0)) {
      return [];
    }
    const keptLabel =
      value === NOT_DOCUMENTED ? `OMOP and NLP: ${NOT_DOCUMENTED_LABEL}` : getNotDocumentedDisplayLabel(value);
    return [
      {
        label: value,
        displayLabel: value === shownValue ? NOT_DOCUMENTED_LABEL : keptLabel,
        value: count,
        patientIds: [],
        isNotDocumented: true,
        explanation: getExplanation(rowSources),
      },
    ];
  });
  return notDocumentedRows.length > 0 ? [...rows, ...notDocumentedRows] : rows;
}
