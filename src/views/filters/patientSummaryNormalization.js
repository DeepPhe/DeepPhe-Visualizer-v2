import { prettifyClassName } from "./filterDefinitions";
import { formatFlagged, getAttributeValues, getSummaryCancers } from "../../controllers/patientSummary";

// Re-exported from the shared util so existing importers (filters.jsx) keep a
// single import site; the trim/dedupe/numeric-sort behavior lives in one place.
export { normalizePatientIds } from "../../utils/patientIds";

const CANCER_TYPE_MAP = { B: "Breast", M: "Melanoma", O: "Ovarian Cancer" };
const GENDER_MAP = { M: "Male", F: "Female", U: "Unknown" };

export function formatMs(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return "0.0";
  }
  return numericValue.toFixed(1);
}

export function formatItemCount(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return "-";
  }
  return numericValue.toLocaleString();
}

export function normalizeCountResponse(payload) {
  const rawCount = payload?.count;
  let count = Number(rawCount);
  if (!Number.isFinite(count) && typeof rawCount === "string") {
    const parsedValue = Number(String(rawCount).replace(/,/g, "").trim());
    if (Number.isFinite(parsedValue)) {
      count = parsedValue;
    }
  }
  const rawPatientIds = Array.isArray(payload?.patient_ids)
    ? payload.patient_ids
    : Array.isArray(payload?.patientIds)
    ? payload.patientIds
    : [];
  const patientIds = rawPatientIds.map((id) => String(id));
  const timing = {
    queryMs: Number(payload?.timing?.queryMs || 0),
    bitmapMs: Number(payload?.timing?.bitmapMs || 0),
    resolveMs: Number(payload?.timing?.resolveMs || 0),
    totalMs: Number(payload?.timing?.totalMs || 0),
    itemCounts: Array.isArray(payload?.timing?.itemCounts) ? payload.timing.itemCounts : [],
  };

  return {
    count: Number.isFinite(count) ? count : 0,
    patientIds,
    timing,
  };
}

function normalizeSummaryRecordForGrid(summary) {
  const parsedSummary =
    parsePatientSummaryJson(summary?.json_text ?? summary?.jsonText) ||
    parsePatientSummaryJson(summary?.summary_json ?? summary?.summaryJson) ||
    parsePatientSummaryJson(summary);

  if (!parsedSummary || typeof parsedSummary !== "object") {
    return null;
  }

  const demographics =
    [parsedSummary?.demographics, parsedSummary?.demographic, summary?.demographics, summary?.demographic].find(
      (candidate) => candidate && typeof candidate === "object"
    ) || {};

  return {
    ...parsedSummary,
    patient_id: String(
      parsedSummary?.patient_id ?? parsedSummary?.patientId ?? summary?.patient_id ?? summary?.patientId ?? ""
    ).trim(),
    demographics,
    cancers: Array.isArray(parsedSummary?.cancers) ? parsedSummary.cancers : [],
    concepts: Array.isArray(parsedSummary?.concepts) ? parsedSummary.concepts : [],
  };
}

const DOCUMENT_COUNT_KEYS = [
  "doc_count",
  "docCount",
  "document_count",
  "documentCount",
  "documents_count",
  "documentsCount",
  "total_documents",
  "totalDocuments",
  "note_count",
  "noteCount",
  "notes_count",
  "notesCount",
  "total_notes",
  "totalNotes",
];

const DOCUMENT_PAYLOAD_COUNT_KEYS = [
  ...DOCUMENT_COUNT_KEYS,
  "count",
  "total",
  "total_count",
  "totalCount",
];

function parseDocumentCountValue(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const normalizedValue = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  if (normalizedValue === "") {
    return null;
  }

  const numericValue = Number(normalizedValue);

  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return null;
  }

  return Math.trunc(numericValue);
}

function collectDocumentCountCandidates(source, keys = DOCUMENT_COUNT_KEYS) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return [];
  }

  return keys.map((key) => parseDocumentCountValue(source?.[key])).filter((value) => value !== null);
}

function resolveSummaryDocumentCount(...sources) {
  const countCandidates = sources.flatMap((source) => collectDocumentCountCandidates(source));
  const positiveCount = countCandidates.find((value) => value > 0);

  if (positiveCount !== undefined) {
    return positiveCount;
  }

  const documentArrays = sources.flatMap((source) => [
    source?.documents,
    source?.docs,
    source?.notes,
    source?.note_ids,
    source?.noteIds,
    source?.document_ids,
    source?.documentIds,
  ]);
  const populatedDocuments = documentArrays.find(
    (documents) => Array.isArray(documents) && documents.length > 0
  );

  if (populatedDocuments) {
    return populatedDocuments.length;
  }

  return countCandidates.find((value) => value === 0) ?? 0;
}

// Used only to order rows by Stage or Grade. The cells show DeepPhe's values as emitted.
const STAGE_SORT_RANK = { 0: 0, I: 1, II: 2, III: 3, IV: 4 };

// The grid's attribute columns, named as DeepPhe names the attributes.
export const GRID_ATTRIBUTE_COLUMNS = [
  "Treatments",
  "Procedures",
  "Test Results",
  "Genes",
  "Estrogen Receptor Status",
  "Progesterone Receptor Status",
  "HER2/Neu Status",
];

function distinct(values) {
  return [...new Set(values)];
}

function formatValues(values) {
  return distinct(values.map((value) => formatFlagged(value.value, value)));
}

function summarizeLabels(labels, cap = 3) {
  if (labels.length === 0) {
    return { display: "—", full: "" };
  }
  const full = labels.join(", ");
  if (labels.length <= cap) {
    return { display: full, full, overflow: 0 };
  }
  return { display: labels.slice(0, cap).join(", "), overflow: labels.length - cap, full };
}

export function transformSummaryToGridRow(summary) {
  const normalizedSummary = normalizeSummaryRecordForGrid(summary);
  const demographics = normalizedSummary?.demographics || {};
  const cancers = getSummaryCancers(normalizedSummary);

  const stageValues = getAttributeValues(normalizedSummary, "Stage");
  const stageSortRank = stageValues
    .filter((value) => !value.negated)
    .reduce((best, value) => Math.max(best, STAGE_SORT_RANK[value.value] ?? -1), Number.NEGATIVE_INFINITY);

  const activeCancers = cancers.filter((cancer) => !cancer.negated);
  const activeDxLabels = distinct(activeCancers.map((cancer) => formatFlagged(cancer.label, cancer)));
  const activeDxName = distinct(activeCancers.map((cancer) => cancer.label)).join("; ") || "—";

  const rawAge = demographics?.age_at_dx;
  const parsedAge = rawAge != null && rawAge !== "" && String(rawAge) !== "0" ? Number(rawAge) : null;
  const ageAtDx = parsedAge != null && Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : null;
  const rawCancerType = String(
    demographics?.cancer_type ??
      demographics?.cancerType ??
      demographics?.cancer ??
      normalizedSummary?.cancer_type ??
      normalizedSummary?.cancerType ??
      ""
  ).trim();
  const cancerType = CANCER_TYPE_MAP[rawCancerType.toUpperCase()] || rawCancerType;

  return {
    patientId: String(
      normalizedSummary?.patient_id ?? normalizedSummary?.patientId ?? summary?.patient_id ?? summary?.patientId ?? ""
    ).trim(),
    docCount: resolveSummaryDocumentCount(normalizedSummary, summary),
    ageAtDx,
    gender: GENDER_MAP[demographics?.gender] || demographics?.gender || "Unknown",
    race: demographics?.race || "Unknown",
    ethnicity: demographics?.ethnicity || "Unknown",
    cancerType: cancerType || "—",
    stage: formatValues(stageValues).join(", ") || "—",
    stageSortRank,
    grade: formatValues(getAttributeValues(normalizedSummary, "Grade")).join(", ") || "—",
    activeDx: activeDxLabels.join("; ") || "—",
    activeDxMeta: {
      name: activeDxName,
      historic: activeCancers.length > 0 && activeCancers.every((cancer) => cancer.historic),
      uncertain: activeCancers.length > 0 && activeCancers.every((cancer) => cancer.uncertain),
    },
    attributeSummaries: Object.fromEntries(
      GRID_ATTRIBUTE_COLUMNS.map((name) => [name, summarizeLabels(formatValues(getAttributeValues(normalizedSummary, name)))])
    ),
    _raw: normalizedSummary || summary,
  };
}

function createEmptyPatientSummary(patientId) {
  const normalizedPatientId = String(patientId || "").trim();
  return {
    patientId: normalizedPatientId,
    docCount: 0,
    activeDx: [],
    negatedDx: [],
    staging: [],
    biomarkers: [],
    procedures: [],
    treatments: [],
    activeFindings: [],
    negatedFindings: [],
  };
}

function normalizePatientSummaryRows(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data;
  }

  if (Array.isArray(payload?.summaries)) {
    return payload.summaries;
  }

  return [];
}

function parsePatientSummaryJson(value) {
  let nextValue = value;

  for (let parsePass = 0; parsePass < 3; parsePass += 1) {
    if (!nextValue) {
      return null;
    }

    if (typeof nextValue === "object") {
      return nextValue;
    }

    if (typeof nextValue === "string") {
      const trimmedValue = nextValue.trim();
      if (!trimmedValue) {
        return null;
      }

      try {
        nextValue = JSON.parse(trimmedValue);
        continue;
      } catch {
        return null;
      }
    }

    return null;
  }

  return typeof nextValue === "object" && nextValue ? nextValue : null;
}

function normalizeSummaryList(items, { includeUncertain = false } = {}) {
  return (Array.isArray(items) ? items : [])
    .map((item) => {
      const name = String(item?.name ?? item?.label ?? item?.value ?? "").trim();
      if (!name) {
        return null;
      }

      const docFreq = Number(item?.docFreq ?? item?.doc_freq);
      const summaryItem = { name };
      if (includeUncertain) {
        summaryItem.uncertain = Boolean(item?.uncertain);
      }
      if (Number.isFinite(docFreq) && docFreq > 0) {
        summaryItem.docFreq = docFreq;
      }
      return summaryItem;
    })
    .filter(Boolean);
}

/**
 * One entry per displayed value. DeepPhe attaches the same value to a cancer and to its tumors,
 * so it can come back several times for one patient. Cancers don't go through here: two with
 * the same name are two cancers.
 */
function mergeRepeatedValues(items) {
  return [...new Map(items.map((item) => [item.name, item])).values()];
}

export function buildPatientSummaryFromFilterSummary(payload, patientId) {
  const normalizedPatientId = String(patientId || "").trim();
  const summaryRows = normalizePatientSummaryRows(payload);
  const matchingRow =
    summaryRows.find((row) => {
      const rowPatientId = String(row?.patient_id ?? row?.patientId ?? "").trim();
      return rowPatientId && rowPatientId === normalizedPatientId;
    }) || summaryRows[0];

  if (!matchingRow) {
    return createEmptyPatientSummary(normalizedPatientId);
  }

  const summaryPayload =
    parsePatientSummaryJson(matchingRow?.json_text ?? matchingRow?.jsonText) || parsePatientSummaryJson(matchingRow);

  if (!summaryPayload || typeof summaryPayload !== "object") {
    return createEmptyPatientSummary(normalizedPatientId);
  }

  const summaryPatientId = String(
    summaryPayload?.patient_id ??
      summaryPayload?.patientId ??
      matchingRow?.patient_id ??
      matchingRow?.patientId ??
      normalizedPatientId
  ).trim();

  const cancers = getSummaryCancers(summaryPayload);
  const cancerItems = (negated) =>
    cancers
      .filter((cancer) => cancer.negated === negated)
      .map((cancer) => ({ name: cancer.label, uncertain: cancer.uncertain }));
  const values = (attributeName) => getAttributeValues(summaryPayload, attributeName);
  const named = (attributeNames) =>
    attributeNames.flatMap((name) => values(name).map((value) => ({ name: `${name}: ${formatFlagged(value.value, value)}` })));
  const plain = (items) => items.map((value) => ({ name: formatFlagged(value.value, { ...value, negated: false }) }));
  const testResults = values("Test Results");
  const valueList = (items) => mergeRepeatedValues(normalizeSummaryList(items));

  return {
    patientId: summaryPatientId || normalizedPatientId,
    docCount: resolveSummaryDocumentCount(summaryPayload, matchingRow),
    activeDx: normalizeSummaryList(cancerItems(false), { includeUncertain: true }),
    negatedDx: normalizeSummaryList(cancerItems(true)),
    staging: valueList(named(["Stage", "T Stage", "N Stage", "M Stage"])),
    biomarkers: valueList(
      named(["Estrogen Receptor Status", "Progesterone Receptor Status", "HER2/Neu Status"])
    ),
    procedures: valueList(plain(values("Procedures").filter((value) => !value.negated))),
    treatments: valueList(plain(values("Treatments").filter((value) => !value.negated))),
    activeFindings: valueList(plain(testResults.filter((value) => !value.negated))),
    negatedFindings: valueList(plain(testResults.filter((value) => value.negated))),
  };
}

export function resolveDocumentCountFromPayload(payload) {
  if (Array.isArray(payload)) {
    return payload.length;
  }

  if (!payload || typeof payload !== "object") {
    return 0;
  }

  const nestedData = payload?.data && typeof payload.data === "object" ? payload.data : null;
  const countCandidates = [payload, nestedData, payload?.meta, payload?.metadata, payload?.pagination].flatMap(
    (source) => collectDocumentCountCandidates(source, DOCUMENT_PAYLOAD_COUNT_KEYS)
  );
  const countFromMetadata =
    countCandidates.find((value) => value > 0) ?? countCandidates.find((value) => value === 0) ?? 0;

  if (countFromMetadata > 0) {
    return countFromMetadata;
  }

  const documentArrays = [
    payload?.documents,
    nestedData?.documents,
    payload?.data,
    payload?.results,
    payload?.rows,
  ];
  const documentArray = documentArrays.find((documents) => Array.isArray(documents));
  if (documentArray) {
    return documentArray.length;
  }

  return countFromMetadata;
}

export function getZeroResultHint(filters, itemCounts) {
  if (!Array.isArray(filters) || filters.length === 0) {
    return "";
  }

  if (Array.isArray(itemCounts)) {
    const firstZeroMatchIndex = itemCounts.findIndex((value) => Number(value) === 0);
    if (firstZeroMatchIndex >= 0 && firstZeroMatchIndex < filters.length) {
      const filter = filters[firstZeroMatchIndex];
      return `${prettifyClassName(
        filter.class,
        filter.type
      )} matched 0 patients before intersection. Check spelling and selected values.`;
    }
  }

  return "Each filter matches patients independently, but their overlap is 0. Try broadening one filter.";
}
