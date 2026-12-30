import { useEffect, useMemo, useState } from "react";
import { getMergedCardCounts } from "../controllers/filterCards";
import { getMergedSourcesByCardKey, mergeCardData, planMergedCards } from "../views/filters/mergedCards";

const NO_PLAN = Object.freeze([]);
const NO_SOURCES = Object.freeze({});

/**
 * Combines the filter cards that show one thing from two classes (see mergedCards.js).
 *
 * The combined counts come from the API, since a patient can be on both cards. Until they arrive the
 * concepts are reported as still loading, so the page never shows the separate cards first. If the API
 * cannot count over two classes (an older one) or the request fails, the cards stay separate.
 *
 * Takes and returns the results of useBatchDataLoader, plus `mergedSourcesByCardKey` for
 * resolveRequestFilters and `mergePlan`, from planMergedCards.
 */
export function useMergedFilterCards({ omopData, attributeData, conceptData }) {
  const canPlan = [omopData, attributeData, conceptData].every((data) => !data.isLoading && !data.errorMessage);
  // The loaders' results are new objects on every render; what they hold is not. Everything below
  // depends on the contents only, so the page's own memos hold.
  const { classes: omopClasses, summaryByClass: omopSummary } = omopData;
  const { classes: attributeClasses, summaryByClass: attributeSummary } = attributeData;
  const { classes: conceptClasses, summaryByClass: conceptSummary } = conceptData;
  const plan = useMemo(
    () =>
      canPlan ? planMergedCards({ omop: omopSummary, attributes: attributeSummary, concepts: conceptSummary }) : NO_PLAN,
    [attributeSummary, canPlan, conceptSummary, omopSummary]
  );
  // `counts` is null when the cards could not be combined.
  const [answer, setAnswer] = useState({ plan: NO_PLAN, counts: null });

  useEffect(() => {
    if (plan.length === 0) {
      return undefined;
    }
    let isActive = true;
    getMergedCardCounts(plan)
      .then((counts) => isActive && setAnswer({ plan, counts }))
      .catch((error) => {
        if (isActive) {
          // eslint-disable-next-line no-console
          console.warn("Filter cards could not be combined; showing them separately.", error);
          setAnswer({ plan, counts: null });
        }
      });
    return () => {
      isActive = false;
    };
  }, [plan]);

  const isPending = plan.length > 0 && answer.plan !== plan;
  const counts = plan.length > 0 && !isPending ? answer.counts : null;
  const merged = useMemo(
    () =>
      counts && {
        dataByType: mergeCardData(
          {
            omop: { classes: omopClasses, summaryByClass: omopSummary },
            attributes: { classes: attributeClasses, summaryByClass: attributeSummary },
            concepts: { classes: conceptClasses, summaryByClass: conceptSummary },
          },
          plan,
          counts
        ),
        sourcesByCardKey: getMergedSourcesByCardKey(plan),
      },
    [attributeClasses, attributeSummary, conceptClasses, conceptSummary, counts, omopClasses, omopSummary, plan]
  );

  return {
    omopData: { ...omopData, ...merged?.dataByType.omop },
    attributeData: { ...attributeData, ...merged?.dataByType.attributes },
    conceptData: { ...conceptData, ...merged?.dataByType.concepts, isLoading: conceptData.isLoading || isPending },
    mergedSourcesByCardKey: merged?.sourcesByCardKey || NO_SOURCES,
    mergePlan: plan,
  };
}
