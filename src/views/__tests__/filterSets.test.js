import { HIDDEN_FILTER_CONCEPT_TYPES } from "../../constants/hiddenFilterConcepts";
import {
  FILTER_ENTRY_BY_TYPE_CLASS,
  FILTER_SETS,
  getFilterSetsForType,
  getOrderedClassesByType,
  resolveFilterSetsForAttributesAndConcepts,
  resolveFilterSetsWithExtras,
} from "../filterSets";

describe("filterSets", () => {
  it("returns configured ordered classes by type", () => {
    expect(getOrderedClassesByType("omop")).toEqual([
      "AGE_AT_DX",
      "RACE",
      "ETHNICITY",
      "GENDER",
      "CANCER",
    ]);

    expect(getOrderedClassesByType("attributes")).toEqual([
      "Location",
      "Topography, major",
      "Topography, minor",
      "Histology",
      "Laterality",
      "Quadrant",
      "Clockface",
      "Tissue",
      "Stage",
      "T Stage",
      "N Stage",
      "M Stage",
      "Behavior",
      "Lymph Involvement",
      "Metastatic Site",
      "Grade",
      "Grade_Numeric",
      "Grade_Differentiated",
      "Grade_Tiered",
      "Grade_Gleason",
      "Course",
      "Comorbidities",
      "Performance Status",
      "HER2/Neu Status",
      "HER2 IHC Score",
      "Estrogen Receptor Status",
      "Progesterone Receptor Status",
      "Receptor Status",
      "Microsatellite Stable",
      "Breast Cancer Type 1 Susceptibility Protein",
      "Breast Cancer Type 2 Susceptibility Protein",
      "Genes",
      "Treatments",
      "Procedures",
      "Diagnostic Procedures",
      "Diagnostic Procedure",
      "Therapeutic Procedures/Surgery",
      "Therapeutic Procedures",
      "Surgery",
      "Test Results",
    ]);
  });

  it("resolves configured sets and appends uncategorized API classes", () => {
    const resolvedSets = resolveFilterSetsWithExtras(
      ["Behavior", "T Stage", "Grade_Numeric", "Novel Class"],
      "attributes"
    );

    expect(resolvedSets.map((set) => set.label)).toEqual([
      "Staging and Disease Extent",
      "Pathology and Grade",
      "Uncategorized",
    ]);
    expect(resolvedSets[0].filters.map((filter) => filter.key)).toEqual(["T Stage", "Behavior"]);
    expect(resolvedSets[1].filters.map((filter) => filter.key)).toEqual(["Grade_Numeric"]);
    expect(resolvedSets[2].filters.map((filter) => filter.key)).toEqual(["Novel Class"]);
  });

  it("matches configured classes by normalized key and preserves API class strings", () => {
    const resolvedSets = resolveFilterSetsWithExtras(["grade numeric", "n stage"], "attributes");

    expect(resolvedSets.map((set) => set.label)).toEqual([
      "Staging and Disease Extent",
      "Pathology and Grade",
    ]);
    expect(resolvedSets[0].filters.map((filter) => filter.key)).toEqual(["n stage"]);
    expect(resolvedSets[1].filters.map((filter) => filter.key)).toEqual(["grade numeric"]);
  });

  it("matches topography classes, which have a comma in their name", () => {
    const resolvedSets = resolveFilterSetsWithExtras(["Topography, minor", "Topography, major"], "attributes");

    expect(resolvedSets.map((set) => set.label)).toEqual(["Cancer Major Attributes"]);
    expect(resolvedSets[0].filters.map((filter) => filter.key)).toEqual(["Topography, major", "Topography, minor"]);
  });

  it("leaves out the hidden concept types, but not the attributes of the same name", () => {
    const resolvedSets = resolveFilterSetsForAttributesAndConcepts({
      attributes: ["Tissue", "Behavior"],
      concepts: [...HIDDEN_FILTER_CONCEPT_TYPES, "body part", "Finding", "Novel Type"],
    });

    expect(
      resolvedSets.map((set) => [set.label, set.filters.map((filter) => `${filter.type}:${filter.key}`)])
    ).toEqual([
      ["Tumor Attributes", ["attributes:Tissue"]],
      ["Staging and Disease Extent", ["attributes:Behavior"]],
      ["Possible Comorbidities", ["concepts:Finding"]],
      ["Uncategorized Concepts", ["concepts:Novel Type"]],
    ]);
  });

  it("puts Possible Comorbidities last of the named sections", () => {
    expect(FILTER_SETS.map((set) => set.label)).toEqual([
      "Demographics",
      "Cancer Major Attributes",
      "Tumor Attributes",
      "Staging and Disease Extent",
      "Pathology and Grade",
      "Clinical Status",
      "Biomarkers",
      "Treatments and Interventions",
      "Possible Comorbidities",
    ]);
  });

  it("provides a flat lookup map keyed by type:class", () => {
    expect(FILTER_ENTRY_BY_TYPE_CLASS.get("omop:AGE_AT_DX")).toMatchObject({
      type: "omop",
      key: "AGE_AT_DX",
      specialBehavior: "ageDecile",
      enabled: true,
    });
    expect(FILTER_ENTRY_BY_TYPE_CLASS.get("attributes:T Stage")).toMatchObject({
      type: "attributes",
      key: "T Stage",
      hasRollup: true,
      enabled: true,
    });
    expect(FILTER_ENTRY_BY_TYPE_CLASS.get("attributes:Lymph Involvement")).toMatchObject({
      type: "attributes",
      key: "Lymph Involvement",
      enabled: true,
    });
    expect(
      FILTER_ENTRY_BY_TYPE_CLASS.get("attributes:Lymph Involvement").maxHeightPx
    ).toBeUndefined();
  });

  it("uses the shared card-height policy for configured and extra filters", () => {
    const resolvedSets = resolveFilterSetsWithExtras(
      ["lymph involvement", "novel class"],
      "attributes"
    );

    expect(resolvedSets.map((set) => set.label)).toEqual(["Staging and Disease Extent", "Uncategorized"]);
    expect(resolvedSets[0].filters[0]).toMatchObject({
      key: "lymph involvement",
    });
    expect(resolvedSets[0].filters[0].maxHeightPx).toBeUndefined();
    expect(resolvedSets[1].filters[0].maxHeightPx).toBeUndefined();
  });

  it("returns only sets for the requested type", () => {
    const omopSets = getFilterSetsForType("omop");
    const attributeSets = getFilterSetsForType("attributes");

    expect(omopSets.every((set) => set.filters.every((filter) => filter.type === "omop"))).toBe(
      true
    );
    expect(
      attributeSets.every((set) => set.filters.every((filter) => filter.type === "attributes"))
    ).toBe(true);
  });

  it("preserves configured row grouping metadata", () => {
    const omopSets = getFilterSetsForType("omop");
    const demographicsSet = omopSets.find((set) => set.id === "demographics");
    const cancerTypeSet = omopSets.find((set) => set.id === "cancer-type");
    const attributeSets = getFilterSetsForType("attributes");
    const clinicalStatusSet = attributeSets.find(
      (set) => set.id === "clinical-status"
    );

    expect(demographicsSet?.row).toBe("cohort-overview");
    expect(cancerTypeSet?.row).toBe("cohort-overview");
    expect(clinicalStatusSet?.row).toBe("clinical-treatment");
  });
});
