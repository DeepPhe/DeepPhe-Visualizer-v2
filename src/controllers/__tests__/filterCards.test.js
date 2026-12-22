import { getPatientsWithValueByCard } from "../filterCards";
import { fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

jest.mock("../../clients/deepphe-data-api", () => ({ fetchDeepPheFilterCountBatch: jest.fn() }));

const card = (cardKey, instances) => ({ cardKey, filter: { type: "attributes", class: cardKey, instances } });

describe("getPatientsWithValueByCard", () => {
  it("asks for one count per card, with all of the card's values in one filter", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: 300 }, { count: 0 }]);
    const cards = [card("Grade", ["G1", "G2"]), card("Stage", ["I"])];
    await expect(getPatientsWithValueByCard(cards)).resolves.toEqual({ Grade: 300, Stage: 0 });
    expect(fetchDeepPheFilterCountBatch).toHaveBeenCalledWith([
      { filters: [cards[0].filter], includePatientIds: false },
      { filters: [cards[1].filter], includePatientIds: false },
    ]);
  });

  it("leaves out a card without a usable count instead of calling it 0", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: null }, {}, { count: "n/a" }]);
    const cards = ["A", "B", "C", "D"].map((key) => card(key, ["x"]));
    await expect(getPatientsWithValueByCard(cards)).resolves.toEqual({});
  });
});
