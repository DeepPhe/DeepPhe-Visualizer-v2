import { toDisplayName } from "../displayNames";

export const DEFAULT_GROUP_COLOR = "#e0e0e0";

export const GROUP_COLOR_BY_NAME = {
  // Anatomy
  "Body Part": "#99E6E6",
  "Lymph Node": "#bfefff",
  Tissue: "#b2dfee",
  "Body Fluid or Substance": "#add8e6",
  Side: "#93ccea",
  "Spatial Qualifier": "#9ac0cd",

  // Device
  "Imaging Device": "#785ef0",

  // Finding
  Finding: "#ffbcdd",
  "Clinical Test Result": "#ffadc1",
  "Gene Product": "#ff9ea4",
  Gene: "#ff9ea4",
  Position: "#CC9999",

  // Disorder
  "Quantitative Concept": "#33991A",
  "Disease or Disorder": "#7fce94",
  Neoplasm: "#96e7ac",
  Mass: "#a8ffc0",

  // Severity
  "Disease Stage Qualifier": "#ef7c0c",
  "Disease Grade Qualifier": "#ffa247",
  "Generic TNM Finding": "#ff9731",
  "Pathologic TNM Finding": "#ff8e20",
  Behavior: "#ff8712",
  Severity: "#ff7e00",

  // Attribute
  "Clinical Course of Disease": "#e5d815",
  "Pathologic Process": "#ffef00",
  "Disease Qualifier": "#ffdb00",
  "Property or Attribute": "#ffc700",
  "General Qualifier": "#ffbf00",
  "Temporal Qualifier": "#ffab00",

  // Intervention
  "Pharmacologic Substance": "#b36cef",
  "Chemo/immuno/hormone Therapy Regimen": "#da9cf5",
  "Intervention or Procedure": "#ca99f4",
};

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

export function normalizeConfidence(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  if (numericValue > 1) {
    return numericValue / 100;
  }

  return numericValue;
}

function clamp(value, minValue, maxValue) {
  return Math.min(maxValue, Math.max(minValue, value));
}

function getGroupName(concept = {}) {
  const dpheGroup = String(concept?.dpheGroup || "").trim();
  if (dpheGroup) {
    return dpheGroup;
  }

  return "Unknown";
}

export function getConceptLabel(concept = {}) {
  return (
    String(concept?.name || concept?.preferredText || "").trim() ||
    toDisplayName(String(concept?.classUri || "").trim()) ||
    String(concept?.classUri || concept?.id || "Unknown concept").trim()
  );
}

export function getDocumentConcepts(document = {}, concepts = []) {
  const mentionIdsInDocument = new Set(
    normalizeArray(document?.mentions)
      .map((mention) => String(mention?.id || "").trim())
      .filter(Boolean)
  );

  return normalizeArray(concepts).filter((concept) => {
    const conceptMentionIds = normalizeArray(concept?.mentionIds)
      .map((mentionId) => String(mentionId || "").trim())
      .filter(Boolean);

    return conceptMentionIds.some((mentionId) => mentionIdsInDocument.has(mentionId));
  });
}

export function findDocumentIdsForConceptIds(documents = [], concepts = [], conceptIds = []) {
  const selectedConceptIds = new Set(
    normalizeArray(conceptIds)
      .map((conceptId) => String(conceptId || "").trim())
      .filter(Boolean)
  );

  if (selectedConceptIds.size === 0) {
    return [];
  }

  const selectedMentionIds = new Set();
  normalizeArray(concepts).forEach((concept) => {
    const conceptId = String(concept?.id || "").trim();
    if (!selectedConceptIds.has(conceptId)) {
      return;
    }

    normalizeArray(concept?.mentionIds)
      .map((mentionId) => String(mentionId || "").trim())
      .filter(Boolean)
      .forEach((mentionId) => selectedMentionIds.add(mentionId));
  });

  if (selectedMentionIds.size === 0) {
    return [];
  }

  return normalizeArray(documents)
    .filter((document) =>
      normalizeArray(document?.mentions).some((mention) =>
        selectedMentionIds.has(String(mention?.id || "").trim())
      )
    )
    .map((document) => String(document?.id || "").trim())
    .filter(Boolean);
}

export function buildGroupColorByName(concepts = []) {
  const groupNames = [...new Set(normalizeArray(concepts).map((concept) => getGroupName(concept)))];

  return groupNames.reduce((accumulator, groupName) => {
    accumulator[groupName] = GROUP_COLOR_BY_NAME[groupName] || DEFAULT_GROUP_COLOR;
    return accumulator;
  }, {});
}

function cleanIds(value) {
  return normalizeArray(value)
    .map((id) => String(id || "").trim())
    .filter(Boolean);
}

// A concept's own confidence (0-1). Falls back to the highest confidence of its
// mentions in the document when the concept carries none.
function resolveConceptConfidence(concept, highestMentionConfidence) {
  const raw = concept?.confidence;
  if (raw !== undefined && raw !== null && raw !== "" && Number.isFinite(Number(raw))) {
    return normalizeConfidence(raw);
  }
  return Number.isFinite(highestMentionConfidence) ? highestMentionConfidence : 0;
}

export function buildConceptRows(document = {}, concepts = []) {
  const conceptsInDocument = getDocumentConcepts(document, concepts);
  const documentMentionById = new Map();
  normalizeArray(document?.mentions).forEach((mention) => {
    const id = String(mention?.id || "").trim();
    if (id) {
      documentMentionById.set(id, mention);
    }
  });

  return conceptsInDocument
    .map((concept) => {
      const uniqueMentionIds = [...new Set(cleanIds(concept?.mentionIds))];
      const mentionIdsInDocument = uniqueMentionIds.filter((id) => documentMentionById.has(id));
      const highestMentionConfidence = mentionIdsInDocument.reduce((highest, id) => {
        const mention = documentMentionById.get(id);
        const confidence = normalizeConfidence(mention?.confidence ?? concept?.confidence ?? 0);
        return Math.max(highest, confidence);
      }, 0);
      const conceptConfidence = resolveConceptConfidence(concept, highestMentionConfidence);

      return {
        conceptId: String(concept?.id || "").trim(),
        label: getConceptLabel(concept),
        classUri: String(concept?.classUri || "").trim(),
        group: getGroupName(concept),
        mentionCount: mentionIdsInDocument.length,
        patientMentionCount: uniqueMentionIds.length,
        conceptConfidence,
        conceptConfidencePercent: Math.round(clamp(conceptConfidence, 0, 1) * 100),
      };
    })
    .filter((row) => row.conceptId)
    .sort((leftRow, rightRow) => {
      if (rightRow.mentionCount !== leftRow.mentionCount) {
        return rightRow.mentionCount - leftRow.mentionCount;
      }

      return leftRow.label.localeCompare(rightRow.label, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
}

function buildMentionRecords(document = {}, concepts = []) {
  const conceptsInDocument = getDocumentConcepts(document, concepts);
  const conceptByMentionId = new Map();
  const conceptIdsByMentionId = new Map();
  const rows = buildConceptRows(document, concepts);
  const conceptConfidenceById = new Map(rows.map((row) => [row.conceptId, row.conceptConfidence]));
  const conceptLabelById = new Map(rows.map((row) => [row.conceptId, row.label]));

  conceptsInDocument.forEach((concept) => {
    const conceptId = String(concept?.id || "").trim();
    cleanIds(concept?.mentionIds).forEach((mentionId) => {
      if (!conceptByMentionId.has(mentionId)) {
        conceptByMentionId.set(mentionId, concept);
      }
      const ids = conceptIdsByMentionId.get(mentionId) || [];
      if (conceptId && !ids.includes(conceptId)) {
        ids.push(conceptId);
      }
      conceptIdsByMentionId.set(mentionId, ids);
    });
  });

  return normalizeArray(document?.mentions)
    .map((mention) => {
      const mentionId = String(mention?.id || "").trim();
      if (!mentionId) {
        return null;
      }

      const concept = conceptByMentionId.get(mentionId) || {};
      const begin = Number(mention?.begin);
      const end = Number(mention?.end);
      const confidence = normalizeConfidence(
        mention?.confidence ?? concept?.confidence ?? mention?.score ?? 0
      );

      if (!Number.isFinite(begin) || !Number.isFinite(end)) {
        return null;
      }

      return {
        mentionId,
        begin,
        end,
        confidence,
        confidencePercent: Math.round(clamp(confidence, 0, 1) * 100),
        negated: Boolean(mention?.negated ?? concept?.negated),
        uncertain: Boolean(mention?.uncertain ?? concept?.uncertain),
        historic: Boolean(mention?.historic ?? concept?.historic),
        classUri: String(mention?.classUri || concept?.classUri || "").trim(),
        conceptId: String(concept?.id || "").trim(),
        // Every concept this mention belongs to (the first is conceptId).
        conceptIds: conceptIdsByMentionId.get(mentionId) || [],
        conceptConfidence: conceptConfidenceById.get(String(concept?.id || "").trim()) ?? confidence,
        conceptLabel: getConceptLabel(concept),
        conceptLabels: (conceptIdsByMentionId.get(mentionId) || []).map(
          (id) => conceptLabelById.get(id) || id
        ),
        group: getGroupName(concept),
      };
    })
    .filter(Boolean)
    .sort((leftRecord, rightRecord) => {
      if (leftRecord.begin !== rightRecord.begin) {
        return leftRecord.begin - rightRecord.begin;
      }

      const leftLength = leftRecord.end - leftRecord.begin;
      const rightLength = rightRecord.end - rightRecord.begin;
      if (rightLength !== leftLength) {
        return rightLength - leftLength;
      }

      return rightRecord.confidence - leftRecord.confidence;
    });
}

function toBucketIndex(confidence, bucketCount) {
  const safeBucketCount = Math.max(1, Number(bucketCount) || 10);
  const normalizedConfidence = clamp(normalizeConfidence(confidence), 0, 1);
  return Math.min(safeBucketCount - 1, Math.floor(normalizedConfidence * safeBucketCount));
}

export function buildConfidenceHistogram({
  mentionRecords = [],
  conceptRows = [],
  bucketCount = 10,
} = {}) {
  const safeBucketCount = Math.max(1, Number(bucketCount) || 10);
  const groupsInDocument = [
    ...new Set(
      normalizeArray(conceptRows)
        .map((row) => String(row?.group || "").trim())
        .filter(Boolean)
    ),
  ];

  const buckets = Array.from({ length: safeBucketCount }, (_, index) => {
    const binStart = index / safeBucketCount;
    const binEnd = (index + 1) / safeBucketCount;
    const bucketLabel = `${Math.round(binEnd * 100)}%`;
    const byMention = {};
    const byConcept = {};
    groupsInDocument.forEach((groupName) => {
      byMention[groupName] = 0;
      byConcept[groupName] = 0;
    });

    return {
      bucket: bucketLabel,
      binStart,
      binEnd,
      byMention,
      byConcept,
    };
  });

  const conceptGroupById = new Map(
    normalizeArray(conceptRows)
      .map((row) => [String(row?.conceptId || "").trim(), String(row?.group || "").trim()])
      .filter(([conceptId]) => Boolean(conceptId))
  );

  // By Concept uses the concept's own confidence (the same value the text greying
  // uses in that mode), one count per concept.
  const confidenceByConceptId = new Map();

  normalizeArray(mentionRecords).forEach((record) => {
    const groupName = String(record?.group || "").trim() || "Unknown";
    const bucketIndex = toBucketIndex(record?.confidence, safeBucketCount);
    if (!buckets[bucketIndex].byMention[groupName]) {
      buckets[bucketIndex].byMention[groupName] = 0;
    }
    buckets[bucketIndex].byMention[groupName] += 1;

    const conceptId = String(record?.conceptId || "").trim();
    if (!conceptId) {
      return;
    }

    const recordConfidence = normalizeConfidence(record?.confidence);
    const hasConceptConfidence = Number.isFinite(Number(record?.conceptConfidence));
    const candidate = hasConceptConfidence
      ? normalizeConfidence(record.conceptConfidence)
      : recordConfidence;
    const current = confidenceByConceptId.get(conceptId);
    if (current === undefined || (!hasConceptConfidence && candidate > current)) {
      confidenceByConceptId.set(conceptId, candidate);
    }
    if (!conceptGroupById.has(conceptId)) {
      conceptGroupById.set(conceptId, groupName);
    }
  });

  confidenceByConceptId.forEach((confidence, conceptId) => {
    const groupName = conceptGroupById.get(conceptId) || "Unknown";
    const bucketIndex = toBucketIndex(confidence, safeBucketCount);
    if (!buckets[bucketIndex].byConcept[groupName]) {
      buckets[bucketIndex].byConcept[groupName] = 0;
    }
    buckets[bucketIndex].byConcept[groupName] += 1;
  });

  return buckets;
}

const EPSILON = 1e-9;

function isRecordBelowThreshold(record, minConfidence, confidenceMode) {
  const value = confidenceMode === "byConcept" ? record.conceptConfidence : record.confidence;
  return value < minConfidence - EPSILON;
}

// Display order for mentions covering the same text: above-threshold before greyed,
// then higher confidence, then the shorter span, then document order.
function compareCoveringMentions(left, right) {
  if (left.belowThreshold !== right.belowThreshold) {
    return left.belowThreshold ? 1 : -1;
  }
  if (right.confidence !== left.confidence) {
    return right.confidence - left.confidence;
  }
  const leftLength = left.end - left.begin;
  const rightLength = right.end - right.begin;
  if (leftLength !== rightLength) {
    return leftLength - rightLength;
  }
  if (left.begin !== right.begin) {
    return left.begin - right.begin;
  }
  return String(left.mentionId).localeCompare(String(right.mentionId));
}

/**
 * Splits the text at every mention boundary. Each mention segment carries every
 * mention covering it (`mentions`, best first; `mention` is the top one). The
 * segments' texts concatenate to the document text exactly.
 * Cost: O(segments * mentions covering one point) after sorting.
 */
export function flattenMentionRanges(documentText = "", records = []) {
  const safeText = typeof documentText === "string" ? documentText : "";
  const length = safeText.length;

  const ranges = [];
  records.forEach((record) => {
    if (!Number.isFinite(record.begin) || !Number.isFinite(record.end)) {
      return;
    }
    const begin = clamp(record.begin, 0, length);
    const end = clamp(record.end, 0, length);
    if (end > begin) {
      ranges.push({ record, begin, end });
    }
  });
  ranges.sort((left, right) => left.begin - right.begin);

  const points = new Set();
  ranges.forEach((range) => {
    points.add(range.begin);
    points.add(range.end);
  });
  const sortedPoints = [...points].sort((left, right) => left - right);

  const segments = [];
  const pushText = (from, to) => {
    if (to > from) {
      segments.push({ type: "text", text: safeText.slice(from, to), begin: from, end: to });
    }
  };

  let cursor = 0;
  let nextRange = 0;
  let active = [];

  sortedPoints.forEach((point, pointIndex) => {
    // `point` closes the previous piece; the piece [point, nextPoint) is built below.
    if (point > cursor && active.length === 0) {
      pushText(cursor, point);
      cursor = point;
    }

    active = active.filter((range) => range.end > point);
    while (nextRange < ranges.length && ranges[nextRange].begin <= point) {
      if (ranges[nextRange].end > point) {
        active.push(ranges[nextRange]);
      }
      nextRange += 1;
    }

    const nextPoint = sortedPoints[pointIndex + 1];
    if (nextPoint === undefined || active.length === 0) {
      cursor = point;
      return;
    }

    const covering = active.map((range) => range.record).sort(compareCoveringMentions);
    segments.push({
      type: "mention",
      text: safeText.slice(point, nextPoint),
      begin: point,
      end: nextPoint,
      mention: covering[0],
      mentions: covering,
      // Mentions whose (clamped) last character is in this segment.
      endingMentions: active.filter((range) => range.end === nextPoint).map((range) => range.record),
    });
    cursor = nextPoint;
  });

  pushText(cursor, length);

  if (segments.length === 0) {
    segments.push({ type: "text", text: safeText, begin: 0, end: length });
  }

  return segments;
}

export function buildMentionHighlightModel({
  document,
  concepts,
  minConfidence = 0,
  confidenceMode = "byMention",
  enabledGroups = [],
  selectedConceptIds = [],
} = {}) {
  const allMentionRecords = buildMentionRecords(document, concepts);
  const enabledGroupSet = new Set(normalizeArray(enabledGroups));
  const selectedConceptIdSet = new Set(normalizeArray(selectedConceptIds));
  const hasGroupFilter = enabledGroupSet.size > 0;

  // Mentions of a switched-off group lose their highlight. Mentions below the
  // confidence threshold stay, greyed. Selection never filters.
  const visibleMentions = allMentionRecords
    .filter((record) => !hasGroupFilter || enabledGroupSet.has(record.group))
    .map((record) => ({
      ...record,
      belowThreshold: isRecordBelowThreshold(record, minConfidence, confidenceMode),
    }));

  const flatSegments = flattenMentionRanges(document?.text || "", visibleMentions);

  let firstSelectedSegmentIndex = -1;
  const segments = flatSegments.map((segment, index) => {
    if (segment.type !== "mention") {
      return segment;
    }
    const isSelected = segment.mentions.some((mention) =>
      mention.conceptIds.some((conceptId) => selectedConceptIdSet.has(conceptId))
    );
    if (isSelected && firstSelectedSegmentIndex < 0) {
      firstSelectedSegmentIndex = index;
    }
    return { ...segment, isSelected, isGreyed: segment.mention.belowThreshold };
  });

  const conceptsInDocument = getDocumentConcepts(document, concepts);

  return {
    conceptsInDocument,
    conceptRows: buildConceptRows(document, concepts),
    groupColorByName: buildGroupColorByName(conceptsInDocument),
    mentionRecords: allMentionRecords,
    visibleMentions,
    segments,
    firstSelectedSegmentIndex,
  };
}
