/**
 * Display-time views over a patient summary.
 *
 * A summary carries DeepPhe's own output: `cancers` is the patient's _Cancers.json and
 * `concepts` is the `concepts` array of the patient's _Concepts.json. Names, values and
 * grouping come from DeepPhe. Nothing here renames or drops an item.
 */

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function text(value) {
  return value === undefined || value === null ? "" : String(value).trim();
}

function flagsOf(source) {
  return {
    negated: Boolean(source?.negated),
    historic: Boolean(source?.historic),
    uncertain: Boolean(source?.uncertain),
  };
}

function conceptIdsOf(source) {
  return toArray(source?.conceptIds).map(text).filter(Boolean);
}

function normalizeEntity(entity, conceptsById) {
  const conceptIds = conceptIdsOf(entity);
  const concept = conceptIds.map((id) => conceptsById.get(id)).find((item) => text(item?.preferredText));

  return {
    label: text(concept?.preferredText) || text(entity?.classUri),
    classUri: text(entity?.classUri),
    ...flagsOf(entity),
    confidence: entity?.confidence,
    conceptIds,
    codifications: toArray(concept?.codifications),
    attributes: toArray(entity?.attributes).map((attribute) => ({
      name: text(attribute?.name),
      values: toArray(attribute?.values).map((value) => ({
        value: text(value?.value),
        classUri: text(value?.classUri),
        ...flagsOf(value),
        confidence: value?.confidence,
        conceptIds: conceptIdsOf(value),
      })),
    })),
  };
}

export function getSummaryCancers(summary) {
  const conceptsById = new Map(toArray(summary?.concepts).map((concept) => [text(concept?.id), concept]));

  return toArray(summary?.cancers).map((cancer) => ({
    ...normalizeEntity(cancer, conceptsById),
    tumors: toArray(cancer?.tumors).map((tumor) => normalizeEntity(tumor, conceptsById)),
  }));
}

/** Concepts grouped by DeepPhe's dpheGroup, in first-seen order. */
export function getConceptGroups(summary) {
  const groups = new Map();
  toArray(summary?.concepts).forEach((concept) => {
    const group = text(concept?.dpheGroup) || "—";
    if (!groups.has(group)) {
      groups.set(group, []);
    }
    groups.get(group).push({
      id: text(concept?.id),
      label: text(concept?.preferredText) || text(concept?.classUri),
      classUri: text(concept?.classUri),
      ...flagsOf(concept),
      confidence: concept?.confidence,
      codifications: toArray(concept?.codifications),
    });
  });

  return [...groups].map(([group, concepts]) => ({ group, concepts }));
}

/** Every value of one DeepPhe attribute, across all of the patient's cancers and tumors. */
export function getAttributeValues(summary, attributeName) {
  return getSummaryCancers(summary).flatMap((cancer) =>
    [cancer, ...cancer.tumors].flatMap((entity) =>
      entity.attributes.filter((attribute) => attribute.name === attributeName).flatMap((attribute) => attribute.values)
    )
  );
}

/** A value or label with its DeepPhe flags spelled out, for places that only show text. */
export function formatFlagged(label, item) {
  const flags = ["negated", "historic", "uncertain"].filter((flag) => item?.[flag]);
  const base = label || "—";
  return flags.length > 0 ? `${base} (${flags.join(", ")})` : base;
}

function entityItems(entity) {
  const { negated, historic, uncertain, confidence, conceptIds, classUri } = entity;
  const own = { name: entity.label || "—", classUri, negated, historic, uncertain, confidence, conceptIds };

  return [
    own,
    ...entity.attributes.flatMap((attribute) =>
      attribute.values.map(({ value, ...rest }) => ({
        ...rest,
        name: `${attribute.name}: ${value || "—"}`,
        value,
        attribute: attribute.name,
      }))
    ),
  ];
}

/**
 * Sections for the Patient Summary card and the grid's detail panel: one per cancer,
 * one per tumor, then one per dpheGroup.
 */
export function getSummaryDetailSections(summary) {
  const cancers = getSummaryCancers(summary);
  const sections = [];

  cancers.forEach((cancer, cancerIndex) => {
    const cancerName = cancers.length > 1 ? `Cancer ${cancerIndex + 1}` : "Cancer";
    sections.push({ key: `cancer-${cancerIndex}`, label: cancerName, items: entityItems(cancer) });
    cancer.tumors.forEach((tumor, tumorIndex) => {
      sections.push({
        key: `cancer-${cancerIndex}-tumor-${tumorIndex}`,
        label: `${cancerName}, Tumor ${tumorIndex + 1}`,
        items: entityItems(tumor),
      });
    });
  });

  getConceptGroups(summary).forEach(({ group, concepts }) => {
    sections.push({
      key: `group:${group}`,
      label: group,
      items: concepts.map(({ id, label, ...rest }) => ({
        ...rest,
        name: label || "—",
        conceptIds: id ? [id] : [],
      })),
    });
  });

  return sections;
}

/**
 * A section's items as display blocks. Values of the same DeepPhe attribute, such as the 24
 * "Treatments" of one cancer, become one block with a label; anything else (the cancer's own
 * line, a concept group's findings) stays a plain item. Blocks keep first-seen order.
 */
export function groupSectionItems(items) {
  const blocks = [];
  const byAttribute = new Map();

  toArray(items).forEach((item) => {
    const attribute = text(item?.attribute);
    if (!attribute) {
      blocks.push({ key: `item-${blocks.length}`, label: "", items: [item] });
      return;
    }
    if (!byAttribute.has(attribute)) {
      const block = { key: `attribute-${attribute}`, label: attribute, items: [] };
      byAttribute.set(attribute, block);
      blocks.push(block);
    }
    byAttribute.get(attribute).items.push(item);
  });

  return blocks;
}
