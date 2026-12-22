// Collapsible sections of the filter page.
//
// A section is one filter set (the heading plus its cards). A set that mixes concept cards with
// other cards (most do) has a second, smaller collapsible part: its concept group, id
// `<set id>#concepts`. A set that holds only concept cards is a single section of its own.
//
// Default rule: concept cards are collapsed; everything else (demographics/omop, cancers,
// attributes) is open. The user's choices are kept per browser in localStorage.

export const COLLAPSED_SECTIONS_STORAGE_KEY = "dphe.filters.collapsedSections.v1";

export const SECTION_COLUMNS_STORAGE_KEY = "dphe.filters.sectionColumns.v1";

const CONCEPT_GROUP_SUFFIX = "#concepts";

export const getConceptGroupId = (setId) => `${setId}${CONCEPT_GROUP_SUFFIX}`;

export const getCardKey = (type, className) => `${type}:${className}`;

const isConceptFilter = (filter) => String(filter?.type || "").toLowerCase() === "concepts";

/**
 * Builds the list of collapsible sections from the resolved filter sets (omop sets and
 * attribute/concept sets together). Sets with the same id are one section on the page (the
 * cohort-overview attribute set is drawn inside its omop sibling), so their cards are merged.
 *
 * Each section is `{ id, kind: "set" | "concepts", parentId, defaultCollapsed, cardKeys }`.
 * @param {Array<{ id: string, defaultExpanded?: boolean, filters?: Array<{ key: string, type: string }> }>} filterSets
 */
export function buildCollapsibleSections(filterSets) {
  const cardsBySetId = new Map();
  const defaultExpandedBySetId = new Map();
  (Array.isArray(filterSets) ? filterSets : []).forEach((filterSet) => {
    const setId = String(filterSet?.id || "");
    if (!setId) {
      return;
    }
    if (!cardsBySetId.has(setId)) {
      cardsBySetId.set(setId, []);
      defaultExpandedBySetId.set(setId, filterSet.defaultExpanded !== false);
    }
    const cards = cardsBySetId.get(setId);
    (filterSet.filters || []).forEach((filter) => {
      cards.push({ key: getCardKey(String(filter.type || "").toLowerCase(), filter.key), isConcept: isConceptFilter(filter) });
    });
  });

  const sections = [];
  cardsBySetId.forEach((cards, setId) => {
    if (cards.length === 0) {
      return;
    }
    const conceptCards = cards.filter((card) => card.isConcept);
    const hasOnlyConcepts = conceptCards.length === cards.length;
    sections.push({
      id: setId,
      kind: "set",
      parentId: null,
      // A set that is nothing but concept cards is itself a concept section.
      defaultCollapsed: hasOnlyConcepts || defaultExpandedBySetId.get(setId) === false,
      cardKeys: cards.map((card) => card.key),
    });
    if (conceptCards.length > 0 && !hasOnlyConcepts) {
      sections.push({
        id: getConceptGroupId(setId),
        kind: "concepts",
        parentId: setId,
        defaultCollapsed: true,
        cardKeys: conceptCards.map((card) => card.key),
      });
    }
  });
  return sections;
}

const getLocalStorage = (storage) => {
  if (storage) {
    return storage;
  }
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * The user's saved choices as `{ [sectionId]: collapsed }`. Anything unreadable is an empty
 * object, and so is a storage that throws.
 */
export function readCollapseOverrides(storage) {
  try {
    const target = getLocalStorage(storage);
    const raw = target ? target.getItem(COLLAPSED_SECTIONS_STORAGE_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const overrides = {};
    Object.entries(parsed).forEach(([id, collapsed]) => {
      if (typeof collapsed === "boolean") {
        overrides[id] = collapsed;
      }
    });
    return overrides;
  } catch {
    return {};
  }
}

/** Saves the choices; a storage that throws (private window, quota, blocked) is ignored. */
export function writeCollapseOverrides(overrides, storage) {
  try {
    const target = getLocalStorage(storage);
    if (target) {
      target.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, JSON.stringify(overrides));
    }
  } catch {
    // The page works without persistence.
  }
}

/**
 * The sections' columns at the user's last fold or unfold: `{ layoutKey, columnById }`, where
 * `layoutKey` names the layout they belong to. Anything unreadable is an empty record.
 */
export function readSectionColumns(storage) {
  const empty = { layoutKey: "", columnById: {} };
  try {
    const target = getLocalStorage(storage);
    const raw = target ? target.getItem(SECTION_COLUMNS_STORAGE_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : null;
    const columnById = parsed?.columnById;
    if (typeof parsed?.layoutKey !== "string" || !columnById || typeof columnById !== "object") {
      return empty;
    }
    return { layoutKey: parsed.layoutKey, columnById };
  } catch {
    return empty;
  }
}

/** Saves the sections' columns; a storage that throws is ignored. */
export function writeSectionColumns(sectionColumns, storage) {
  try {
    const target = getLocalStorage(storage);
    if (target) {
      target.setItem(SECTION_COLUMNS_STORAGE_KEY, JSON.stringify(sectionColumns));
    }
  } catch {
    // The page works without persistence.
  }
}

/**
 * The set of collapsed section ids: the user's saved choice where there is one for a section that
 * exists now, otherwise the default rule. Saved ids that no longer exist are ignored.
 */
export function resolveCollapsedSectionIds(sections, overrides) {
  const collapsed = new Set();
  const saved = overrides && typeof overrides === "object" ? overrides : {};
  sections.forEach((section) => {
    const hasSavedChoice = Object.prototype.hasOwnProperty.call(saved, section.id);
    const isCollapsed = hasSavedChoice ? saved[section.id] === true : section.defaultCollapsed;
    if (isCollapsed) {
      collapsed.add(section.id);
    }
  });
  return collapsed;
}

/** Keys (`type:className`) of the cards that are not drawn because a section holding them is collapsed. */
export function getHiddenCardKeys(sections, collapsedSectionIds) {
  const hidden = new Set();
  sections.forEach((section) => {
    if (collapsedSectionIds.has(section.id)) {
      section.cardKeys.forEach((key) => hidden.add(key));
    }
  });
  return hidden;
}

/**
 * What to draw for one filter set given the collapse state.
 *  - `isSetCollapsed`: draw the heading only.
 *  - `mainFilters`: the set's cards; its concept cards are not among them unless it has nothing else.
 *  - `conceptFilters`: the concept cards of a mixed set, drawn below the others, unless
 *    `isConceptGroupCollapsed`.
 */
export function getSectionDrawState(setId, filters, collapsedSectionIds) {
  const conceptFilters = filters.filter(isConceptFilter);
  const isMixed = conceptFilters.length > 0 && conceptFilters.length < filters.length;
  return {
    isSetCollapsed: collapsedSectionIds.has(setId),
    isConceptGroupCollapsed: collapsedSectionIds.has(getConceptGroupId(setId)),
    mainFilters: isMixed ? filters.filter((filter) => !isConceptFilter(filter)) : filters,
    conceptFilters: isMixed ? conceptFilters : [],
  };
}
