import { syncSelectionByClass } from "../filterRequest";

describe("syncSelectionByClass", () => {
  it("returns the previous object when nothing changes, so dependent effects do not rerun", () => {
    const previous = { GENDER: ["Female"], RACE: [] };
    expect(syncSelectionByClass(previous, ["GENDER", "RACE"])).toBe(previous);
  });

  it("returns a new object when classes are added, removed or reordered", () => {
    const previous = { GENDER: ["Female"], RACE: [] };
    expect(syncSelectionByClass(previous, ["GENDER", "RACE", "CANCER"])).toEqual({
      GENDER: ["Female"],
      RACE: [],
      CANCER: [],
    });
    expect(syncSelectionByClass(previous, ["GENDER"])).toEqual({ GENDER: ["Female"] });
    const reordered = syncSelectionByClass(previous, ["RACE", "GENDER"]);
    expect(reordered).not.toBe(previous);
    expect(Object.keys(reordered)).toEqual(["RACE", "GENDER"]);
  });

  it("returns a new object when values need trimming or de-duplicating", () => {
    const previous = { GENDER: [" Female", "Female", ""] };
    const next = syncSelectionByClass(previous, ["GENDER"]);
    expect(next).not.toBe(previous);
    expect(next).toEqual({ GENDER: ["Female"] });
  });

  it("initializes from an empty or missing selection", () => {
    expect(syncSelectionByClass({}, ["GENDER"])).toEqual({ GENDER: [] });
    expect(syncSelectionByClass(undefined, ["GENDER"])).toEqual({ GENDER: [] });
    const empty = {};
    expect(syncSelectionByClass(empty, [])).toBe(empty);
  });
});
