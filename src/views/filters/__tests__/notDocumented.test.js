import { NOT_DOCUMENTED, NOT_DOCUMENTED_NLP, NOT_DOCUMENTED_OMOP } from "../../../constants/notDocumented";
import { NOT_DOCUMENTED_EXPLANATIONS } from "../../../constants/uiExplanations";
import { filterRowsByQuery, toDisplayInstanceValue, withCompactFilterLabels } from "../filterDefinitions";
import { resolveRequestFilters } from "../filterRequest";
import { getMergedSourcesByCardKey, planMergedCards } from "../mergedCards";
import { getNotDocumentedQuestions, getSourcesKey, withNotDocumentedRow } from "../notDocumented";

const summaryByType = {
  omop: { CANCER: [{ value: "B", count: 4 }], RACE: [{ value: "White", count: 4 }], GENDER: [] },
  attributes: {
    "Course@cancer": [{ value: "Remission", count: 2 }],
    "Course@tumor": [{ value: "Relapse", count: 1 }],
    "Stage@cancer": [{ value: "StageII", count: 3 }],
  },
  concepts: {
    "Clinical Course of Disease": [{ value: "Remission", count: 3 }],
    Neoplasm: [{ value: "DuctalCarcinoma", count: 2 }],
  },
};
const plan = planMergedCards(summaryByType);
const mergedSourcesByCardKey = getMergedSourcesByCardKey(plan);
const cancerSources = mergedSourcesByCardKey["omop:CANCER"];
const resolve = (type, className, instances, options) =>
  resolveRequestFilters({
    filters: [{ type, class: className, instances }],
    mergedSourcesByCardKey,
    ...options,
  });

describe("getNotDocumentedQuestions", () => {
  it("asks about each class that has values, at its own level, and about each combined card", () => {
    const keys = getNotDocumentedQuestions(summaryByType, plan).map(getSourcesKey);
    expect(keys).toEqual([
      "omop:CANCER",
      "omop:RACE",
      "attributes:Course@cancer",
      "attributes:Course@tumor",
      "attributes:Stage@cancer",
      "concepts:Clinical Course of Disease",
      "concepts:Neoplasm",
      "attributes:Course@cancer|attributes:Course@tumor|concepts:Clinical Course of Disease",
      "concepts:Neoplasm|omop:CANCER",
    ]);
  });
});

describe("withNotDocumentedRow", () => {
  const rows = [{ label: "StageII", displayLabel: "Stage II", value: 3 }];
  const stage = [{ type: "attributes", className: "Stage@cancer" }];

  it("adds the row at the end, with what it means", () => {
    const result = withNotDocumentedRow(rows, stage, { "attributes:Stage@cancer": 107 });
    expect(result[0]).toBe(rows[0]);
    expect(result[1]).toMatchObject({
      label: NOT_DOCUMENTED,
      displayLabel: "Not documented",
      value: 107,
      isNotDocumented: true,
      explanation: NOT_DOCUMENTED_EXPLANATIONS.nlp,
    });
  });

  it("adds none when nobody lacks a value, the count is unknown, or the card has no values", () => {
    expect(withNotDocumentedRow(rows, stage, { "attributes:Stage@cancer": 0 })).toBe(rows);
    expect(withNotDocumentedRow(rows, stage, {})).toBe(rows);
    expect(withNotDocumentedRow([], stage, { "attributes:Stage@cancer": 500 })).toEqual([]);
  });

  it("says the OMOP record has no value on a card from OMOP", () => {
    const race = [{ type: "omop", className: "RACE" }];
    expect(withNotDocumentedRow(rows, race, { "omop:RACE": 2 })[1].explanation).toBe(NOT_DOCUMENTED_EXPLANATIONS.omop);
  });

  it("counts for the chosen source of the Cancer card, and keeps a selected row of another source", () => {
    const counts = { "omop:CANCER": 5, "concepts:Neoplasm": 7, "concepts:Neoplasm|omop:CANCER": 1 };
    const list = (source, selectedValues = []) =>
      withNotDocumentedRow(rows, cancerSources, counts, { source, selectedValues })
        .slice(1)
        .map(({ label, displayLabel, value }) => [label, displayLabel, value]);
    expect(list("both")).toEqual([[NOT_DOCUMENTED, "Not documented", 1]]);
    expect(list("omop")).toEqual([[NOT_DOCUMENTED_OMOP, "Not documented", 5]]);
    expect(list("nlp")).toEqual([[NOT_DOCUMENTED_NLP, "Not documented", 7]]);
    expect(list("omop", [NOT_DOCUMENTED, NOT_DOCUMENTED_NLP])).toEqual([
      [NOT_DOCUMENTED_OMOP, "Not documented", 5],
      [NOT_DOCUMENTED, "OMOP and NLP: Not documented", 1],
      [NOT_DOCUMENTED_NLP, "NLP: Not documented", 7],
    ]);
  });
});

describe("a selected Not documented row in a request", () => {
  it("asks for the patients with no value of the class", () => {
    expect(resolve("attributes", "Stage@cancer", [NOT_DOCUMENTED])).toEqual([
      { noneOf: [{ type: "attributes", class: "Stage@cancer" }] },
    ]);
  });

  it("combines with the card's selected values by OR, with a group's own values", () => {
    const rollupInstanceMapByClass = { "Stage@cancer": { "Stage II": ["StageII", "StageIIA"] } };
    expect(resolve("attributes", "Stage@cancer", ["Stage II", NOT_DOCUMENTED], { rollupInstanceMapByClass })).toEqual([
      {
        anyOf: [
          { type: "attributes", class: "Stage@cancer", instances: ["StageII", "StageIIA"] },
          { noneOf: [{ type: "attributes", class: "Stage@cancer" }] },
        ],
      },
    ]);
  });

  it("takes in every list of a combined card", () => {
    const [filter] = resolve("concepts", "Clinical Course of Disease", ["Relapse", NOT_DOCUMENTED]);
    expect(filter.anyOf.at(-1)).toEqual({
      noneOf: [
        { type: "concepts", class: "Clinical Course of Disease" },
        { type: "attributes", class: "Course@cancer" },
        { type: "attributes", class: "Course@tumor" },
      ],
    });
    expect(filter.anyOf.slice(0, -1).every((part) => part.instances.includes("Relapse"))).toBe(true);
  });

  it("keeps to the source it was chosen for on the Cancer card", () => {
    const omop = { type: "omop", class: "CANCER" };
    const nlp = { type: "concepts", class: "Neoplasm" };
    expect(resolve("omop", "CANCER", [NOT_DOCUMENTED])).toEqual([{ noneOf: [omop, nlp] }]);
    expect(resolve("omop", "CANCER", [NOT_DOCUMENTED_OMOP])).toEqual([{ noneOf: [omop] }]);
    expect(resolve("omop", "CANCER", [NOT_DOCUMENTED_NLP])).toEqual([{ noneOf: [nlp] }]);
  });
});

describe("the row's name", () => {
  const row = { label: NOT_DOCUMENTED, displayLabel: "Not documented", isNotDocumented: true };

  it("is what the filter summary shows, not the sentinel", () => {
    expect(toDisplayInstanceValue("attributes", "Stage@cancer", NOT_DOCUMENTED)).toBe("Not documented");
    expect(toDisplayInstanceValue("omop", "CANCER", NOT_DOCUMENTED_NLP)).toBe("NLP: Not documented");
  });

  it("is what a search looks in", () => {
    expect(filterRowsByQuery([row], "not doc")).toEqual([row]);
    expect(filterRowsByQuery([row], "__")).toEqual([]);
  });

  it("stays whole on a compact N Stage card, where the values lose their N", () => {
    const compact = withCompactFilterLabels([{ label: "N0", displayLabel: "N0" }, row], "attributes", "N Stage", true);
    expect(compact.map((item) => item.displayLabel)).toEqual(["0", "Not documented"]);
  });
});
