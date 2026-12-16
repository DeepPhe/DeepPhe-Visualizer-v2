import { createIncludedRowsBuilder } from "../includedRows";
import { getFilterRowKey } from "../filterRequest";

const rowKey = (label) => getFilterRowKey("omop", "GENDER", label);

// What FiltersView computed before the builder existed.
function referenceRows(
  classData,
  { hasSelections, includedCountByRowKey, availableCountByRowKey = {}, includedPatientIdsByRowKey }
) {
  const normalize = (values) =>
    Array.isArray(values) ? [...new Set(values.map((item) => String(item || "").trim()).filter(Boolean))] : [];
  return classData.map((row) => {
    const key = rowKey(String(row?.label || "").trim());
    const includedPatientIds = normalize(includedPatientIdsByRowKey[key]);
    const includedValue = hasSelections ? includedCountByRowKey[key] : undefined;
    return {
      ...row,
      includedValue,
      availableValue: hasSelections ? availableCountByRowKey[key] : undefined,
      patientIds:
        hasSelections && includedValue === 0
          ? []
          : includedPatientIds.length > 0
            ? includedPatientIds
            : normalize(row?.patientIds),
    };
  });
}

function build(builder, classData, state, className = "GENDER") {
  return builder.build({ type: "omop", className, classData, ...state });
}

describe("createIncludedRowsBuilder", () => {
  const classData = [
    { label: "Female", value: 10, patientIds: [] },
    { label: "Male", value: 5, patientIds: ["p1", " p1", "p2"] },
    { label: "Unknown", value: 2 },
  ];
  const noState = { hasSelections: false, includedCountByRowKey: {}, includedPatientIdsByRowKey: {} };

  it("produces exactly what mapping every row would", () => {
    const builder = createIncludedRowsBuilder();
    const states = [
      noState,
      {
        hasSelections: false,
        includedCountByRowKey: { [rowKey("Female")]: 4 },
        includedPatientIdsByRowKey: { [rowKey("Female")]: ["a", "b", "a"], [rowKey("Unknown")]: ["z"] },
      },
      {
        hasSelections: true,
        includedCountByRowKey: { [rowKey("Female")]: 4, [rowKey("Male")]: 0 },
        includedPatientIdsByRowKey: { [rowKey("Female")]: ["a", "b"] },
      },
      {
        hasSelections: true,
        includedCountByRowKey: { [rowKey("Female")]: 4, [rowKey("Male")]: 2 },
        availableCountByRowKey: { [rowKey("Male")]: 5 },
        includedPatientIdsByRowKey: {},
      },
      noState,
    ];
    states.forEach((state) => {
      expect(build(builder, classData, state)).toEqual(referenceRows(classData, state));
    });
  });

  it("returns the same array when nothing about the class changed", () => {
    const builder = createIncludedRowsBuilder();
    const first = build(builder, classData, noState);
    // New state objects and new (equal) ID arrays, as a re-sync would produce.
    expect(build(builder, classData, { ...noState, includedCountByRowKey: {} })).toBe(first);
    const withIds = build(builder, classData, {
      ...noState,
      includedPatientIdsByRowKey: { [rowKey("Female")]: ["a"] },
    });
    expect(withIds).not.toBe(first);
    expect(
      build(builder, classData, { ...noState, includedPatientIdsByRowKey: { [rowKey("Female")]: ["a"] } })
    ).toBe(withIds);
  });

  it("keeps the rows that did not change when another row does", () => {
    const builder = createIncludedRowsBuilder();
    const first = build(builder, classData, noState);
    const next = build(builder, classData, {
      ...noState,
      includedPatientIdsByRowKey: { [rowKey("Male")]: ["x"] },
    });
    expect(next).not.toBe(first);
    expect(next[0]).toBe(first[0]);
    expect(next[2]).toBe(first[2]);
    expect(next[1]).not.toBe(first[1]);
    expect(next[1].patientIds).toEqual(["x"]);
  });

  it("changes a row when its included count changes under a selection", () => {
    const builder = createIncludedRowsBuilder();
    const selected = { hasSelections: true, includedCountByRowKey: { [rowKey("Female")]: 3 }, includedPatientIdsByRowKey: {} };
    const first = build(builder, classData, selected);
    const next = build(builder, classData, {
      ...selected,
      includedCountByRowKey: { [rowKey("Female")]: 7 },
    });
    expect(next[0].includedValue).toBe(7);
    expect(next[1]).toBe(first[1]);
  });

  it("drops cached rows when the class data is replaced", () => {
    const builder = createIncludedRowsBuilder();
    const first = build(builder, classData, noState);
    const replaced = [{ label: "Female", value: 11 }];
    const next = build(builder, replaced, noState);
    expect(next).toEqual(referenceRows(replaced, noState));
    expect(next[0]).not.toBe(first[0]);
  });

  it("keeps classes apart and reuses the empty array for an empty class", () => {
    const builder = createIncludedRowsBuilder();
    const first = build(builder, [], noState, "EMPTY");
    expect(build(builder, [], noState, "EMPTY")).toBe(first);
    const gender = build(builder, classData, noState, "GENDER");
    expect(build(builder, classData, noState, "OTHER")).not.toBe(gender);
  });

  it("passes availableValue through and rebuilds a row when it changes", () => {
    const builder = createIncludedRowsBuilder();
    const state = {
      hasSelections: true,
      includedCountByRowKey: { [rowKey("Female")]: 3, [rowKey("Male")]: 1 },
      availableCountByRowKey: { [rowKey("Male")]: 4 },
      includedPatientIdsByRowKey: {},
    };
    const first = build(builder, classData, state);
    expect(first[1].availableValue).toBe(4);
    expect(first[0].availableValue).toBeUndefined();
    const next = build(builder, classData, { ...state, availableCountByRowKey: { [rowKey("Male")]: 6 } });
    expect(next[1].availableValue).toBe(6);
    expect(next[0]).toBe(first[0]);
    // Without a selection there is no available count.
    expect(build(builder, classData, { ...state, hasSelections: false })[1].availableValue).toBeUndefined();
  });

  it("shows no dots for a row whose numerator is 0", () => {
    const builder = createIncludedRowsBuilder();
    const rows = build(builder, classData, {
      hasSelections: true,
      includedCountByRowKey: { [rowKey("Male")]: 0, [rowKey("Female")]: 2 },
      includedPatientIdsByRowKey: {},
    });
    expect(rows[1].patientIds).toEqual([]);
    // Without a selection the row keeps its own patients.
    expect(build(builder, classData, noState)[1].patientIds).toEqual(["p1", "p2"]);
  });
});
