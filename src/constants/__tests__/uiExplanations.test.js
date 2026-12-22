import {
  DEMOGRAPHIC_FIELD_EXPLANATIONS,
  DISABLED_FILTER_ROW_EXPLANATION,
  UNIT_OF_ANALYSIS_DESCRIPTION,
  describeCancerCount,
  describeDifferingCount,
  describeDocumentCount,
  describeFilterRowCount,
  describeRelationBars,
} from "../uiExplanations";

describe("uiExplanations", () => {
  it("explains a filter row's count before and after a filter is active", () => {
    expect(describeFilterRowCount("Left", 238)).toBe("Left: 238 patients with this value.");
    expect(describeFilterRowCount("Left", 238, 18)).toBe(
      "Left: 18 of the 238 patients with this value are in the current selection."
    );
    expect(describeFilterRowCount("Breast", 500, 500)).toBe(
      "Breast: 500 patients with this value, all of whom are in the current selection."
    );
    expect(describeFilterRowCount("Rare", 1)).toBe("Rare: 1 patient with this value.");
    expect(describeFilterRowCount("Rare", 1, 0)).toBe(
      "Rare: 0 of the 1 patient with this value is in the current selection."
    );
    expect(describeFilterRowCount("Rare", 1, 1)).toBe(
      "Rare: 1 patient with this value, who is in the current selection."
    );
  });

  it("says how many patients selecting an unselected row would add", () => {
    expect(describeFilterRowCount("Hormone Therapy", 333, 18, 80)).toBe(
      "Hormone Therapy: 18 of the 333 patients with this value are in the current selection. Also selecting it would add 62 patients."
    );
    expect(describeFilterRowCount("Rare", 5, 0, 1)).toContain("Also selecting it would add 1 patient.");
    // Nothing to add, or no available count: no extra sentence.
    expect(describeFilterRowCount("Left", 238, 18, 18)).not.toContain("Also selecting");
    expect(describeFilterRowCount("Left", 238, 18)).not.toContain("Also selecting");
    expect(DISABLED_FILTER_ROW_EXPLANATION).toBe("Unavailable: no patients with this value match the other filters.");
  });

  it("describes the unit of analysis", () => {
    expect(UNIT_OF_ANALYSIS_DESCRIPTION).toBe(
      "Each patient is counted once per filter value, however many times the value appears in their records."
    );
  });

  it("pluralizes the panel badges", () => {
    expect(describeCancerCount(1)).toContain("1 separate cancer for");
    expect(describeCancerCount(3)).toContain("3 separate cancers for");
    expect(describeDifferingCount(4)).toContain("4 attributes where the cancers");
    expect(describeDocumentCount(10)).toContain("10 documents for this patient");
  });

  it("says where each demographics field comes from", () => {
    expect(DEMOGRAPHIC_FIELD_EXPLANATIONS["First Encounter"]).toContain("earliest document");
    expect(DEMOGRAPHIC_FIELD_EXPLANATIONS["Age at Dx"]).toContain("not computed");
  });
});

describe("describeRelationBars", () => {
  it("says plainly when relations share bars", () => {
    expect(describeRelationBars(56, 34)).toBe(
      "56 relations on 34 bars: relations in the same row with the same start and end dates share a bar"
    );
    expect(describeRelationBars(3, 3)).toBe("3 relations, one bar each");
    expect(describeRelationBars(1, 1)).toBe("1 relation, one bar each");
  });

  it("gives the patient's total when the list is narrowed", () => {
    expect(describeRelationBars(1, 1, 3)).toBe("1 of 3 relations, one bar each");
  });
});
