// DeepPhe gives an attribute value to a cancer or to one of its tumors, and the two can differ. The
// data API says which in each attribute row's `level`. The filter page draws one card per attribute and
// level, so the key of an attribute card is the attribute's DeepPhe name plus its level. Rows without a
// level (an API or database from before it was kept) stay on one card, keyed by the name alone.

const LEVEL_LABELS = Object.freeze({ cancer: "Cancer", tumor: "Tumor" });
// Cancer cards come before tumor cards.
export const ATTRIBUTE_LEVELS = Object.freeze(Object.keys(LEVEL_LABELS));

const LEVEL_KEY_PATTERN = /^(.+)@(cancer|tumor)$/;

/**
 * @param {string} className DeepPhe's attribute name
 * @param {string} [level] "cancer" or "tumor"
 * @returns {string} the attribute's card key
 */
export function toAttributeClassKey(className, level) {
  const name = String(className || "").trim();
  return name && ATTRIBUTE_LEVELS.includes(level) ? `${name}@${level}` : name;
}

/**
 * @param {string} classKey a card key from toAttributeClassKey, or a plain attribute name
 * @returns {{ className: string, level: string }} level is "" when the key has none
 */
export function parseAttributeClassKey(classKey) {
  const key = String(classKey || "").trim();
  const match = key.match(LEVEL_KEY_PATTERN);
  return match ? { className: match[1], level: match[2] } : { className: key, level: "" };
}

/** " (Cancer)" or " (Tumor)" for a card key with a level, else "". */
export function getAttributeLevelSuffix(classKey) {
  const { level } = parseAttributeClassKey(classKey);
  return level ? ` (${LEVEL_LABELS[level]})` : "";
}

/** DeepPhe's attribute name followed by the level, such as "Grade (Tumor)". */
export function formatAttributeClassKey(classKey) {
  return `${parseAttributeClassKey(classKey).className}${getAttributeLevelSuffix(classKey)}`;
}
