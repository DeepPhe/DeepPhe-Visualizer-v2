import { toDisplayName } from "../utils/displayNames";

// Rows the matrix shows, in clinical reading order. Anything else a cancer
// carries is appended after these, so a new category is never silently dropped.
export const CANCER_COMPARISON_CATEGORIES = Object.freeze([
  "Location",
  "Laterality",
  "Histology",
  "Grade",
  "Stage",
  "Metastatic Site",
  "Genes",
]);

const TNM_KEYS = Object.freeze(["T", "N", "M"]);
export const TNM_CATEGORY = "TNM";

export function getFactLabel(fact = {}) {
  const rawLabel = String(fact?.value || fact?.prettyName || fact?.name || "").trim();
  if (!rawLabel) {
    return String(fact?.id || "Unknown").trim();
  }
  return toDisplayName(rawLabel) || rawLabel;
}

function normalizeCategoryName(value) {
  return String(value || "").trim();
}

/** Cancer-level facts keyed by their category name. */
function getCancerFactsByCategory(cancer = {}) {
  const byCategory = new Map();
  (Array.isArray(cancer?.collatedCancerFacts) ? cancer.collatedCancerFacts : []).forEach((group) => {
    const categoryName = normalizeCategoryName(group?.categoryName || group?.category);
    if (!categoryName) {
      return;
    }
    const facts = (Array.isArray(group?.facts) ? group.facts : []).filter((fact) =>
      String(fact?.id || "").trim()
    );
    byCategory.set(categoryName, [...(byCategory.get(categoryName) || []), ...facts]);
  });

  // TNM is read as one value ("T1 N0 M0"), so it is one row with the stage
  // letter carried on each fact rather than three rows a third full.
  const tnmData = cancer?.tnm?.[0]?.data || {};
  const tnmFacts = TNM_KEYS.flatMap((key) =>
    (Array.isArray(tnmData[key]) ? tnmData[key] : [])
      .filter((fact) => String(fact?.id || "").trim())
      .map((fact) => ({ ...fact, comparisonPrefix: key }))
  );
  byCategory.set(TNM_CATEGORY, tnmFacts);

  return byCategory;
}

/** One tumor's facts keyed by category name. */
function getTumorFactsByCategory(tumor = {}) {
  const byCategory = new Map();
  (Array.isArray(tumor?.data) ? tumor.data : []).forEach((category) => {
    const categoryName = normalizeCategoryName(category?.category);
    if (!categoryName) {
      return;
    }
    const facts = (Array.isArray(category?.facts) ? category.facts : []).filter((fact) =>
      String(fact?.id || "").trim()
    );
    byCategory.set(categoryName, [...(byCategory.get(categoryName) || []), ...facts]);
  });
  return byCategory;
}

function getTumors(cancer = {}) {
  return Array.isArray(cancer?.tumors?.listViewData) ? cancer.tumors.listViewData : [];
}

/** The cell's values as one comparable string: same facts, same key. */
function toValueKey(facts = []) {
  return facts
    .map((fact) => getFactLabel(fact).toLowerCase())
    .sort()
    .join("|");
}

function orderCategories(presentCategories) {
  const ordered = CANCER_COMPARISON_CATEGORIES.filter((category) =>
    presentCategories.has(category)
  );
  const extras = [...presentCategories]
    .filter((category) => !CANCER_COMPARISON_CATEGORIES.includes(category))
    .sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" }));
  return [...ordered, ...extras];
}

function buildRow({ key, label, factsByColumn, columns, cancerValueKeys }) {
  const cells = columns.map((column) => {
    const facts = factsByColumn.get(column.key) || [];
    const valueKey = toValueKey(facts);
    return {
      columnKey: column.key,
      facts,
      isUnknown: facts.length === 0,
      // A tumor repeating its cancer's value is noise; the matrix says so once
      // instead of printing the same long location six times.
      matchesCancer: Boolean(valueKey) && cancerValueKeys?.get(column.key) === valueKey,
      valueKey,
    };
  });

  const documentedCount = cells.filter((cell) => !cell.isUnknown).length;
  const allUnknown = documentedCount === 0;
  // A tumor row that only repeats its cancer adds nothing to the comparison.
  const repeatsCancer =
    !allUnknown && cells.every((cell) => cell.matchesCancer || cell.isUnknown);

  return {
    key,
    label,
    cells,
    // What the reader is here for: where the cancers disagree.
    differs: new Set(cells.map((cell) => cell.valueKey)).size > 1,
    documentedCount,
    allUnknown,
    repeatsCancer,
    // Nothing to compare: folded away behind a count rather than taking a line.
    isFoldable: allUnknown || repeatsCancer,
  };
}

/**
 * Reshapes the cancer summary into a comparison matrix: one column per cancer,
 * one row per attribute, tumors nested in their own sections. Three near
 * identical cards hide their differences; a matrix puts them in one column.
 *
 * Returns `{ columns, sections, hasData }`, with each cell carrying its facts
 * (so they stay clickable), whether it is undocumented, and whether a tumor
 * value simply repeats its cancer's.
 */
export function buildCancerComparisonMatrix(cancers = []) {
  const normalizedCancers = (Array.isArray(cancers) ? cancers : []).filter(Boolean);

  const columns = normalizedCancers.map((cancer, index) => ({
    key: String(cancer?.cancerId || cancer?.title || `cancer-${index + 1}`).trim(),
    label: `Cancer ${index + 1}`,
    title: String(cancer?.title || "").trim(),
  }));

  const cancerFacts = normalizedCancers.map(getCancerFactsByCategory);
  const tumorsByCancer = normalizedCancers.map(getTumors);
  const tumorCount = tumorsByCancer.reduce((most, tumors) => Math.max(most, tumors.length), 0);

  const cancerCategories = new Set();
  cancerFacts.forEach((byCategory) => {
    byCategory.forEach((facts, category) => {
      if (facts.length > 0 || category === TNM_CATEGORY) {
        cancerCategories.add(category);
      }
    });
  });

  const cancerRows = orderCategories(cancerCategories).map((category) =>
    buildRow({
      key: `cancer:${category}`,
      label: category === "Genes" ? "Gene(s)" : category,
      columns,
      factsByColumn: new Map(
        columns.map((column, index) => [column.key, cancerFacts[index].get(category) || []])
      ),
    })
  );

  const sections = [{ key: "cancer", label: "Cancer", rows: cancerRows }];

  for (let tumorIndex = 0; tumorIndex < tumorCount; tumorIndex += 1) {
    const tumorFacts = tumorsByCancer.map((tumors) => getTumorFactsByCategory(tumors[tumorIndex]));
    const categories = new Set();
    tumorFacts.forEach((byCategory) => {
      byCategory.forEach((facts, category) => {
        if (facts.length > 0) {
          categories.add(category);
        }
      });
    });
    if (categories.size === 0) {
      continue;
    }

    const rows = orderCategories(categories).map((category) => {
      const cancerValueKeys = new Map(
        columns.map((column, index) => [
          column.key,
          toValueKey(cancerFacts[index].get(category) || []),
        ])
      );
      return buildRow({
        key: `tumor-${tumorIndex + 1}:${category}`,
        label: category === "Genes" ? "Gene(s)" : category,
        columns,
        factsByColumn: new Map(
          columns.map((column, index) => [column.key, tumorFacts[index].get(category) || []])
        ),
        cancerValueKeys,
      });
    });

    sections.push({ key: `tumor-${tumorIndex + 1}`, label: `Tumor ${tumorIndex + 1}`, rows });
  }

  // "5 of 9 documented" per cancer, so a sparse record reads as sparse.
  const allRows = sections.flatMap((section) => section.rows);
  const columnsWithCompleteness = columns.map((column) => {
    const cells = allRows.map((row) => row.cells.find((cell) => cell.columnKey === column.key));
    return {
      ...column,
      documentedCount: cells.filter((cell) => cell && !cell.isUnknown).length,
      fieldCount: cells.length,
    };
  });

  return {
    columns: columnsWithCompleteness,
    sections,
    hasData: columns.length > 0 && allRows.length > 0,
  };
}

/**
 * The same comparison turned on its side: one row per cancer, one column per
 * attribute. A comparison matrix with the cancers as columns is tall (a row per
 * attribute) and wide (each cancer column takes an equal share however short its
 * values are); with the cancers as rows it is a header and a few short rows,
 * and each column is only as wide as its values.
 *
 * Derived from buildCancerComparisonMatrix, so the fold rules match: a column
 * with nothing documented for any cancer, or a tumor column that only repeats
 * its cancer, is `isFoldable`.
 *
 * Returns `{ rows, columns, hasData }`. Each row is a cancer (with its
 * completeness) and holds one cell per column, in column order.
 */
export function buildCancerComparisonTable(cancers = []) {
  const matrix = buildCancerComparisonMatrix(cancers);
  const columns = matrix.sections.flatMap((section) =>
    section.rows.map((row) => ({
      key: row.key,
      groupKey: section.key,
      groupLabel: section.label,
      label: row.label,
      differs: row.differs,
      allUnknown: row.allUnknown,
      repeatsCancer: row.repeatsCancer,
      isFoldable: row.isFoldable,
    }))
  );
  const cellRows = matrix.sections.flatMap((section) => section.rows);

  const rows = matrix.columns.map((cancer, cancerIndex) => ({
    key: cancer.key,
    label: cancer.label,
    title: cancer.title,
    documentedCount: cancer.documentedCount,
    fieldCount: cancer.fieldCount,
    cells: cellRows.map((row) => row.cells[cancerIndex]),
  }));

  return { rows, columns, hasData: matrix.hasData && rows.length > 0 && columns.length > 0 };
}

/**
 * Hover text for a cancer's "7/8 documented" count. The count is per cancer:
 * of the rows in the table, how many have a value in this cancer's own cells
 * (its cancer rows and its own tumors' rows).
 */
export function describeDocumentedCount({ label = "This cancer", documentedCount = 0, fieldCount = 0 } = {}) {
  const rows = `row${fieldCount === 1 ? "" : "s"}`;
  const missing = Math.max(0, fieldCount - documentedCount);
  return [
    `${label}: ${documentedCount} of the ${fieldCount} ${rows} in this table have a value for this cancer (its own cancer rows and its own tumors' rows); ${missing} ${missing === 1 ? "shows" : "show"} "—".`,
    "A row is in the table when at least one of this patient's cancers has a value for it.",
    "A tumor value marked \"Same as cancer\" counts as a value.",
  ].join(" ");
}
