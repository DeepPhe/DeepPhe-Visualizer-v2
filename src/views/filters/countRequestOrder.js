// How many rows from the top of an on-screen card are asked for before the rest of that card.
export const FIRST_ROWS_PER_VISIBLE_CARD = 40;

/**
 * The keys (`type:className`) of the cards that intersect the viewport, from the card DOM nodes the
 * page already keeps by key. Layout is read only here and only to choose an order, so a wrong or
 * empty answer just means requests go out in their natural order.
 */
export function getOnScreenCardKeys(cardNodesByKey, viewportHeight) {
  const visibleKeys = new Set();
  const height =
    Number.isFinite(viewportHeight) && viewportHeight > 0
      ? viewportHeight
      : typeof window !== "undefined"
        ? window.innerHeight || 0
        : 0;
  if (!cardNodesByKey || height <= 0) {
    return visibleKeys;
  }
  Object.entries(cardNodesByKey).forEach(([key, node]) => {
    const rect = typeof node?.getBoundingClientRect === "function" ? node.getBoundingClientRect() : null;
    if (rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < height) {
      visibleKeys.add(key);
    }
  });
  return visibleKeys;
}

/**
 * Sorts count requests in place so the rows the user can see are asked for first:
 *   0  the first rows of each on-screen card
 *   1  the other rows of the on-screen cards
 *   2  every other card
 * Within a tier the original order is kept (the sort is stable), and nothing is added or dropped.
 * Each item is `{ request: { cardKey, rowIndex } }`.
 */
export function orderCountRequestsForDisplay(items, onScreenCardKeys) {
  if (!Array.isArray(items) || !onScreenCardKeys || onScreenCardKeys.size === 0) {
    return items;
  }
  const tierOf = ({ request }) => {
    if (!onScreenCardKeys.has(request?.cardKey)) {
      return 2;
    }
    return Number(request.rowIndex) < FIRST_ROWS_PER_VISIBLE_CARD ? 0 : 1;
  };
  const tiers = items.map((item, position) => ({ item, position, tier: tierOf(item) }));
  tiers.sort((a, b) => a.tier - b.tier || a.position - b.position);
  tiers.forEach(({ item }, index) => {
    items[index] = item;
  });
  return items;
}
