import { ATTRIBUTE_NO_VALUE } from "../constants/attributeValues";
import { rememberDeepPheText } from "./displayNames";

export const AGE_DECILE_LABELS = [
  "0-9",
  "10-19",
  "20-29",
  "30-39",
  "40-49",
  "50-59",
  "60-69",
  "70-79",
  "80-89",
  "90+",
];

export const AGE_AT_DX_ATTRIBUTE = "AGE_AT_DX";

const VALUE_FIELDS_BY_ATTRIBUTE = {
  [AGE_AT_DX_ATTRIBUTE]: ["age_at_dx", "value", "age"],
  ETHNICITY: ["ethnicity", "value"],
  GENDER: ["gender", "value"],
  RACE: ["race", "value"],
  CANCER: ["cancer", "value", "classUri"],
};

// Attribute rows carry both DeepPhe's classUri and its value. A card draws its bars from one of
// them (see getAttributeBarValueField); classUri comes first unless the card is configured for value.
const ATTRIBUTE_CLASS_URI_FIELDS = ["classUri", "label", "name", "value"];

const usesValueText = (row, barValueField) =>
  barValueField === "value" && row?.value !== undefined && row?.value !== null;

const COUNT_FIELDS = [
  "count",
  "patient_count",
  "patientCount",
  "num_patients",
  "frequency",
];

/**
 * Normalizes API payload shapes to an array of row objects.
 * @param {unknown} payload
 * @returns {Array<object>}
 */
export function asRowArray(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (Array.isArray(payload?.rows)) {
    return payload.rows;
  }
  if (Array.isArray(payload?.data)) {
    return payload.data;
  }
  return [];
}

/**
 * Resolves the value/label field for a row using attribute-specific field priority.
 * @param {string} attribute
 * @param {Record<string, unknown>} row
 * @param {"classUri"|"value"} [barValueField] - set for attribute classes only: the field the
 *   class's card draws its bars from. An empty value on a "value" card is ATTRIBUTE_NO_VALUE.
 * @returns {string|undefined}
 */
export function getValueFromRow(attribute, row, barValueField) {
  if (barValueField) {
    rememberDeepPheText(row?.classUri, row?.value);
  }
  if (usesValueText(row, barValueField)) {
    return String(row.value).trim() || ATTRIBUTE_NO_VALUE;
  }

  const normalizedAttribute = String(attribute || "").toUpperCase();
  const candidateFields = barValueField
    ? ATTRIBUTE_CLASS_URI_FIELDS
    : VALUE_FIELDS_BY_ATTRIBUTE[normalizedAttribute] || ["value", "label", "name", "classUri"];

  for (const field of candidateFields) {
    const value = row?.[field];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }

  return undefined;
}

/**
 * Extracts a numeric count from a row using known count fields.
 * Falls back to patient id cardinality and then 1.
 * @param {Record<string, unknown>} row
 * @returns {number}
 */
export function getCountFromRow(row) {
  for (const field of COUNT_FIELDS) {
    const rawCount = row?.[field];
    if (rawCount === undefined || rawCount === null || rawCount === "") {
      continue;
    }

    const parsedCount = Number(rawCount);
    if (Number.isFinite(parsedCount)) {
      return parsedCount;
    }
  }

  const patientIdsRaw = row?.patient_ids;
  if (Array.isArray(patientIdsRaw)) {
    return patientIdsRaw.length;
  }
  if (typeof patientIdsRaw === "string" && patientIdsRaw.trim()) {
    return patientIdsRaw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean).length;
  }

  return 1;
}

/**
 * Reads the API's distinct patient count for a row's value (value_num_patients): the patients in
 * every row of the class with that value, counted once each. It is the number that selecting the
 * value returns. Undefined when the API did not send it (an older API, or a fixture without it).
 * On a card that draws its bars from `value`, the count is value_text_num_patients instead
 * (value_num_patients counts the whole classUri).
 * @param {Record<string, unknown>} row
 * @param {"classUri"|"value"} [barValueField]
 * @returns {number|undefined}
 */
export function getValueNumPatientsFromRow(row, barValueField) {
  const rawCount = usesValueText(row, barValueField)
    ? row?.value_text_num_patients
    : row?.value_num_patients ?? row?.valueNumPatients;
  if (rawCount === undefined || rawCount === null || rawCount === "") {
    return undefined;
  }
  const parsedCount = Number(rawCount);
  return Number.isFinite(parsedCount) ? Math.max(0, parsedCount) : undefined;
}

/**
 * A value's patient count from one summary row: value_num_patients when the API sends it, else the
 * row's own count.
 * @param {Record<string, unknown>} row
 * @param {"classUri"|"value"} [barValueField]
 * @returns {number}
 */
export function getValueCountFromRow(row, barValueField) {
  const valueNumPatients = getValueNumPatientsFromRow(row, barValueField);
  return valueNumPatients !== undefined ? valueNumPatients : getCountFromRow(row);
}

function getPatientIdsFromRow(row) {
  const candidateValues = [
    row?.patient_ids,
    row?.patientIds,
    row?.patient_id,
    row?.patientId,
  ];
  const ids = [];

  candidateValues.forEach((value) => {
    if (Array.isArray(value)) {
      value
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .forEach((id) => ids.push(id));
      return;
    }

    if (typeof value === "string") {
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .forEach((id) => ids.push(id));
      return;
    }

    if (value !== undefined && value !== null && value !== "") {
      const textValue = String(value).trim();
      if (textValue) {
        ids.push(textValue);
      }
    }
  });

  return [...new Set(ids)].sort((leftId, rightId) =>
    leftId.localeCompare(rightId, undefined, {
      numeric: true,
      sensitivity: "base",
    })
  );
}

/**
 * Aggregates instance rows into [{ value, count }] summary rows.
 *
 * One value can come in several rows: its negated, uncertain and historic variants. A patient can be
 * in more than one of them, so adding up the rows' counts would count that patient once per row, and
 * the total would exceed what selecting the value returns. A value's count is therefore its number of
 * distinct patients: the API's value_num_patients when it sends one, else the union of the rows'
 * patient IDs when every row lists them, else (an older API with neither) the sum of the row counts.
 * @param {string} attribute
 * @param {unknown} payload
 * @param {"classUri"|"value"} [barValueField] - attribute classes only, see getValueFromRow
 * @returns {Array<{value: string, count: number}>}
 */
export function summarizeInstances(attribute, payload, barValueField) {
  const rows = asRowArray(payload);
  const countsByValue = new Map();

  rows.forEach((row) => {
    const value = getValueFromRow(attribute, row, barValueField);
    if (!value) {
      return;
    }
    const count = getCountFromRow(row);
    const valueNumPatients = getValueNumPatientsFromRow(row, barValueField);
    const patientIds = getPatientIdsFromRow(row);
    const existingSummary = countsByValue.get(value) || {
      count: 0,
      valueNumPatients: undefined,
      patientIds: new Set(),
      everyRowHasPatientIds: true,
    };

    existingSummary.count += count;
    if (valueNumPatients !== undefined) {
      existingSummary.valueNumPatients = Math.max(existingSummary.valueNumPatients ?? 0, valueNumPatients);
    }
    if (patientIds.length === 0) {
      existingSummary.everyRowHasPatientIds = false;
    }
    patientIds.forEach((patientId) => existingSummary.patientIds.add(patientId));

    countsByValue.set(value, existingSummary);
  });

  const getDistinctCount = (summary) => {
    if (summary.valueNumPatients !== undefined) {
      return summary.valueNumPatients;
    }
    if (summary.everyRowHasPatientIds && summary.patientIds.size > 0) {
      return summary.patientIds.size;
    }
    return summary.count;
  };

  return [...countsByValue.entries()]
    .map(([value, summary]) => {
      const nextSummary = {
        value,
        count: getDistinctCount(summary),
      };

      const patientIds = [...summary.patientIds].sort((leftId, rightId) =>
        leftId.localeCompare(rightId, undefined, {
          numeric: true,
          sensitivity: "base",
        })
      );
      if (patientIds.length > 0) {
        nextSummary.patientIds = patientIds;
      }

      return nextSummary;
    })
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/**
 * Converts age-like values into decile bucket labels.
 * @param {unknown} value
 * @returns {string|undefined}
 */
export function getAgeDecileLabel(value) {
  const text = String(value ?? "").trim();
  if (!text) {
    return undefined;
  }

  const rangeMatch = text.match(/^(\d+)\s*-\s*(\d+)$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    if (Number.isFinite(start)) {
      const decileStart = Math.floor(start / 10) * 10;
      return decileStart >= 90 ? "90+" : `${decileStart}-${decileStart + 9}`;
    }
  }

  const plusMatch = text.match(/^(\d+)\+$/);
  if (plusMatch) {
    const start = Number(plusMatch[1]);
    if (Number.isFinite(start)) {
      const decileStart = Math.floor(start / 10) * 10;
      return decileStart >= 90 ? "90+" : `${decileStart}-${decileStart + 9}`;
    }
  }

  const firstNumberMatch = text.match(/\d+/);
  if (!firstNumberMatch) {
    return undefined;
  }

  const age = Number(firstNumberMatch[0]);
  if (!Number.isFinite(age)) {
    return undefined;
  }

  const decileStart = Math.floor(age / 10) * 10;
  return decileStart >= 90 ? "90+" : `${decileStart}-${decileStart + 9}`;
}

/**
 * Builds a complete decile distribution with zero-filled buckets.
 * @param {Array<{value?: unknown, count?: unknown}>} summary
 * @returns {Array<{label: string, count: number}>}
 */
export function getAgeDecileDistribution(summary = []) {
  const totalsByDecile = new Map(AGE_DECILE_LABELS.map((label) => [label, 0]));

  summary.forEach((item) => {
    const label = getAgeDecileLabel(item?.value);
    if (!label || !totalsByDecile.has(label)) {
      return;
    }

    const itemCount = Number(item?.count);
    const safeCount = Number.isFinite(itemCount) ? itemCount : 0;
    totalsByDecile.set(label, totalsByDecile.get(label) + safeCount);
  });

  return AGE_DECILE_LABELS.map((label) => ({
    label,
    count: totalsByDecile.get(label) || 0,
  }));
}

/**
 * Maps a summary into chart-friendly category distribution.
 * @param {Array<{value?: unknown, count?: unknown}>} summary
 * @returns {Array<{label: string, count: number}>}
 */
export function getCategoryDistribution(summary = []) {
  return summary
    .map((item) => ({
      label: String(item?.value || ""),
      count: Number(item?.count) || 0,
    }))
    .filter((item) => item.label);
}

/**
 * Sums total count across summary rows.
 * @param {Array<{count?: unknown}>} summary
 * @returns {number}
 */
export function getSummaryTotalCount(summary = []) {
  return summary.reduce((total, item) => total + (Number(item?.count) || 0), 0);
}

/**
 * Sorts distribution rows by label alphanumerically.
 * @param {Array<{label: string, count?: number}>} distribution
 * @returns {Array<{label: string, count?: number}>}
 */
export function sortDistributionAlphanumerically(distribution = []) {
  return [...distribution].sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" })
  );
}

/**
 * Creates a stable DOM anchor id for section/value jump links.
 * @param {string} sectionKey
 * @param {string} value
 * @returns {string}
 */
/**
 * Normalizes a filter class/attribute name to a canonical uppercase key.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeClassName(value) {
  return String(value || "").trim().toUpperCase();
}

export function getAnchorId(sectionKey, value) {
  const normalizedSection = String(sectionKey || "").toLowerCase();
  const normalizedValue = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${normalizedSection}-${normalizedValue || "item"}`;
}
