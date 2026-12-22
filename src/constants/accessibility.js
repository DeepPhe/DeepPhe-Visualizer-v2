import { WCAG_AUDIT_DATE, countWcagResults } from "./wcagAudit";

const { total, met, notMet, notApplicable } = countWcagResults();

// What the app says about its own accessibility, shown in the Accessibility menu
// and on the Accessibility Statement. Keep it to what has actually been checked:
// the W3C conformance logo claims full conformance, so it stays out until every
// criterion is met, screen reader checks included.
export const ACCESSIBILITY_CONFORMANCE = {
  target: "WCAG 2.2 Level AA",
  status: "Partially conformant",
  review: `Audited ${WCAG_AUDIT_DATE}. Of ${total} criteria, ${met} are met, ${notMet} are not, and ${notApplicable} do not apply. Not yet tested with a screen reader.`,
};

export const ACCESSIBILITY_STATEMENT_ROUTE = "/accessibility";

// Public, so only offer it where isRealDataDeployment() is false.
export const ACCESSIBILITY_ISSUES_URL = "https://github.com/DeepPhe/DeepPhe-Visualizer-v2/issues/new";
