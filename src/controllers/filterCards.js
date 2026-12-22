import { fetchDeepPheFilterCountBatch } from "../clients/deepphe-data-api";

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
