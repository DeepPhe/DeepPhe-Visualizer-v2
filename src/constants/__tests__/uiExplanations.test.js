import {
  DEMOGRAPHIC_FIELD_EXPLANATIONS,
  describeCancerCount,
  describeDifferingCount,
  describeDocumentCount,
  describeFilterRowCount,
} from "../uiExplanations";

describe("uiExplanations", () => {
  it("explains a filter row's count before and after a filter is active", () => {
    expect(describeFilterRowCount("Left", 238)).toBe("Left: 238 patients with this value.");
    expect(describeFilterRowCount("Left", 238, 237)).toBe(
      "Left: 237 of the 238 patients with this value match the current filters."
    );
    expect(describeFilterRowCount("Breast", 500, 500)).toBe(
      "Breast: 500 patients with this value, all of whom match the current filters."
    );
    expect(describeFilterRowCount("Rare", 1)).toBe("Rare: 1 patient with this value.");
  });

  it("pluralizes the panel badges", () => {
    expect(describeCancerCount(1)).toContain("1 separate cancer for");
    expect(describeCancerCount(3)).toContain("3 separate cancers for");
    expect(describeDifferingCount(4)).toContain('4 rows tagged "differs"');
    expect(describeDocumentCount(10)).toContain("10 documents for this patient");
  });

  it("says where each demographics field comes from", () => {
    expect(DEMOGRAPHIC_FIELD_EXPLANATIONS["First Encounter"]).toContain("earliest document");
    expect(DEMOGRAPHIC_FIELD_EXPLANATIONS["Age at Dx"]).toContain("not computed");
  });
});
