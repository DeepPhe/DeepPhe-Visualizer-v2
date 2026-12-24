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

export const GROUP_FAMILY_BY_NAME = {
  "Body Part": "Anatomy",
  "Lymph Node": "Anatomy",
  Tissue: "Anatomy",
  "Body Fluid or Substance": "Anatomy",
  Side: "Anatomy",
  "Spatial Qualifier": "Anatomy",
  "Imaging Device": "Device",
  Finding: "Finding",
  "Clinical Test Result": "Finding",
  "Gene Product": "Finding",
  Gene: "Finding",
  Position: "Finding",
  "Quantitative Concept": "Disorder",
  "Disease or Disorder": "Disorder",
  Neoplasm: "Disorder",
  Mass: "Disorder",
  "Disease Stage Qualifier": "Severity",
  "Disease Grade Qualifier": "Severity",
  "Generic TNM Finding": "Severity",
  "Pathologic TNM Finding": "Severity",
  Behavior: "Severity",
  Severity: "Severity",
  "Clinical Course of Disease": "Attribute",
  "Pathologic Process": "Attribute",
  "Disease Qualifier": "Attribute",
  "Property or Attribute": "Attribute",
  "General Qualifier": "Attribute",
  "Temporal Qualifier": "Attribute",
  "Pharmacologic Substance": "Intervention",
  "Chemo/immuno/hormone Therapy Regimen": "Intervention",
  "Intervention or Procedure": "Intervention",
};

function getGroupFamily(groupName) {
  return GROUP_FAMILY_BY_NAME[groupName] || "Unknown";
}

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

// DeepPhe gives a pathologic TNM value and a generic one the same text, "T3". Only the class name
// tells them apart: PT3StageFinding and T3StageFinding.
const PREFIXED_TNM_CLASS = /^([PC])[TNM]\w*StageFinding$/;

function addTnmPrefix(text, classUri) {
  const prefix = PREFIXED_TNM_CLASS.exec(String(classUri || "").trim())?.[1];
  return prefix && /^[TNM]/.test(text) ? `${prefix.toLowerCase()}${text}` : text;
}

export function getConceptLabel(concept = {}) {
  return (
    addTnmPrefix(
      String(concept?.name || concept?.preferredText || "").trim(),
      concept?.classUri
    ) ||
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

// The original viewer paints its colours at 65% over white. This is the same colour, opaque, so it
// looks alike on every theme and its text contrast can be computed.
const HIGHLIGHT_OPACITY = 0.65;

export function fadeHighlightColor(hexColor) {
  const channels = hexColor
    .slice(1)
    .match(/../g)
    .map((channel) =>
      Math.round(parseInt(channel, 16) * HIGHLIGHT_OPACITY + 255 * (1 - HIGHLIGHT_OPACITY))
        .toString(16)
        .padStart(2, "0")
    );
  return `#${channels.join("")}`;
}

export function buildGroupColorByName(concepts = []) {
  const groupNames = [...new Set(normalizeArray(concepts).map((concept) => getGroupName(concept)))];

  return groupNames.reduce((accumulator, groupName) => {
    accumulator[groupName] = fadeHighlightColor(
      GROUP_COLOR_BY_NAME[groupName] || DEFAULT_GROUP_COLOR
    );
    return accumulator;
  }, {});
}

function cleanIds(value) {
  return normalizeArray(value)
    .map((id) => String(id || "").trim())
    .filter(Boolean);
}

// The one confidence (0-1) the confidence filter uses for a concept, in the text, the concept list
// and the histogram: the concept's own. Its mentions' confidences are not used, except when the
// concept carries none; then it is the highest of its mentions in the document.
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
        family: getGroupFamily(getGroupName(concept)),
        negated: Boolean(concept?.negated),
        mentionCount: mentionIdsInDocument.length,
        patientMentionCount: uniqueMentionIds.length,
        conceptConfidence,
        conceptConfidencePercent: Math.round(clamp(conceptConfidence, 0, 1) * 100),
      };
    })
    .filter((row) => row.conceptId)
    // The original viewer lists concepts by family, families alphabetically ("Unknown" last).
    // The sort is stable, so a family keeps the order of the data.
    .sort((leftRow, rightRow) =>
      leftRow.family.toLowerCase().localeCompare(rightRow.family.toLowerCase())
    );
}

function buildMentionRecords(document, conceptsInDocument, conceptRows) {
  const ownerByConceptId = new Map(
    conceptRows.map((row, listRank) => [
      row.conceptId,
      {
        conceptId: row.conceptId,
        label: row.label,
        group: row.group,
        confidence: row.conceptConfidence,
        confidencePercent: row.conceptConfidencePercent,
        listRank,
      },
    ])
  );
  const conceptByMentionId = new Map();
  // Every concept a mention belongs to, in the order of the data.
  const ownersByMentionId = new Map();

  conceptsInDocument.forEach((concept) => {
    const owner = ownerByConceptId.get(String(concept?.id || "").trim());
    cleanIds(concept?.mentionIds).forEach((mentionId) => {
      if (!conceptByMentionId.has(mentionId)) {
        conceptByMentionId.set(mentionId, concept);
      }
      const owners = ownersByMentionId.get(mentionId) || [];
      if (owner && !owners.includes(owner)) {
        owners.push(owner);
      }
      ownersByMentionId.set(mentionId, owners);
    });
  });

  return normalizeArray(document?.mentions)
    .map((mention, documentOrder) => {
      const mentionId = String(mention?.id || "").trim();
      if (!mentionId) {
        return null;
      }

      const concept = conceptByMentionId.get(mentionId) || {};
      const owners = ownersByMentionId.get(mentionId) || [];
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
        documentOrder,
        confidence,
        confidencePercent: Math.round(clamp(confidence, 0, 1) * 100),
        negated: Boolean(mention?.negated ?? concept?.negated),
        uncertain: Boolean(mention?.uncertain ?? concept?.uncertain),
        historic: Boolean(mention?.historic ?? concept?.historic),
        classUri: String(mention?.classUri || concept?.classUri || "").trim(),
        conceptId: String(concept?.id || "").trim(),
        // Every concept this mention belongs to (the first is conceptId).
        conceptIds: owners.map((owner) => owner.conceptId),
        owners,
        conceptConfidence: owners[0]?.confidence ?? confidence,
        conceptLabel: getConceptLabel(concept),
        conceptLabels: owners.map((owner) => owner.label),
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

// Counts each concept of the document once, at the confidence the filter uses for it.
export function buildConfidenceHistogram({ conceptRows = [], bucketCount = 10 } = {}) {
  const safeBucketCount = Math.max(1, Number(bucketCount) || 10);
  const rows = normalizeArray(conceptRows);
  const getRowGroup = (row) => String(row?.group || "").trim() || "Unknown";
  const groupsInDocument = [...new Set(rows.map(getRowGroup))];

  const buckets = Array.from({ length: safeBucketCount }, (_, index) => {
    const binStart = index / safeBucketCount;
    const binEnd = (index + 1) / safeBucketCount;
    return {
      bucket: `${Math.round(binEnd * 100)}%`,
      binStart,
      binEnd,
      conceptCounts: Object.fromEntries(groupsInDocument.map((groupName) => [groupName, 0])),
    };
  });

  rows.forEach((row) => {
    const bucketIndex = toBucketIndex(row?.conceptConfidence, safeBucketCount);
    buckets[bucketIndex].conceptCounts[getRowGroup(row)] += 1;
  });

  return buckets;
}

const EPSILON = 1e-9;

// A concept exactly at the level is not below it.
function isBelowLevel(confidence, minConfidence) {
  return confidence < minConfidence - EPSILON;
}

// How a mention is drawn, best first.
const COLORED = 0;
const GROUP_OFF = 1;
const BELOW_LEVEL = 2;

function getOwnerStatus(owner, disabledGroupSet, minConfidence) {
  if (isBelowLevel(owner.confidence, minConfidence)) {
    return BELOW_LEVEL;
  }
  return disabledGroupSet.has(owner.group) ? GROUP_OFF : COLORED;
}

// The concept that speaks for a mention of several concepts (color, click): one at or above the
// level whose group is on, then the one with the highest confidence, then the first in the data.
function resolveDisplayOwner(owners, disabledGroupSet, minConfidence) {
  let best = null;
  owners.forEach((owner) => {
    const status = getOwnerStatus(owner, disabledGroupSet, minConfidence);
    const isBetter =
      !best ||
      status < best.status ||
      (status === best.status && owner.confidence > best.confidence);
    if (isBetter) {
      best = { ...owner, status };
    }
  });
  return best;
}

// Display order for mentions covering the same text: colored, then a switched-off group, then below
// the level; within each, higher concept confidence first. Ties go to the concept later in the
// concept list, then to the later mention, as in the original viewer.
function compareCoveringMentions(left, right) {
  if (left.status !== right.status) {
    return left.status - right.status;
  }
  if (left.conceptConfidence !== right.conceptConfidence) {
    return right.conceptConfidence - left.conceptConfidence;
  }
  if (left.listRank !== right.listRank) {
    return right.listRank - left.listRank;
  }
  return right.documentOrder - left.documentOrder;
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
    });
    cursor = nextPoint;
  });

  pushText(cursor, length);

  if (segments.length === 0) {
    segments.push({ type: "text", text: safeText, begin: 0, end: length });
  }

  return segments;
}

// Everything that depends only on the document and its concepts. Costly on large patients, so
// callers memoize it and pass it to buildMentionHighlightModel.
export function buildDocumentMentionData(document = {}, concepts = []) {
  const conceptsInDocument = getDocumentConcepts(document, concepts);
  const conceptRows = buildConceptRows(document, conceptsInDocument);
  return {
    conceptsInDocument,
    conceptRows,
    groupColorByName: buildGroupColorByName(conceptsInDocument),
    mentionRecords: buildMentionRecords(document, conceptsInDocument, conceptRows),
  };
}

// The mention's concepts that are below the level, leaving out the ones whose group is off.
function getLowConceptLabels(record, minConfidence, disabledGroupSet) {
  return record.owners
    .filter(
      (owner) =>
        !disabledGroupSet.has(owner.group) && isBelowLevel(owner.confidence, minConfidence)
    )
    .map((owner) => owner.label);
}

export function buildMentionHighlightModel({
  document,
  concepts,
  mentionData = buildDocumentMentionData(document, concepts),
  minConfidence = 0,
  disabledGroups = [],
  selectedConceptIds = [],
} = {}) {
  const disabledGroupSet = new Set(normalizeArray(disabledGroups));
  const selectedConceptIdSet = new Set(normalizeArray(selectedConceptIds));
  const hasConcepts = mentionData.conceptsInDocument.length > 0;

  // The level works by concept, so all mentions of a concept are highlighted or none are. A mention
  // whose concepts are all below it reads as plain text; one of a switched-off group is greyed.
  // Mentions of no concept are not highlighted, unless the document has no concepts at all; then
  // the level leaves them alone, because no list could say that they are hidden. Selection never
  // filters.
  const displayRecords = mentionData.mentionRecords
    .filter((record) => record.owners.length > 0 || !hasConcepts)
    .map((record) => {
      const owner = resolveDisplayOwner(record.owners, disabledGroupSet, minConfidence);
      return {
        ...record,
        conceptId: owner ? owner.conceptId : record.conceptId,
        group: owner ? owner.group : record.group,
        conceptConfidence: owner ? owner.confidence : record.conceptConfidence,
        listRank: owner ? owner.listRank : -1,
        status: owner ? owner.status : COLORED,
        groupOff: owner?.status === GROUP_OFF,
        belowLevel: owner?.status === BELOW_LEVEL,
        lowConceptLabels: getLowConceptLabels(record, minConfidence, disabledGroupSet),
      };
    });

  const flatSegments = flattenMentionRanges(document?.text || "", displayRecords);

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
    return {
      ...segment,
      isSelected,
      isGreyed: segment.mention.groupOff,
      // Every concept here is below the level: plain text.
      isBelowLevel: segment.mention.belowLevel,
      // A highlighted piece can also belong to concepts below the level, which do not color it.
      // The tooltip and the label name them.
      lowConceptLabels: segment.mention.belowLevel
        ? []
        : [...new Set(segment.mentions.flatMap((mention) => mention.lowConceptLabels))],
    };
  });

  return {
    ...mentionData,
    segments,
    firstSelectedSegmentIndex,
    conceptIdsBelowLevel: new Set(
      mentionData.conceptRows
        .filter((row) => isBelowLevel(row.conceptConfidence, minConfidence))
        .map((row) => row.conceptId)
    ),
  };
}
