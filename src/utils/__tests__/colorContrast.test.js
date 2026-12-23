import { alpha, getContrastRatio } from "@mui/material/styles";
import { THEME_OPTIONS, getThemeByKey } from "../../themes";
import {
  DIMMED_MARK_OPACITY,
  getRelationMarkColors,
} from "../../components/patient/EventRelationTimelineCard";
import { applyHighContrast } from "../../views/filters/filterAppearance";
import {
  WCAG_AA_TEXT_CONTRAST,
  WCAG_UI_CONTRAST,
  compositeColor,
  fadeSurface,
  getMarkEdgeColor,
  getOverlaySurface,
  getReadableTextColor,
  getSafeContrastRatio,
  getTintedTextColor,
} from "../colorContrast";
import {
  DEFAULT_GROUP_COLOR,
  GROUP_COLOR_BY_NAME,
  fadeHighlightColor,
} from "../patientView/documentMentions";

const EFFECTIVE_THEME_BACKGROUNDS = {
  obsidian: ["#0F1419", "#1A2332"],
  vapor: ["#0C0A1D", "#161425"],
  // Page, surface, hover and selected: text stays AA on all of them.
  govuk: ["#EEF3F6", "#F8FAFB", "#EAF1F5", "#E4EEF5"],
};

describe("WCAG color contrast", () => {
  it("defines contrast backgrounds for every configured theme", () => {
    expect(Object.keys(EFFECTIVE_THEME_BACKGROUNDS).sort()).toEqual(
      THEME_OPTIONS.map(({ key }) => key).sort()
    );
  });

  it("keeps core bright and dark theme text colors at AA contrast", () => {
    THEME_OPTIONS.forEach(({ key }) => {
      const theme = getThemeByKey(key);
      const backgrounds = EFFECTIVE_THEME_BACKGROUNDS[key];
      const foregrounds = [
        theme.palette.text.primary,
        theme.palette.text.secondary,
        theme.palette.text.disabled,
        theme.palette.primary.main,
      ].filter(Boolean);

      backgrounds.forEach((backgroundColor) => {
        foregrounds.forEach((foregroundColor) => {
          expect(getContrastRatio(foregroundColor, backgroundColor)).toBeGreaterThanOrEqual(
            WCAG_AA_TEXT_CONTRAST
          );
        });
      });

      expect(getContrastRatio(theme.palette.primary.contrastText, theme.palette.primary.main)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_CONTRAST
      );

      [[theme.custom?.chipActiveText, theme.custom?.chipActiveBg]]
        .filter(([foregroundColor, backgroundColor]) => foregroundColor && backgroundColor)
        .forEach(([foregroundColor, backgroundColor]) => {
          expect(getContrastRatio(foregroundColor, backgroundColor)).toBeGreaterThanOrEqual(
            WCAG_AA_TEXT_CONTRAST
          );
        });
    });
  });

  it("selects readable foregrounds for all document concept colors", () => {
    [DEFAULT_GROUP_COLOR, ...Object.values(GROUP_COLOR_BY_NAME)].map(fadeHighlightColor).forEach((backgroundColor) => {
      const foregroundColor = getReadableTextColor(backgroundColor);

      expect(getSafeContrastRatio(foregroundColor, backgroundColor)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_CONTRAST
      );
    });
  });
});

describe("surfaces over other content", () => {
  it("fades a translucent surface relative to its own opacity", () => {
    // alpha() would replace 0.04 with 0.7 and paint 70% white.
    expect(fadeSurface("rgba(255, 255, 255, 0.04)", 0.7)).toBe("rgba(255, 255, 255, 0.028)");
    expect(fadeSurface("#FFFFFF", 0.7)).toBe("rgba(255, 255, 255, 0.7)");
  });

  it.each(THEME_OPTIONS.map((option) => option.key))(
    "gives the %s theme an overlay surface at least 95%% opaque",
    (themeKey) => {
      const surface = getOverlaySurface(getThemeByKey(themeKey));
      const match = /rgba\([^)]*,\s*([\d.]+)\)/.exec(surface);
      const opacity = match ? Number(match[1]) : 1;
      expect(opacity).toBeGreaterThanOrEqual(0.95);
    }
  );
});

describe.each(THEME_OPTIONS.flatMap(({ key }) => [[key, false], [key, true]]))(
  "%s theme, high contrast %s",
  (key, highContrast) => {
    const theme = highContrast ? applyHighContrast(getThemeByKey(key)) : getThemeByKey(key);
    const panel = compositeColor(theme.palette.background.paper, theme.palette.background.default);

    it("keeps small labels readable on a tint of their own color", () => {
      [
        [theme.palette.warning.main, 0.12],
        [theme.palette.error.main, 0.1],
        [theme.palette.success.main, 0.16],
        [theme.custom.barActive, 0.12],
      ].forEach(([tone, tint]) => {
        const surface = compositeColor(alpha(tone, tint), panel);
        expect(getContrastRatio(getTintedTextColor(theme, tone, tint), surface)).toBeGreaterThanOrEqual(
          WCAG_AA_TEXT_CONTRAST
        );
      });
    });

    it("keeps dimmed Event Timeline marks at 3:1", () => {
      Object.values(getRelationMarkColors(theme)).forEach((color) => {
        const drawn = compositeColor(alpha(compositeColor(color, panel), DIMMED_MARK_OPACITY), panel);
        expect(getContrastRatio(drawn, panel)).toBeGreaterThanOrEqual(WCAG_UI_CONTRAST);
      });
    });
  }
);

describe("getMarkEdgeColor", () => {
  it("gives every concept highlight an edge of 3:1 or better on every theme (#47)", () => {
    THEME_OPTIONS.forEach(({ key }) => {
      const theme = getThemeByKey(key);
      const page = compositeColor(theme.palette.background.default, "rgb(255, 255, 255)");
      const panel = compositeColor(theme.palette.background.paper, page);
      Object.values(GROUP_COLOR_BY_NAME).forEach((color) => {
        const edge = getMarkEdgeColor(theme, fadeHighlightColor(color));
        expect(getContrastRatio(edge, panel)).toBeGreaterThanOrEqual(WCAG_UI_CONTRAST);
      });
    });
  });
});
