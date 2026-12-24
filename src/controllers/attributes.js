import {
  fetchAttributesClasses,
  fetchAttributesInstances,
  fetchAttributesSummary,
  fetchDeepPheFilterCountBatch,
} from "../clients/deepphe-data-api";
import { ATTRIBUTE_LEVELS, toAttributeClassKey } from "../utils/attributeLevels";

export async function getClasses() {
  return fetchAttributesClasses();
}

export async function getInstances(groupname, options = {}) {
  return fetchAttributesInstances({ groupname, ...options });
}

// A row's patient counts within its own level replace the counts over both levels, so a card counts
// only the patients that selecting its value returns.
function toLevelRow(row) {
  const levelRow = { ...row };
  [
    ["value_num_patients", "level_value_num_patients"],
    ["value_text_num_patients", "level_value_text_num_patients"],
  ].forEach(([field, levelField]) => {
    if (row[levelField] !== undefined) {
      levelRow[field] = row[levelField];
    } else {
      delete levelRow[field];
    }
  });
  return levelRow;
}

/**
 * Splits each attribute class of a summary into one class per level, cancer first (see
 * utils/attributeLevels). Rows without a level stay together under the attribute's own name.
 * @param {{ classes?: string[], instancesByClass?: Record<string, object[]> }} summary
 */
export function splitSummaryByLevel(summary) {
  if (!Array.isArray(summary?.classes)) {
    return summary;
  }

  const classes = [];
  const instancesByClass = {};
  summary.classes.forEach((rawClassName) => {
    const className = String(rawClassName);
    const rows = Array.isArray(summary.instancesByClass?.[className]) ? summary.instancesByClass[className] : [];
    const withoutLevel = rows.filter((row) => !ATTRIBUTE_LEVELS.includes(row?.level));

    if (withoutLevel.length > 0 || rows.length === 0) {
      classes.push(className);
      instancesByClass[className] = withoutLevel;
    }
    ATTRIBUTE_LEVELS.forEach((level) => {
      const levelRows = rows.filter((row) => row?.level === level);
      if (levelRows.length > 0) {
        const classKey = toAttributeClassKey(className, level);
        classes.push(classKey);
        instancesByClass[classKey] = levelRows.map(toLevelRow);
      }
    });
  });

  return { ...summary, classes, instancesByClass };
}

// Not a DeepPhe attribute: older versions of dphe-data-api made it from the HER2 Test Results values.
// The page leaves it out, because a class it has no section for would get a card under Uncategorized.
// This is the only place that knows the name, and can go once no such API is in use.
const NON_DEEPPHE_CLASS = "HER2 IHC Score";

function dropNonDeepPheClass(summary) {
  if (!Array.isArray(summary?.classes) || !summary.classes.includes(NON_DEEPPHE_CLASS)) {
    return summary;
  }
  const { [NON_DEEPPHE_CLASS]: _dropped, ...instancesByClass } = summary.instancesByClass || {};
  return {
    ...summary,
    classes: summary.classes.filter((className) => className !== NON_DEEPPHE_CLASS),
    instancesByClass,
  };
}

/** The attribute summary with cancer and tumor values as separate classes. */
export async function getSummary(options = {}) {
  return splitSummaryByLevel(dropNonDeepPheClass(await fetchAttributesSummary(options)));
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
