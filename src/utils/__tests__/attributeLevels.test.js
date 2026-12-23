import {
  formatAttributeClassKey,
  getAttributeLevelSuffix,
  parseAttributeClassKey,
  toAttributeClassKey,
} from "../attributeLevels";

describe("attribute card keys", () => {
  it.each([
    ["Grade", "cancer", "Grade (Cancer)"],
    ["Topography, major", "tumor", "Topography, major (Tumor)"],
  ])("%s at level %s round-trips and reads %s", (className, level, text) => {
    const key = toAttributeClassKey(className, level);
    expect(parseAttributeClassKey(key)).toEqual({ className, level });
    expect(formatAttributeClassKey(key)).toBe(text);
  });

  it("keeps the plain name when there is no known level", () => {
    [undefined, null, "", "lesion"].forEach((level) => {
      expect(toAttributeClassKey("Grade", level)).toBe("Grade");
    });
    expect(parseAttributeClassKey("Grade")).toEqual({ className: "Grade", level: "" });
    expect(getAttributeLevelSuffix("Grade")).toBe("");
  });
});
