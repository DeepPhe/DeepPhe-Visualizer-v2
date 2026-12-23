import { getRollupParentTotals, getSummary } from "../attributes";
import { fetchAttributesSummary, fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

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

describe("getSummary", () => {
  it("makes one class per level, cancer first, each with its own level's counts", async () => {
    const counts = { value_num_patients: 117, value_text_num_patients: 117 };
    fetchAttributesSummary.mockResolvedValue({
      classes: ["Grade", "T Stage"],
      instancesByClass: {
        Grade: [
          { ...counts, level: "tumor", classUri: "Grade1", level_value_num_patients: 64, level_value_text_num_patients: 60 },
          { ...counts, level: "cancer", classUri: "Grade1", level_value_num_patients: 115, level_value_text_num_patients: 111 },
        ],
        "T Stage": [{ level: "cancer", classUri: "T1StageFinding", num_patients: 9 }],
      },
      timing: { totalMs: 1 },
    });

    const summary = await getSummary({ includePatientIds: false });

    expect(fetchAttributesSummary).toHaveBeenCalledWith({ includePatientIds: false });
    expect(summary.classes).toEqual(["Grade@cancer", "Grade@tumor", "T Stage@cancer"]);
    expect(summary.instancesByClass["Grade@cancer"]).toEqual([
      expect.objectContaining({ classUri: "Grade1", value_num_patients: 115, value_text_num_patients: 111 }),
    ]);
    expect(summary.instancesByClass["Grade@tumor"]).toEqual([
      expect.objectContaining({ classUri: "Grade1", value_num_patients: 64, value_text_num_patients: 60 }),
    ]);
    expect(summary.timing).toEqual({ totalMs: 1 });
  });

  it("never shows a both-levels count on a card for one level", async () => {
    fetchAttributesSummary.mockResolvedValue({
      classes: ["Grade"],
      instancesByClass: { Grade: [{ level: "cancer", classUri: "Grade1", num_patients: 5, value_num_patients: 9 }] },
    });
    const { instancesByClass } = await getSummary();
    expect(instancesByClass["Grade@cancer"]).toEqual([{ level: "cancer", classUri: "Grade1", num_patients: 5 }]);
  });

  it("leaves an API without levels as it was", async () => {
    const summary = {
      classes: ["Grade", "Empty"],
      instancesByClass: { Grade: [{ classUri: "Grade1", num_patients: 5, value_num_patients: 9 }], Empty: [] },
    };
    fetchAttributesSummary.mockResolvedValue(summary);
    await expect(getSummary()).resolves.toEqual(summary);
  });
});
