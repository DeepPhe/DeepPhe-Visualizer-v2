import {
  FIRST_ROWS_PER_VISIBLE_CARD,
  getOnScreenCardKeys,
  orderCountRequestsForDisplay,
} from "../countRequestOrder";

const item = (cardKey, rowIndex) => ({ request: { cardKey, rowIndex } });
const node = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom, width: 100, height: bottom - top }) });

describe("getOnScreenCardKeys", () => {
  it("returns the cards that intersect the viewport", () => {
    const keys = getOnScreenCardKeys(
      { "omop:A": node(0, 300), "omop:B": node(790, 1200), "omop:C": node(900, 1200), "omop:D": node(-400, -10) },
      800
    );
    expect([...keys].sort()).toEqual(["omop:A", "omop:B"]);
  });

  it("ignores cards with no size and tolerates missing nodes", () => {
    const empty = { getBoundingClientRect: () => ({ top: 0, bottom: 0, width: 0, height: 0 }) };
    expect(getOnScreenCardKeys({ a: empty, b: null }, 800).size).toBe(0);
    expect(getOnScreenCardKeys(null, 800).size).toBe(0);
  });
});

describe("orderCountRequestsForDisplay", () => {
  it("asks for the top rows of on-screen cards, then their other rows, then the rest", () => {
    const items = [
      item("omop:Hidden", 0),
      item("omop:Seen", FIRST_ROWS_PER_VISIBLE_CARD),
      item("omop:Seen", 0),
      item("omop:Hidden", 1),
      item("omop:Seen", 1),
    ];
    const ordered = orderCountRequestsForDisplay(items, new Set(["omop:Seen"]));
    expect(ordered.map(({ request }) => `${request.cardKey}#${request.rowIndex}`)).toEqual([
      "omop:Seen#0",
      "omop:Seen#1",
      `omop:Seen#${FIRST_ROWS_PER_VISIBLE_CARD}`,
      "omop:Hidden#0",
      "omop:Hidden#1",
    ]);
  });

  it("keeps the original order within a tier and drops nothing", () => {
    const items = Array.from({ length: 200 }, (_, index) => item(index % 2 ? "omop:Seen" : "omop:Hidden", index));
    const before = [...items];
    orderCountRequestsForDisplay(items, new Set(["omop:Seen"]));
    expect(items).toHaveLength(200);
    expect(new Set(items)).toEqual(new Set(before));
    const seen = items.filter(({ request }) => request.cardKey === "omop:Seen").map(({ request }) => request.rowIndex);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it("leaves the order alone when nothing is on screen", () => {
    const items = [item("a", 3), item("b", 1)];
    const copy = [...items];
    orderCountRequestsForDisplay(items, new Set());
    expect(items).toEqual(copy);
  });
});
