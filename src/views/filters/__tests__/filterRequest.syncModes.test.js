import { syncExpandedParentsByClass } from "../filterRequest";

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
