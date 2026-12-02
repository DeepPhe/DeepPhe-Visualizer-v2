import { alpha, decomposeColor, getContrastRatio } from "@mui/material/styles";

export const WCAG_AA_TEXT_CONTRAST = 4.5;
export const WCAG_UI_CONTRAST = 3;

/**
 * Fades a surface color by `opacity`, relative to the opacity it already has.
 * MUI's `alpha()` replaces the alpha channel, so fading a translucent surface
 * (Vapor's paper is 4% white) with `alpha(paper, 0.7)` turns it into 70% white.
 */
export function fadeSurface(color, opacity) {
  try {
    const { values, type } = decomposeColor(color);
    const current = type.endsWith("a") && values.length > 3 ? Number(values[3]) : 1;
    return alpha(color, Math.round(current * opacity * 1000) / 1000);
  } catch {
    return color;
  }
}

/**
 * The surface for panels that float over other content (drawers, menus,
 * popovers): near-opaque, so the page behind never shows through the text.
 */
export function getOverlaySurface(theme) {
  return theme.custom?.overlaySurface || theme.palette.background.paper;
}

const DEFAULT_DARK_TEXT = "#0B1220";
const DEFAULT_LIGHT_TEXT = "#FFFFFF";

export function getSafeContrastRatio(foregroundColor, backgroundColor) {
  try {
    return getContrastRatio(foregroundColor, backgroundColor);
  } catch {
    return 0;
  }
}

export function getReadableTextColor(
  backgroundColor,
  {
    darkText = DEFAULT_DARK_TEXT,
    lightText = DEFAULT_LIGHT_TEXT,
    minContrast = WCAG_AA_TEXT_CONTRAST,
    candidates = [],
  } = {}
) {
  const testedCandidates = [darkText, lightText, ...candidates].filter(Boolean);
  const rankedCandidates = testedCandidates
    .map((color) => ({
      color,
      contrastRatio: getSafeContrastRatio(color, backgroundColor),
    }))
    .sort((left, right) => right.contrastRatio - left.contrastRatio);

  return (
    rankedCandidates.find((candidate) => candidate.contrastRatio >= minContrast) ||
    rankedCandidates[0] || { color: darkText }
  ).color;
}
