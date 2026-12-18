import { ATTRIBUTE_NO_VALUE } from "../../../constants/attributeValues";
import { summarizeInstances } from "../../../utils/dataProcessing";
import { buildPatientIdIndex, computeFilterPatientSet } from "../clientFilterMath";
import { sortChartData, createCustomSortIndexMap } from "../../../components/horizontalBarFilter/horizontalBarFilterModel";
import {
  getAttributeBarValueField,
  getFilterCustomSortOrder,
  getFilterDefaultSortMode,
  getFilterDisplayName,
  toChartData,
  toDisplayInstanceValue,
} from "../filterDefinitions";
import { resolveRequestFilters, toFilterItem } from "../filterRequest";

const ER = "Estrogen Receptor Status";
const row = (classUri, value, extra) => ({ classUri, value, ...extra });

describe("attribute bar value field", () => {
  it.each([ER, "Progesterone Receptor Status", "HER2/Neu Status"])("%s uses value", (className) => {
    expect(getAttributeBarValueField(className)).toBe("value");
  });

  it.each(["Test Results", "Stage", "Grade", "Receptor Status", "Unconfigured"])("%s uses classUri", (className) => {
    expect(getAttributeBarValueField(className)).toBe("classUri");
  });
});

describe("summarizeInstances with a bar value field", () => {
  const rows = [
    row("EstrogenReceptorStatus", "Positive", { historic: 1, num_patients: 200, value_num_patients: 276, value_text_num_patients: 230 }),
    row("EstrogenReceptorStatus", "Positive", { historic: 0, num_patients: 60, value_num_patients: 276, value_text_num_patients: 230 }),
    row("EstrogenReceptorStatus", "Negative", { num_patients: 40, value_num_patients: 276, value_text_num_patients: 46 }),
    row("EstrogenReceptorStatus", "", { num_patients: 3, value_num_patients: 276, value_text_num_patients: 3 }),
  ];

  it("draws Positive, Negative and No value bars, counted by value_text_num_patients", () => {
    const summary = summarizeInstances(ER, rows, getAttributeBarValueField(ER));
    expect(summary).toEqual([
      { value: "Positive", count: 230 },
      { value: "Negative", count: 46 },
      { value: ATTRIBUTE_NO_VALUE, count: 3 },
    ]);
    expect(toChartData(summary, "attributes", ER).map(({ label, displayLabel }) => [label, displayLabel])).toEqual([
      ["Positive", "Positive"],
      ["Negative", "Negative"],
      [ATTRIBUTE_NO_VALUE, "No value"],
    ]);
  });

  it("keeps one bar per classUri on a classUri card, counted by value_num_patients", () => {
    const testRows = [
      row("EstrogenReceptorStatus", "+;positive", { num_patients: 20, value_num_patients: 31, value_text_num_patients: 20 }),
      row("EstrogenReceptorStatus", "negative", { num_patients: 12, value_num_patients: 31, value_text_num_patients: 12 }),
      row("EstrogenReceptorStatus", "", { num_patients: 2, value_num_patients: 31, value_text_num_patients: 2 }),
    ];
    expect(summarizeInstances("Test Results", testRows, getAttributeBarValueField("Test Results"))).toEqual([
      { value: "EstrogenReceptorStatus", count: 31 },
    ]);
  });

  it("falls back to the union of patient IDs, then the sum, without value_text_num_patients", () => {
    const withIds = [
      row("X", "Positive", { num_patients: 2, value_num_patients: 9, patient_ids: ["a", "b"] }),
      row("X", "Positive", { num_patients: 2, value_num_patients: 9, patient_ids: ["b", "c"] }),
    ];
    expect(summarizeInstances(ER, withIds, "value")[0].count).toBe(3);
    const withoutIds = withIds.map(({ patient_ids, ...rest }) => rest);
    expect(summarizeInstances(ER, withoutIds, "value")[0].count).toBe(4);
  });
});

describe("HER2 IHC Score card", () => {
  const IHC = "HER2 IHC Score";
  const ihcRows = ["3+", "0", "1+"].map((score, index) =>
    row("HER2_sl_NeuStatus", score, { num_patients: 5, value_num_patients: 140, value_text_num_patients: [33, 107, 1][index] })
  );

  it("draws one bar per score word, counted by value_text_num_patients", () => {
    expect(getAttributeBarValueField(IHC)).toBe("value");
    expect(summarizeInstances(IHC, ihcRows, "value")).toEqual([
      { value: "0", count: 107 },
      { value: "3+", count: 33 },
      { value: "1+", count: 1 },
    ]);
  });

  it("shows the title and the exact score labels, in the order 0, 1+, 2+, 3+", () => {
    expect(getFilterDisplayName("attributes", IHC)).toBe("HER2 IHC Score");
    const chartData = toChartData(summarizeInstances(IHC, ihcRows, "value"), "attributes", IHC).reverse();
    expect(chartData.map(({ displayLabel }) => displayLabel)).toEqual(["1+", "3+", "0"]);

    const sortMode = getFilterDefaultSortMode("attributes", IHC);
    const sorted = sortChartData(chartData, {
      sortMode,
      customSortIndexMap: createCustomSortIndexMap(getFilterCustomSortOrder("attributes", IHC)),
    });
    expect(sorted.map(({ displayLabel }) => displayLabel)).toEqual(["0", "1+", "3+"]);
  });
});

describe("No value selection", () => {
  it("toFilterItem maps the sentinel to the instance \"\"", () => {
    expect(toFilterItem("attributes", ER, [ATTRIBUTE_NO_VALUE])).toEqual({
      type: "attributes",
      class: ER,
      instances: [""],
    });
    expect(toFilterItem("attributes", ER, ["Positive", ATTRIBUTE_NO_VALUE]).instances).toEqual(["Positive", ""]);
    expect(toFilterItem("attributes", ER, [""])).toBeNull();
  });

  it("resolveRequestFilters keeps the \"\" instance", () => {
    const filters = [toFilterItem("attributes", ER, [ATTRIBUTE_NO_VALUE])];
    expect(resolveRequestFilters({ filters })).toEqual(filters);
  });

  it("is displayed as No value from the resolved filter", () => {
    expect(toDisplayInstanceValue("attributes", ER, "")).toBe("No value");
    expect(toDisplayInstanceValue("attributes", "Stage", "")).toBe("");
  });

  it("matches the sentinel summary row in client-side filter math", () => {
    const index = buildPatientIdIndex([
      {
        type: "attributes",
        summaryByClass: { [ER]: [{ value: ATTRIBUTE_NO_VALUE, count: 2, patientIds: ["p1", "p2"] }] },
      },
    ]);
    const resolved = [toFilterItem("attributes", ER, [ATTRIBUTE_NO_VALUE])];
    expect([...computeFilterPatientSet(resolved, index)]).toEqual(["p1", "p2"]);
  });
});
