import {
  DEMOGRAPHIC_FIELD_EXPLANATIONS,
  DISABLED_FILTER_ROW_EXPLANATION,
  UNIT_OF_ANALYSIS_DESCRIPTION,
  describeBelowLevel,
  describeBelowLevelHeading,
  describeCancerCount,
  describeCardKind,
  describeCardTotal,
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

  it("does not call the patients of the Not documented row patients with a value", () => {
    expect(describeFilterRowCount("Not documented", 107, undefined, undefined, true)).toBe(
      "Not documented: 107 patients with no value documented."
    );
    expect(describeFilterRowCount("Not documented", 107, 50, undefined, true)).toBe(
      "Not documented: 50 of the 107 patients with no value documented are in the current selection."
    );
    // The row decides, even if every patient seems to have a value.
    const explain = (total) =>
      describeCardTotal({ total, patientCount: 5, patientsWithValue: 5, notDocumentedCount: "1 of 2" });
    expect(explain(9)).toBe("1 of 2 not documented, some have more than one");
    expect(explain(5)).toBe("1 of 2 not documented");
  });

  it("explains a card's total only when it is not the number of patients", () => {
    const explain = (total, patientsWithValue) => describeCardTotal({ total, patientCount: 400, patientsWithValue });
    expect(explain(400, 400)).toBeNull();
    expect(explain(300, 300)).toBe("Some patients have none");
    expect(explain(450, 400)).toBe("Some patients have more than one");
    expect(explain(450, 380)).toBe("Some have none, some more than one");
    // A total that happens to equal the patient count can still hide both.
    expect(explain(400, 350)).toBe("Some have none, some more than one");
  });

  it("goes by the total alone until the patients with a value are known", () => {
    expect(describeCardTotal({ total: 300, patientCount: 400 })).toBe("Some patients have none");
    expect(describeCardTotal({ total: 450, patientCount: 400 })).toBe("Some patients have more than one");
    expect(describeCardTotal({ total: 400, patientCount: 400 })).toBeNull();
    expect(describeCardTotal({ total: 400, patientCount: null })).toBeNull();
  });

  it("says whether a card shows attributes, concepts or both", () => {
    expect(describeCardKind({ filterType: "attributes", level: "cancer" })).toBe(
      "Attribute: a value DeepPhe gave to a patient's cancer."
    );
    expect(describeCardKind({ filterType: "attributes", level: "tumor" })).toBe(
      "Attribute: a value DeepPhe gave to one of a patient's tumors."
    );
    // An older API does not say which of the two has the value.
    expect(describeCardKind({ filterType: "attributes" })).toBe(
      "Attribute: a value DeepPhe gave to a patient's cancer or tumor."
    );
    expect(describeCardKind({ filterType: "concepts" })).toMatch(/^Concept \(C\): a term DeepPhe found/);
    expect(describeCardKind({ filterType: "concepts", combinesSources: true })).toMatch(/^Attribute and concept: /);
    expect(describeCardKind({ filterType: "omop", combinesSources: true })).toMatch(/^OMOP and concept: /);
    expect(describeCardKind({ filterType: "omop" })).toBeNull();
  });

  it("describes the unit of analysis", () => {
    expect(UNIT_OF_ANALYSIS_DESCRIPTION).toBe(
      "Each patient is counted once per filter value, however many times the value appears in their records."
    );
  });

  it("pluralizes the panel badges", () => {
    expect(describeCancerCount(1)).toContain("1 separate cancer for");
    expect(describeCancerCount(3)).toContain("3 separate cancers for");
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

describe("describeBelowLevel", () => {
  const describeFindings = (count, total, extra) =>
    describeBelowLevel({ count, total, level: 85, noun: "finding", ...extra });

  it("gives the count, the total and whether they are on the page", () => {
    expect(describeFindings(3, 12)).toBe("3 of 12 findings are below 85% confidence and hidden.");
    expect(describeFindings(1, 12, { isShown: true })).toBe("1 of 12 findings is below 85% confidence and shown.");
  });

  it("says when every one is below", () => {
    expect(describeFindings(12, 12)).toBe("All 12 findings are below 85% confidence and hidden.");
    expect(describeFindings(1, 1)).toBe("The only finding is below 85% confidence and hidden.");
  });

  it("heads the list of shown ones", () => {
    expect(describeBelowLevelHeading(4, 85)).toBe("Below 85% confidence (4)");
  });
});
