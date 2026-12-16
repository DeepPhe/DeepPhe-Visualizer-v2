import { normalizeInstanceValues } from "./filterDefinitions";
import { getFilterRowKey } from "./filterRequest";

function sameStringArrays(left, right) {
  if (left === right) {
    return true;
  }
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
    return false;
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }
  return true;
}

/**
 * Builds the rows a filter card charts: each source row plus its included count (the numerator once a
 * filter narrows the cohort) and its patient IDs (the dots).
 *
 * The result is identical to mapping every row to
 * `{ ...row, includedValue, patientIds }`, but identity is kept between calls: a row object is reused
 * when its source row, included count and patient IDs are unchanged, and a class's array is reused when
 * none of its rows changed. Memoized cards then re-render only for the classes whose numbers moved,
 * instead of every card on every count update.
 *
 * Call `build` once per class per update. `type` + `className` identify the class's cache entry.
 */
export function createIncludedRowsBuilder() {
  const entries = new Map();

  function build({ type, className, classData, hasSelections, includedCountByRowKey, availableCountByRowKey, includedPatientIdsByRowKey }) {
    const sourceRows = Array.isArray(classData) ? classData : [];
    const entryKey = `${type}:${className}`;
    const previous = entries.get(entryKey);
    // A class with no rows keeps its empty array: callers pass a fresh `[]` for a missing class.
    if (previous && sourceRows.length === 0 && previous.outputRows.length === 0) {
      return previous.outputRows;
    }
    const canReusePrevious = previous && previous.sourceRows === sourceRows;
    const previousOutputRows = canReusePrevious ? previous.outputRows : null;
    const previousRowKeys = canReusePrevious ? previous.rowKeys : null;
    const previousRawIds = canReusePrevious ? previous.rawIds : null;

    const outputRows = new Array(sourceRows.length);
    const rowKeys = previousRowKeys || new Array(sourceRows.length);
    const rawIds = new Array(sourceRows.length);
    let allReused = Boolean(previousOutputRows);

    for (let index = 0; index < sourceRows.length; index += 1) {
      const row = sourceRows[index];
      let rowKey = previousRowKeys ? previousRowKeys[index] : undefined;
      if (rowKey === undefined) {
        rowKey = getFilterRowKey(type, className, String(row?.label || "").trim());
        rowKeys[index] = rowKey;
      }
      const includedValue = hasSelections ? includedCountByRowKey[rowKey] : undefined;
      const availableValue = hasSelections ? availableCountByRowKey?.[rowKey] : undefined;
      const rawIncludedIds = includedPatientIdsByRowKey[rowKey];
      // Dots are the patients counted in the numerator: a numerator of 0 leaves none.
      const hasNoIncludedPatients = hasSelections && includedValue === 0;
      rawIds[index] = rawIncludedIds;

      const previousRow = previousOutputRows ? previousOutputRows[index] : undefined;
      if (previousRow && previousRow.includedValue === includedValue && previousRow.availableValue === availableValue) {
        // The IDs are a pure function of the source row and the included IDs. State is replaced, never
        // mutated, so the same reference means the same IDs.
        if (previousRawIds[index] === rawIncludedIds) {
          outputRows[index] = previousRow;
          continue;
        }
        const includedIds = normalizeInstanceValues(rawIncludedIds);
        const nextIds = hasNoIncludedPatients
          ? []
          : includedIds.length > 0
            ? includedIds
            : normalizeInstanceValues(row?.patientIds);
        if (sameStringArrays(previousRow.patientIds, nextIds)) {
          outputRows[index] = previousRow;
          continue;
        }
        allReused = false;
        outputRows[index] = { ...row, includedValue, availableValue, patientIds: nextIds };
        continue;
      }

      allReused = false;
      const includedIds = normalizeInstanceValues(rawIncludedIds);
      outputRows[index] = {
        ...row,
        includedValue,
        availableValue,
        patientIds: hasNoIncludedPatients
          ? []
          : includedIds.length > 0
            ? includedIds
            : normalizeInstanceValues(row?.patientIds),
      };
    }

    if (canReusePrevious && allReused) {
      return previous.outputRows;
    }

    entries.set(entryKey, { sourceRows, outputRows, rowKeys, rawIds });
    return outputRows;
  }

  return { build };
}
