import { fetchDeepPheFilterCountBatch } from "../clients/deepphe-data-api";
import { getFilterClassKey, resolveRequestFilters } from "../views/filters/filterRequest";
import { getMergedSourcesByCardKey } from "../views/filters/mergedCards";
import { getSourcesKey } from "../views/filters/notDocumented";

/**
 * How many patients have at least one of a filter card's values, for each card. A patient with two of
 * the values counts once, so this can be less than the sum of the card's counts.
 * @param {Array<{ cardKey: string, filter: { type: string, class: string, instances: string[] } }>} cards
 * @returns {Promise<Record<string, number>>} cardKey -> count; a card without a usable answer is left out
 */
export async function getPatientsWithValueByCard(cards) {
  const results = await fetchDeepPheFilterCountBatch(
    cards.map(({ filter }) => ({ filters: [filter], includePatientIds: false }))
  );
  const countByCard = {};
  cards.forEach(({ cardKey }, index) => {
    const rawCount = results?.[index]?.count;
    const count = Number(rawCount);
    if (rawCount !== undefined && rawCount !== null && Number.isFinite(count) && count >= 0) {
      countByCard[cardKey] = Math.round(count);
    }
  });
  return countByCard;
}

/**
 * How many patients have each value of the combined cards, in any of the card's sources. A card whose
 * rows keep their source needs no counts, but is asked about once, to know that the API can answer for
 * a selection over both.
 * @param {Array} plan from planMergedCards
 * @returns {Promise<Record<string, Record<string, number>>>} card key -> value -> count
 * @throws when the API cannot count over several classes, or any count is missing: a card must not
 *   list a value with a wrong count
 */
export async function getMergedCardCounts(plan) {
  const mergedSourcesByCardKey = getMergedSourcesByCardKey(plan);
  const questions = plan.flatMap((card) =>
    (card.marksSource ? [card.values] : card.values.map((value) => [value])).map((instances) => ({
      cardKey: getFilterClassKey(card.type, card.className),
      value: card.marksSource ? null : instances[0],
      filter: { type: card.type, class: card.className, instances },
    }))
  );
  const results = await fetchDeepPheFilterCountBatch(
    questions.map(({ filter }) => ({
      filters: resolveRequestFilters({ filters: [filter], mergedSourcesByCardKey }),
      includePatientIds: false,
    }))
  );
  const countsByCardKey = {};
  questions.forEach(({ cardKey, value }, index) => {
    const result = results[index];
    if (result?.error || !Number.isInteger(result?.count)) {
      throw new Error(result?.error || `No count for ${cardKey}`);
    }
    if (value !== null) {
      countsByCardKey[cardKey] = { ...countsByCardKey[cardKey], [value]: result.count };
    }
  });
  return countsByCardKey;
}

/**
 * How many patients have no value in any of the classes, for each set of classes.
 * @param {Array<Array<{ type: string, className: string }>>} questions from getNotDocumentedQuestions
 * @returns {Promise<Record<string, number>>} getSourcesKey -> count
 * @throws when the API cannot count them, or any count is missing: no card may show a wrong count
 */
export async function getNotDocumentedCounts(questions) {
  const results = await fetchDeepPheFilterCountBatch(
    questions.map((sources) => ({
      filters: [{ noneOf: sources.map(({ type, className }) => ({ type, class: className })) }],
      includePatientIds: false,
    }))
  );
  return Object.fromEntries(
    questions.map((sources, index) => {
      const result = results[index];
      if (result?.error || !Number.isInteger(result?.count)) {
        throw new Error(result?.error || `No count for ${getSourcesKey(sources)}`);
      }
      return [getSourcesKey(sources), result.count];
    })
  );
}
