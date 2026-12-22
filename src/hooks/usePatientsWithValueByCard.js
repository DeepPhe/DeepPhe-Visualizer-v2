import { useEffect, useMemo, useRef, useState } from "react";
import { getPatientsWithValueByCard } from "../controllers/filterCards";

/**
 * Loads how many patients have at least one value of each filter card. The cards use it to say why
 * their total is not the number of patients. Until it arrives, or if the request fails, a card goes
 * by its total alone (see describeCardTotal).
 *
 * Pass only the cards that are drawn. An answer is kept, so opening a section asks for its own cards
 * and leaves the others as they are.
 * @param {Array<{ cardKey: string, filter: object }>} cards
 * @param {boolean} isEnabled false while the page still waits for counts the user can see
 * @returns {Record<string, number>} cardKey -> count
 */
export function usePatientsWithValueByCard(cards, isEnabled) {
  // The cards get a new identity on unrelated renders; only a change in what to count matters.
  const cardsSignature = JSON.stringify(cards);
  const [countByRequest, setCountByRequest] = useState({});
  const requestedRef = useRef(new Set());

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    // A card's own key and filter identify its question: { cardKey, filter } as text.
    const missing = JSON.parse(cardsSignature)
      .map((card) => ({ filter: card.filter, cardKey: JSON.stringify(card) }))
      .filter(({ cardKey }) => !requestedRef.current.has(cardKey));
    if (missing.length === 0) {
      return;
    }

    missing.forEach(({ cardKey }) => requestedRef.current.add(cardKey));
    getPatientsWithValueByCard(missing)
      .then((counts) => setCountByRequest((previous) => ({ ...previous, ...counts })))
      .catch((error) => {
        // Not remembered as asked, so the next change of cards tries again.
        missing.forEach(({ cardKey }) => requestedRef.current.delete(cardKey));
        // eslint-disable-next-line no-console
        console.warn("Patients per filter card could not be loaded; explaining totals from their sums.", error);
      });
  }, [cardsSignature, isEnabled]);

  return useMemo(() => {
    const countByCard = {};
    JSON.parse(cardsSignature).forEach((card) => {
      const count = countByRequest[JSON.stringify(card)];
      if (count !== undefined) {
        countByCard[card.cardKey] = count;
      }
    });
    return countByCard;
  }, [cardsSignature, countByRequest]);
}
