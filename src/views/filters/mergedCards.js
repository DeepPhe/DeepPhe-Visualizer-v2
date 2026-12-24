import { CANCER_SOURCE } from "../../hooks/useFilterPagePreferences";
import { parseAttributeClassKey } from "../../utils/attributeLevels";
import { NLP_LABEL_PREFIX, NLP_VALUE_PREFIX } from "./filterDefinitions";
import { getFilterClassKey } from "./filterRequest";

// Filter cards that combine two classes DeepPhe or OMOP list apart.
//
// A combined card has a class key of its own, and its values are the values of its sources. A request
// for it names the sources instead: { anyOf: [one filter per source] } (see resolveRequestFilters), so a
// patient who has a value in either source is counted once.

/**
 * `sources` are the classes combined, `type` + `className` the card they make. With `marksSource` each
 * source keeps its own rows, and the values of the second carry NLP_VALUE_PREFIX; without it, a value
 * found in both is one row.
 */
export const MERGED_CARD_CONFIG = Object.freeze([
  {
    type: "concepts",
    className: "Clinical Course of Disease",
    sources: [
      { type: "concepts", className: "Clinical Course of Disease" },
      { type: "attributes", className: "Course" },
    ],
  },
  {
    type: "concepts",
    className: "Test Results",
    sources: [
      { type: "concepts", className: "Clinical Test Result" },
      { type: "attributes", className: "Test Results" },
    ],
  },
  {
    type: "omop",
    className: "CANCER",
    marksSource: true,
    sources: [
      { type: "omop", className: "CANCER" },
      { type: "concepts", className: "Neoplasm" },
    ],
  },
]);

const normalizeName = (name) => String(name || "").trim().toLowerCase();

/** The class keys the data has for one source: an attribute has one per level, cancer and tumor. */
function findClassKeys(source, summaryByClass) {
  return Object.keys(summaryByClass || {}).filter((classKey) => {
    const name = source.type === "attributes" ? parseAttributeClassKey(classKey).className : classKey;
    return normalizeName(name) === normalizeName(source.className) && summaryByClass[classKey]?.length > 0;
  });
}

/**
 * The cards that can be combined with this data: those with rows in every one of their sources.
 * @param {Record<string, Record<string, Array<{ value: string, count: number }>>>} summaryByType
 *   type -> class key -> rows
 * @returns {Array<{ type: string, className: string, marksSource: boolean,
 *   sources: Array<{ type: string, className: string, valuePrefix: string }>, values: string[] }>}
 */
export function planMergedCards(summaryByType) {
  return MERGED_CARD_CONFIG.flatMap(({ type, className, marksSource = false, sources }) => {
    const classKeysBySource = sources.map((source) => findClassKeys(source, summaryByType?.[source.type]));
    if (classKeysBySource.some((classKeys) => classKeys.length === 0)) {
      return [];
    }
    const resolvedSources = sources.flatMap((source, index) =>
      classKeysBySource[index].map((classKey) => ({
        type: source.type,
        className: classKey,
        valuePrefix: marksSource && index > 0 ? NLP_VALUE_PREFIX : "",
      }))
    );
    const values = new Set();
    resolvedSources.forEach((source) =>
      summaryByType[source.type][source.className].forEach((row) => values.add(`${source.valuePrefix}${row.value}`))
    );
    return [{ type, className, marksSource, sources: resolvedSources, values: [...values] }];
  });
}

/** Combined cards' sources by getFilterClassKey, as resolveRequestFilters takes them. */
export function getMergedSourcesByCardKey(plan) {
  return Object.fromEntries(plan.map((card) => [getFilterClassKey(card.type, card.className), card.sources]));
}

/**
 * The loaded data with the combined cards in place of their sources.
 * @param {Record<string, { classes: string[], summaryByClass: object }>} dataByType the loaders' results
 * @param {Array} plan from planMergedCards
 * @param {Record<string, Record<string, number>>} countsByCardKey card key -> value -> patients who have it
 *   in any source; needed for the cards without `marksSource`
 */
export function mergeCardData(dataByType, plan, countsByCardKey) {
  const next = Object.fromEntries(
    Object.entries(dataByType).map(([type, data]) => [
      type,
      { classes: [...data.classes], summaryByClass: { ...data.summaryByClass } },
    ])
  );
  plan.forEach((card) => {
    const cardKey = getFilterClassKey(card.type, card.className);
    const rows = card.marksSource
      ? card.sources.flatMap(({ type, className, valuePrefix }) =>
          dataByType[type].summaryByClass[className].map((row) => ({ ...row, value: `${valuePrefix}${row.value}` }))
        )
      : card.values.map((value) => ({ value, count: countsByCardKey[cardKey][value] }));
    card.sources.forEach(({ type, className }) => {
      next[type].classes = next[type].classes.filter((classKey) => String(classKey) !== className);
      delete next[type].summaryByClass[className];
    });
    next[card.type].classes.push(card.className);
    next[card.type].summaryByClass[card.className] = rows;
  });
  return next;
}

const isNlpRow = (row) => row.label.startsWith(NLP_VALUE_PREFIX);

/**
 * The Cancer card's rows for the chosen source, OMOP's first. With one source chosen its rows do not
 * repeat it: the switch above them names it, and the names need the room. A selected value of the other source stays
 * listed: it still filters the patients, so it must stay in view and removable.
 */
export function selectCancerSourceRows(rows, source, selectedValues = []) {
  return rows
    .filter(
      (row) =>
        source === CANCER_SOURCE.BOTH ||
        isNlpRow(row) === (source === CANCER_SOURCE.NLP) ||
        selectedValues.includes(row.label)
    )
    .map((row) =>
      isNlpRow(row)
        ? {
            ...row,
            groupRank: 1,
            displayLabel:
              source === CANCER_SOURCE.NLP ? row.displayLabel.slice(NLP_LABEL_PREFIX.length) : row.displayLabel,
          }
        : {
            ...row,
            groupRank: 0,
            displayLabel: source === CANCER_SOURCE.OMOP ? row.displayLabel : `OMOP: ${row.displayLabel}`,
          }
    );
}
