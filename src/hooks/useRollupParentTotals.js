import { useEffect, useMemo, useState } from "react";
import { getRollupParentTotals } from "../controllers/attributes";
import { getRollupParentsNeedingTotals } from "../views/rollup";

const EMPTY_TOTALS = {};

/**
 * Loads the distinct patient total of every rolled-up attribute parent that has more than one child
 * value (see getRollupParentsNeedingTotals). Until they arrive, or if the request fails,
 * buildRolledUpChartData falls back to its own estimate.
 * @param {Record<string, Array<object>>} chartDataByClass attribute chart rows by class
 * @param {string[]} rollupClassNames the attribute classes that roll up
 * @returns {Record<string, Record<string, number>>} className -> parentKey -> count
 */
export function useRollupParentTotals(chartDataByClass, rollupClassNames) {
  const parents = useMemo(
    () =>
      (Array.isArray(rollupClassNames) ? rollupClassNames : []).flatMap((className) =>
        getRollupParentsNeedingTotals(chartDataByClass?.[className] || [], className).map((parent) => ({
          className,
          ...parent,
        }))
      ),
    [chartDataByClass, rollupClassNames]
  );
  // The chart data gets a new identity on unrelated renders; only a change in what to count refetches.
  const parentsSignature = JSON.stringify(parents);
  const [totals, setTotals] = useState({ signature: "", totalsByClass: EMPTY_TOTALS });

  useEffect(() => {
    const requestedParents = JSON.parse(parentsSignature);
    if (requestedParents.length === 0) {
      return undefined;
    }

    let isActive = true;
    getRollupParentTotals(requestedParents)
      .then((totalsByClass) => {
        if (isActive) {
          setTotals({ signature: parentsSignature, totalsByClass });
        }
      })
      .catch((error) => {
        if (isActive) {
          // eslint-disable-next-line no-console
          console.warn("Rolled-up filter totals could not be loaded; showing summed child counts.", error);
        }
      });

    return () => {
      isActive = false;
    };
  }, [parentsSignature]);

  return totals.signature === parentsSignature ? totals.totalsByClass : EMPTY_TOTALS;
}
