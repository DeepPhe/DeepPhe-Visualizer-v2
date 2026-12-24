import { useEffect, useMemo, useState } from "react";
import { getNotDocumentedCounts } from "../controllers/filterCards";
import { getNotDocumentedQuestions } from "../views/filters/notDocumented";

const NO_QUESTIONS = Object.freeze([]);
const NO_COUNTS = Object.freeze({});
// The page holds its cards back while the counts are pending, but no longer than this. The answer takes
// milliseconds; if it is late, the rows are added when it comes.
const PENDING_LIMIT_MS = 2000;

/**
 * How many patients have no value on each filter card, for the cards' "Not documented" rows. Every card
 * is asked about in one request, sent as soon as the data is loaded. With an API that cannot count them
 * (an older one, which answers 400), the counts stay empty and the cards have no such row. The same
 * when the request fails, but then `hasFailed` is set, so the page can say what is missing.
 *
 * Takes the results of useBatchDataLoader, before any cards are combined, and the plan for combining them.
 * @returns {{ countBySources: Record<string, number>, isPending: boolean, hasFailed: boolean }} see getSourcesKey
 */
export function useNotDocumentedCounts({ omopData, attributeData, conceptData }, mergePlan) {
  const canAsk = [omopData, attributeData, conceptData].every((data) => !data.isLoading && !data.errorMessage);
  // The loaders' results are new objects on every render; what they hold is not.
  const { summaryByClass: omop } = omopData;
  const { summaryByClass: attributes } = attributeData;
  const { summaryByClass: concepts } = conceptData;
  const questions = useMemo(
    () => (canAsk ? getNotDocumentedQuestions({ omop, attributes, concepts }, mergePlan) : NO_QUESTIONS),
    [attributes, canAsk, concepts, mergePlan, omop]
  );
  const [lateQuestions, setLateQuestions] = useState(null);
  const [answer, setAnswer] = useState({ questions: NO_QUESTIONS, countBySources: NO_COUNTS, hasFailed: false });

  useEffect(() => {
    if (questions.length === 0) {
      return undefined;
    }
    let isActive = true;
    const limitTimer = setTimeout(() => setLateQuestions(questions), PENDING_LIMIT_MS);
    getNotDocumentedCounts(questions)
      .then((countBySources) => isActive && setAnswer({ questions, countBySources, hasFailed: false }))
      .catch((error) => {
        if (isActive) {
          // eslint-disable-next-line no-console
          console.warn("Patients without a value could not be counted; the cards do not list them.", error);
          setAnswer({ questions, countBySources: NO_COUNTS, hasFailed: error?.status !== 400 });
        }
      })
      .finally(() => clearTimeout(limitTimer));
    return () => {
      isActive = false;
      clearTimeout(limitTimer);
    };
  }, [questions]);

  const isAnswered = questions.length === 0 || answer.questions === questions;
  return {
    countBySources: isAnswered ? answer.countBySources : NO_COUNTS,
    isPending: !isAnswered && lateQuestions !== questions,
    hasFailed: isAnswered && answer.hasFailed,
  };
}
