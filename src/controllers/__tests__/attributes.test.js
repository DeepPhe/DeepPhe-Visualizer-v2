import { getRollupParentTotals } from "../attributes";
import { fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

jest.mock("../../clients/deepphe-data-api", () => ({
  fetchAttributesClasses: jest.fn(),
  fetchAttributesInstances: jest.fn(),
  fetchAttributesSummary: jest.fn(),
  fetchDeepPheFilterCountBatch: jest.fn(),
}));

describe("getRollupParentTotals", () => {
  beforeEach(() => {
    fetchDeepPheFilterCountBatch.mockReset();
  });

  it("counts each parent with the filter that selecting it sends", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: 185 }, { count: 223 }]);

    const totals = await getRollupParentTotals([
      { className: "T Stage", parentKey: "T1", instances: ["T1StageFinding", "PT1aStageFinding"] },
      { className: "N Stage", parentKey: "N0", instances: ["N0StageFinding", "PN0StageFinding"] },
    ]);

    expect(fetchDeepPheFilterCountBatch).toHaveBeenCalledWith([
      { filters: [{ type: "attributes", class: "T Stage", instances: ["T1StageFinding", "PT1aStageFinding"] }] },
      { filters: [{ type: "attributes", class: "N Stage", instances: ["N0StageFinding", "PN0StageFinding"] }] },
    ]);
    expect(totals).toEqual({ "T Stage": { T1: 185 }, "N Stage": { N0: 223 } });
  });

  it("skips results without a count and makes no request for no parents", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{}]);
    await expect(
      getRollupParentTotals([{ className: "Grade", parentKey: "G1", instances: ["a", "b"] }])
    ).resolves.toEqual({});

    fetchDeepPheFilterCountBatch.mockClear();
    await expect(getRollupParentTotals([])).resolves.toEqual({});
    expect(fetchDeepPheFilterCountBatch).not.toHaveBeenCalled();
  });
});
