import { syncExpandedParentsByClass, syncSortModeByClass } from "../filterRequest";

const normalize = (mode) => (mode === "alpha-asc" || mode === "value-desc" ? mode : "value-desc");
const defaultMode = () => "value-desc";

describe("syncSortModeByClass", () => {
  it("returns the previous object when every class already has its mode", () => {
    const previous = { GENDER: "value-desc", RACE: "alpha-asc" };
    expect(syncSortModeByClass(previous, ["GENDER", "RACE"], defaultMode, normalize)).toBe(previous);
  });

  it("fills in missing classes with the class default", () => {
    expect(syncSortModeByClass({}, ["GENDER", "RACE"], () => "alpha-asc", normalize)).toEqual({
      GENDER: "alpha-asc",
      RACE: "alpha-asc",
    });
    expect(syncSortModeByClass(undefined, ["GENDER"], defaultMode, normalize)).toEqual({ GENDER: "value-desc" });
  });

  it("keeps a chosen mode and normalizes an invalid one", () => {
    const next = syncSortModeByClass({ GENDER: "alpha-asc", RACE: "bogus" }, ["GENDER", "RACE"], defaultMode, normalize);
    expect(next).toEqual({ GENDER: "alpha-asc", RACE: "value-desc" });
  });

  it("returns a new object when classes are added, removed or reordered", () => {
    const previous = { GENDER: "value-desc", RACE: "value-desc" };
    expect(syncSortModeByClass(previous, ["GENDER"], defaultMode, normalize)).not.toBe(previous);
    expect(syncSortModeByClass(previous, ["GENDER", "RACE", "CANCER"], defaultMode, normalize)).toHaveProperty(
      "CANCER"
    );
    const reordered = syncSortModeByClass(previous, ["RACE", "GENDER"], defaultMode, normalize);
    expect(reordered).not.toBe(previous);
    expect(Object.keys(reordered)).toEqual(["RACE", "GENDER"]);
  });
});

describe("syncExpandedParentsByClass", () => {
  it("returns the previous object when nothing changes", () => {
    const previous = { GENDER: [], RACE: [] };
    expect(syncExpandedParentsByClass(previous, ["GENDER", "RACE"], {})).toBe(previous);
  });

  it("returns a new object for a new class list or from empty state", () => {
    const previous = { GENDER: [] };
    expect(syncExpandedParentsByClass(previous, ["GENDER", "RACE"], {})).toEqual({ GENDER: [], RACE: [] });
    expect(syncExpandedParentsByClass({}, ["GENDER"], {})).toEqual({ GENDER: [] });
  });
});
