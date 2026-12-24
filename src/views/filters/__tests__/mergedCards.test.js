import { getMergedSourcesByCardKey, mergeCardData, planMergedCards, selectCancerSourceRows } from "../mergedCards";
import { resolveRequestFilters } from "../filterRequest";
import { buildPatientIdIndex, computeFilterPatientSet, indexCoversFilters } from "../clientFilterMath";
import { toChartData } from "../filterDefinitions";

const rows = (...pairs) => pairs.map(([value, count, patientIds]) => ({ value, count, ...(patientIds ? { patientIds } : {}) }));
const summaryByType = {
  omop: { CANCER: rows(["B", 4]), RACE: rows(["White", 4]) },
  attributes: {
    "Course@cancer": rows(["Remission", 2]),
    "Course@tumor": rows(["Relapse", 1]),
    Grade: rows(["G1", 1]),
  },
  concepts: {
    "Clinical Course of Disease": rows(["Remission", 3], ["Sequela", 1]),
    Neoplasm: rows(["DuctalCarcinoma", 2]),
  },
};
const plan = planMergedCards(summaryByType);
const mergedSourcesByCardKey = getMergedSourcesByCardKey(plan);
const resolve = (type, className, instances) =>
  resolveRequestFilters({ filters: [{ type, class: className, instances }], mergedSourcesByCardKey })[0];

describe("planMergedCards", () => {
  it("combines the cards that have rows in every source, with each level of an attribute", () => {
    expect(plan.map(({ type, className, values }) => [type, className, values])).toEqual([
      ["concepts", "Clinical Course of Disease", ["Remission", "Sequela", "Relapse"]],
      ["omop", "CANCER", ["B", "nlp:DuctalCarcinoma"]],
    ]);
    expect(plan[0].sources.map((source) => source.className)).toEqual([
      "Clinical Course of Disease",
      "Course@cancer",
      "Course@tumor",
    ]);
  });

  it("leaves a card alone when only one of its sources has data", () => {
    expect(planMergedCards({ attributes: { "Test Results": rows(["Atypia", 1]) }, concepts: {} })).toEqual([]);
    expect(planMergedCards({ omop: { CANCER: rows(["B", 4]) }, concepts: { Neoplasm: [] } })).toEqual([]);
  });
});

describe("mergeCardData", () => {
  const data = Object.fromEntries(
    Object.entries(summaryByType).map(([type, summaryByClass]) => [
      type,
      { classes: Object.keys(summaryByClass), summaryByClass },
    ])
  );
  const counts = { "concepts:Clinical Course of Disease": { Remission: 4, Sequela: 1, Relapse: 1 } };
  const merged = mergeCardData(data, plan, counts);

  it("lists each value once with the combined count, and drops the sources' own cards", () => {
    expect(merged.concepts.summaryByClass).toEqual({
      "Clinical Course of Disease": rows(["Remission", 4], ["Sequela", 1], ["Relapse", 1]),
    });
    expect(merged.attributes.classes).toEqual(["Grade"]);
    expect(merged.concepts.classes).toEqual(["Clinical Course of Disease"]);
  });

  it("keeps the rows of each source apart on the Cancer card", () => {
    expect(merged.omop.summaryByClass.CANCER).toEqual(rows(["B", 4], ["nlp:DuctalCarcinoma", 2]));
    expect(merged.omop.classes.sort()).toEqual(["CANCER", "RACE"]);
  });

  it("does not change the data it was given", () => {
    expect(data.attributes.classes).toContain("Course@cancer");
    expect(data.concepts.summaryByClass.Neoplasm).toBeDefined();
  });
});

describe("requests of a combined card", () => {
  it("ask for the patients who have the value in any source", () => {
    expect(resolve("concepts", "Clinical Course of Disease", ["Remission"])).toEqual({
      anyOf: [
        { type: "concepts", class: "Clinical Course of Disease", instances: ["Remission"] },
        { type: "attributes", class: "Course@cancer", instances: ["Remission"] },
        { type: "attributes", class: "Course@tumor", instances: ["Remission"] },
      ],
    });
  });

  it("send each Cancer value to the source it came from", () => {
    expect(resolve("omop", "CANCER", ["B"])).toEqual({ type: "omop", class: "CANCER", instances: ["B"] });
    expect(resolve("omop", "CANCER", ["nlp:DuctalCarcinoma"])).toEqual({
      type: "concepts",
      class: "Neoplasm",
      instances: ["DuctalCarcinoma"],
    });
    expect(resolve("omop", "CANCER", ["B", "nlp:DuctalCarcinoma"])).toEqual({
      anyOf: [
        { type: "omop", class: "CANCER", instances: ["B"] },
        { type: "concepts", class: "Neoplasm", instances: ["DuctalCarcinoma"] },
      ],
    });
  });

  it("leave out a filter with nothing selected, and other cards as they are", () => {
    expect(resolve("omop", "CANCER", [])).toBeUndefined();
    expect(resolve("omop", "RACE", ["White"])).toEqual({ type: "omop", class: "RACE", instances: ["White"] });
  });

  it("count a patient on both sources once in the browser too", () => {
    const index = buildPatientIdIndex([
      { type: "omop", summaryByClass: { RACE: rows(["White", 2, ["p1", "p3"]]) } },
      { type: "attributes", summaryByClass: { "Course@cancer": rows(["Remission", 2, ["p1", "p2"]]), "Course@tumor": [] } },
      { type: "concepts", summaryByClass: { "Clinical Course of Disease": rows(["Remission", 2, ["p2", "p3"]]) } },
    ]);
    const remission = resolve("concepts", "Clinical Course of Disease", ["Remission"]);
    const white = resolve("omop", "RACE", ["White"]);
    expect([...computeFilterPatientSet([remission], index)].sort()).toEqual(["p1", "p2", "p3"]);
    expect([...computeFilterPatientSet([remission, white], index)].sort()).toEqual(["p1", "p3"]);
    // A source missing from the index would leave patients out, so the server is asked instead.
    index.delete("attributes:Course@tumor");
    expect(indexCoversFilters(index, [remission])).toBe(false);
    expect(computeFilterPatientSet([remission], index)).toBeNull();
  });
});

describe("selectCancerSourceRows", () => {
  const cancerRows = toChartData(rows(["B", 4], ["nlp:DuctalCarcinoma", 2]), "omop", "CANCER");
  const labels = (source, selected) =>
    selectCancerSourceRows(cancerRows, source, selected).map((row) => row.displayLabel);

  it("marks every value's source when both are listed, with OMOP's first in any sort order", () => {
    expect(labels("both")).toEqual(["OMOP: Breast", "NLP: Ductal Carcinoma"]);
    expect(selectCancerSourceRows(cancerRows, "both").map((row) => row.groupRank)).toEqual([0, 1]);
  });

  it("lists one source when it is chosen, without repeating it on every row", () => {
    expect(labels("omop")).toEqual(["Breast"]);
    expect(labels("nlp")).toEqual(["Ductal Carcinoma"]);
  });

  it("keeps listing a selected value of the other source, which still filters the patients", () => {
    expect(labels("omop", ["nlp:DuctalCarcinoma"])).toEqual(["Breast", "NLP: Ductal Carcinoma"]);
    expect(labels("nlp", ["B"])).toEqual(["OMOP: Breast", "Ductal Carcinoma"]);
  });
});
