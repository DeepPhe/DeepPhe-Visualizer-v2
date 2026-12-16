import {
  fetchAttributesClasses,
  fetchAttributesInstances,
  fetchAttributesSummary,
  fetchDeepPheFilterCountBatch,
} from "../clients/deepphe-data-api";

export async function getClasses() {
  return fetchAttributesClasses();
}

export async function getInstances(groupname, options = {}) {
  return fetchAttributesInstances({ groupname, ...options });
}

export async function getSummary(options = {}) {
  return fetchAttributesSummary(options);
}

/**
 * Distinct patient totals for rolled-up attribute parents, from the filter count endpoint: each
 * parent is counted with the filter that selecting it sends (all of its child values), so a patient
 * with two of the children counts once and the total equals the parent's selection count.
 * @param {Array<{className: string, parentKey: string, instances: string[]}>} parents
 * @returns {Promise<Record<string, Record<string, number>>>} className -> parentKey -> count
 */
export async function getRollupParentTotals(parents = []) {
  if (!Array.isArray(parents) || parents.length === 0) {
    return {};
  }

  const results = await fetchDeepPheFilterCountBatch(
    parents.map(({ className, instances }) => ({
      filters: [{ type: "attributes", class: className, instances }],
    }))
  );

  const totalsByClass = {};
  parents.forEach(({ className, parentKey }, index) => {
    const count = Number(results?.[index]?.count);
    if (!Number.isFinite(count)) {
      return;
    }
    totalsByClass[className] = totalsByClass[className] || {};
    totalsByClass[className][parentKey] = Math.max(0, Math.round(count));
  });
  return totalsByClass;
}
