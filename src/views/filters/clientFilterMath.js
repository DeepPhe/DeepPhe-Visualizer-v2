import { getFilterClassKey, getFilterParts } from "./filterRequest";
import { ATTRIBUTE_NO_VALUE } from "../../constants/attributeValues";
import { normalizeFilterInstances } from "./filterDefinitions";

// Client-side filter math.
//
// For small cohorts we load the per-instance patient-id breakdown once and
// answer "how many patients match this filter set" with set algebra in the
// browser, instead of asking the server for every row of every card on each
// selection (the per-selection latency the included-counts batch otherwise
// incurs). The math mirrors the server exactly: a filter set matches the
// INTERSECTION across filters (one filter per class) of the UNION within a
// filter's instances — i.e. AND across classes, OR within a class. This is the
// same semantics the server applies to the resolved `{ type, class, instances }`
// filters produced by resolveRequestFilters, so feeding those resolved filters
// in here reproduces the server's count. An `{ anyOf: [filters] }` item, for a card that combines two
// classes, is the union of its filters. A `{ noneOf: [classes] }` item is everyone in the cohort, which
// is every patient of an OMOP class, except the patients with any value in one of the classes.

function normalizeIndexKey(value) {
  return String(value ?? "").trim();
}

/**
 * Build a lookup of patient ids by class instance from per-domain summaries.
 *
 * @param {Array<{ type: string, summaryByClass: Record<string, Array<{ value: string, patientIds?: string[] }>> }>} domains
 * @returns {Map<string, Map<string, Set<string>>>} classKey -> (instanceValue -> patientIds)
 */
export function buildPatientIdIndex(domains = []) {
  const index = new Map();

  (Array.isArray(domains) ? domains : []).forEach((domain) => {
    const type = domain?.type;
    const summaryByClass = domain?.summaryByClass || {};

    Object.entries(summaryByClass).forEach(([className, rows]) => {
      const classKey = getFilterClassKey(type, className);
      let classMap = index.get(classKey);
      if (!classMap) {
        classMap = new Map();
        index.set(classKey, classMap);
      }

      (Array.isArray(rows) ? rows : []).forEach((row) => {
        const instanceKey = normalizeIndexKey(row?.value);
        if (!instanceKey) {
          return;
        }
        const patientIds = Array.isArray(row?.patientIds) ? row.patientIds : [];
        if (patientIds.length === 0) {
          return;
        }
        let instanceSet = classMap.get(instanceKey);
        if (!instanceSet) {
          instanceSet = new Set();
          classMap.set(instanceKey, instanceSet);
        }
        patientIds.forEach((patientId) => {
          const normalizedId = String(patientId ?? "").trim();
          if (normalizedId) {
            instanceSet.add(normalizedId);
          }
        });
      });
    });
  });

  return index;
}

/**
 * Whether the index can answer questions about every class in the given filters.
 * Used to decide if the client-side fast path is safe, or whether the caller
 * must fall back to the server.
 */
export function indexCoversFilters(index, resolvedFilters) {
  if (!(index instanceof Map)) {
    return false;
  }
  return (Array.isArray(resolvedFilters) ? resolvedFilters : [])
    .flatMap(getFilterParts)
    .flatMap((part) => part?.noneOf || [part])
    .every((filter) => index.has(getFilterClassKey(filter?.type, filter?.class)));
}

const isOmopClassKey = (classKey) => classKey.startsWith(getFilterClassKey("omop", ""));

const collectPatientIds = (classMaps) => {
  const patientIds = new Set();
  classMaps.forEach((classMap) =>
    classMap.forEach((instanceSet) => instanceSet.forEach((patientId) => patientIds.add(patientId)))
  );
  return patientIds;
};

/** The patients with no value in any of the classes, or null when the index does not cover them all. */
function computePatientsWithoutValue(classes, index) {
  const classMaps = classes.map(({ type, class: className }) => index.get(getFilterClassKey(type, className)));
  const cohort = collectPatientIds([...index.keys()].filter(isOmopClassKey).map((classKey) => index.get(classKey)));
  if (cohort.size === 0 || classMaps.some((classMap) => !classMap)) {
    return null;
  }
  collectPatientIds(classMaps).forEach((patientId) => cohort.delete(patientId));
  return cohort;
}

/**
 * Compute the set of patient ids matching a resolved filter set: the
 * intersection across filters of the union within each filter's instances.
 *
 * Returns `null` when any filter references a class the index doesn't cover —
 * the caller must then fall back to the server rather than trust a wrong (and
 * possibly empty) result, which would incorrectly disable filter rows.
 *
 * @param {Array<{ type: string, class: string, instances: string[] }>} resolvedFilters
 * @param {Map<string, Map<string, Set<string>>>} index
 * @returns {Set<string> | null}
 */
export function computeFilterPatientSet(resolvedFilters, index) {
  if (!(index instanceof Map)) {
    return null;
  }

  const filters = Array.isArray(resolvedFilters) ? resolvedFilters : [];
  let result = null;

  for (const filter of filters) {
    const unionSet = new Set();
    for (const part of getFilterParts(filter)) {
      if (part?.noneOf) {
        const withoutValue = computePatientsWithoutValue(part.noneOf, index);
        if (withoutValue === null) {
          return null;
        }
        withoutValue.forEach((patientId) => unionSet.add(patientId));
        continue;
      }
      const classMap = index.get(getFilterClassKey(part?.type, part?.class));
      if (!classMap) {
        return null;
      }
      normalizeFilterInstances(part?.instances).forEach((instance) => {
        // Summary rows key the "No value" bar by its sentinel; resolved filters carry it as "".
        const instanceSet = classMap.get(instance === "" ? ATTRIBUTE_NO_VALUE : normalizeIndexKey(instance));
        if (instanceSet) {
          instanceSet.forEach((patientId) => unionSet.add(patientId));
        }
      });
    }

    if (result === null) {
      result = unionSet;
    } else {
      // Intersect, iterating the smaller set for speed.
      const [smaller, larger] = result.size <= unionSet.size ? [result, unionSet] : [unionSet, result];
      const intersection = new Set();
      smaller.forEach((patientId) => {
        if (larger.has(patientId)) {
          intersection.add(patientId);
        }
      });
      result = intersection;
    }

    if (result.size === 0) {
      break;
    }
  }

  return result || new Set();
}
