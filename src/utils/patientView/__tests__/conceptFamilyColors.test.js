import { getContrastRatio } from "@mui/material/styles";
import {
  DEFAULT_GROUP_COLOR,
  GROUP_FAMILY_BY_NAME,
  GROUP_FAMILY_COLOR,
  buildGroupColorByName,
  buildLegendEntries,
  fadeHighlightColor,
} from "../documentMentions";
import { THEME_OPTIONS, getThemeByKey } from "../../../themes";
import { applyHighContrast } from "../../../views/filters/filterAppearance";
import {
  WCAG_AA_TEXT_CONTRAST,
  WCAG_UI_CONTRAST,
  compositeColor,
  getMarkEdgeColor,
  getReadableTextColor,
  getSeamColor,
} from "../../colorContrast";
import { VISION, colorDifference, toLab } from "../../testing/colorDifference";

// Smallest color difference (CIEDE2000) between any two families, for every kind of color vision.
// Colors 6.6 apart read as the same yellow on screen (#19).
const MIN_COLOR_DIFFERENCE = 12;
// Mentions of a switched-off group (GREYED_MENTION_COLOR in PatientDocumentViewerCard).
const SWITCHED_OFF_COLOR = "#d3d3d3";

const FAMILIES = Object.keys(GROUP_FAMILY_COLOR);
const NO_FAMILY_COLOR = fadeHighlightColor(DEFAULT_GROUP_COLOR);
const colorOf = (family) => fadeHighlightColor(GROUP_FAMILY_COLOR[family]);

describe("color difference formula", () => {
  it("matches published CIEDE2000 test pairs", () => {
    const difference = (first, second) =>
      colorDifference(
        { L: first[0], a: first[1], b: first[2] },
        { L: second[0], a: second[1], b: second[2] }
      );
    // Sharma, Wu and Dalal (2005), pairs 1, 17 and 25.
    expect(difference([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(difference([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3);
    expect(difference([60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387])).toBeCloseTo(
      1.2644,
      3
    );
  });
});

describe("concept family colors (#19)", () => {
  it("gives every family a color", () => {
    expect([...new Set(Object.values(GROUP_FAMILY_BY_NAME))].sort()).toEqual([...FAMILIES].sort());
  });

  it("gives every group the color of its family", () => {
    const groupNames = Object.keys(GROUP_FAMILY_BY_NAME);
    const colors = buildGroupColorByName(groupNames.map((dpheGroup) => ({ dpheGroup })));
    groupNames.forEach((groupName) => {
      expect(colors[groupName]).toBe(colorOf(GROUP_FAMILY_BY_NAME[groupName]));
    });
  });

  it.each(Object.keys(VISION))("keeps families apart with %s vision", (vision) => {
    const seen = (color) => toLab(color, vision);
    const tooClose = FAMILIES.flatMap((family, index) =>
      [
        ...FAMILIES.slice(index + 1).map((other) => [other, colorOf(other)]),
        ["no family", NO_FAMILY_COLOR],
        ["switched off", SWITCHED_OFF_COLOR],
      ]
        .map(([other, color]) => [family, other, colorDifference(seen(colorOf(family)), seen(color))])
        .filter(([, , difference]) => difference < MIN_COLOR_DIFFERENCE)
    );
    expect(tooClose).toEqual([]);
  });

  it("keeps text readable on every highlight, and the line between two of them visible", () => {
    [...FAMILIES.map(colorOf), NO_FAMILY_COLOR].forEach((color) => {
      expect(getContrastRatio(getReadableTextColor(color), color)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_CONTRAST
      );
      expect(getContrastRatio(getSeamColor(color), color)).toBeGreaterThanOrEqual(WCAG_UI_CONTRAST);
    });
  });

  it.each(THEME_OPTIONS.flatMap(({ key }) => [[key, false], [key, true]]))(
    "gives every highlight a visible edge on the %s theme, high contrast %s",
    (key, highContrast) => {
      const theme = highContrast ? applyHighContrast(getThemeByKey(key)) : getThemeByKey(key);
      const page = compositeColor(theme.palette.background.default, "rgb(255, 255, 255)");
      const panel = compositeColor(theme.palette.background.paper, page);
      [...FAMILIES.map(colorOf), NO_FAMILY_COLOR].forEach((color) => {
        expect(getContrastRatio(getMarkEdgeColor(theme, color), panel)).toBeGreaterThanOrEqual(
          WCAG_UI_CONTRAST
        );
      });
    }
  );
});

describe("buildLegendEntries", () => {
  it("makes one entry per family, and one for the groups of no family", () => {
    expect(
      buildLegendEntries(["Body Part", "Side", "Gene", "Gene Product", "Dose", "Organ System"])
    ).toEqual([
      { family: "Anatomy", groupNames: ["Body Part", "Side"] },
      { family: "Finding", groupNames: ["Gene", "Gene Product"] },
      { family: "Unknown", groupNames: ["Dose", "Organ System"] },
    ]);
    expect(buildLegendEntries([])).toEqual([]);
  });
});
