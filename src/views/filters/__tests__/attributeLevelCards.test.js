import { resolveFilterSetsForAttributesAndConcepts } from "../../filterSets";
import { hasRollup } from "../../rollup";
import {
  getAttributeBarValueField,
  getFilterDisplayName,
  isAttributeRollupClass,
  prettifyClassName,
  toDisplayInstanceValue,
} from "../filterDefinitions";

describe("cards for one level of an attribute", () => {
  it("puts an attribute's cancer card and tumor card side by side in its section", () => {
    const sets = resolveFilterSetsForAttributesAndConcepts({
      attributes: ["Laterality@cancer", "Laterality@tumor", "Grade@cancer", "Grade@tumor", "Quadrant@tumor"],
      concepts: [],
    });
    const keysById = Object.fromEntries(sets.map((set) => [set.id, set.filters.map((filter) => filter.key)]));
    expect(keysById).toEqual({
      "tumor-anatomy": ["Quadrant@tumor", "Laterality@cancer", "Laterality@tumor"],
      pathology: ["Grade@cancer", "Grade@tumor"],
    });
  });

  it("gives an attribute missing from the configuration a card per level too", () => {
    const sets = resolveFilterSetsForAttributesAndConcepts({
      attributes: ["Brand New@cancer", "Brand New@tumor"],
      concepts: [],
    });
    expect(sets.map((set) => [set.id, set.filters.map((filter) => filter.key)])).toEqual([
      ["uncategorized-attributes", ["Brand New@cancer", "Brand New@tumor"]],
    ]);
  });

  it("names the level after DeepPhe's own name", () => {
    expect(getFilterDisplayName("attributes", "Topography, major@cancer")).toBe("Topography, major (Cancer)");
    expect(getFilterDisplayName("attributes", "Grade")).toBe("Grade");
    expect(prettifyClassName("Grade@tumor", "attributes")).toBe("Grade (Tumor)");
  });

  it("takes everything else from the attribute itself", () => {
    ["Grade", "T Stage", "HER2/Neu Status", "Quadrant"].forEach((className) => {
      ["cancer", "tumor"].forEach((level) => {
        const key = `${className}@${level}`;
        expect(isAttributeRollupClass(key)).toBe(isAttributeRollupClass(className));
        expect(hasRollup(key)).toBe(hasRollup(className));
        expect(getAttributeBarValueField(key)).toBe(getAttributeBarValueField(className));
      });
    });
    expect(toDisplayInstanceValue("attributes", "T Stage@tumor", "T1StageFinding")).toBe(
      toDisplayInstanceValue("attributes", "T Stage", "T1StageFinding")
    );
  });
});
