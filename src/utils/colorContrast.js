import { alpha, darken, decomposeColor, getContrastRatio, lighten } from "@mui/material/styles";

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

/** The opaque color `foreground` makes when it is painted over an opaque `background`. */
export function compositeColor(foreground, background) {
  try {
    const top = decomposeColor(foreground.startsWith("#") ? alpha(foreground, 1) : foreground);
    const under = decomposeColor(background.startsWith("#") ? alpha(background, 1) : background);
    const opacity = top.values.length > 3 ? Number(top.values[3]) : 1;
    const channels = [0, 1, 2].map((index) =>
      Math.round(top.values[index] * opacity + under.values[index] * (1 - opacity))
    );
    return `rgb(${channels.join(", ")})`;
  } catch {
    return background;
  }
}

// A little above 4.5:1, because the row or card under a tint is not always exactly the panel color.
const TINTED_TEXT_CONTRAST = 5;

/**
 * Text color for a small label drawn in `tone` on a tint of the same `tone`: the tone itself where
 * it can be read there, otherwise the nearest darker or lighter shade that can (WCAG 1.4.3).
 */
export function getTintedTextColor(theme, tone, tintOpacity) {
  const page = compositeColor(theme.palette.background.default, "rgb(255, 255, 255)");
  const panel = compositeColor(theme.palette.background.paper, page);
  const surface = compositeColor(alpha(tone, tintOpacity), panel);
  const shade = theme.palette.mode === "dark" ? lighten : darken;
  for (let step = 0; step <= 20; step += 1) {
    const candidate = step === 0 ? tone : shade(tone, step * 0.05);
    if (getSafeContrastRatio(candidate, surface) >= TINTED_TEXT_CONTRAST) {
      return candidate;
    }
  }
  return theme.palette.text.primary;
}

// A little above 3:1, because the surface around a mark is not always exactly the panel color.
const MARK_EDGE_CONTRAST = 3.3;

/**
 * Edge color for a pale fill: the fill itself where it stands out from the panel, otherwise the
 * nearest shade of the same color that does (WCAG 1.4.11).
 */
export function getMarkEdgeColor(theme, fill) {
  const page = compositeColor(theme.palette.background.default, "rgb(255, 255, 255)");
  const panel = compositeColor(theme.palette.background.paper, page);
  const isDark = theme.palette.mode === "dark";
  const shade = isDark ? lighten : darken;
  for (let step = 0; step <= 20; step += 1) {
    const candidate = step === 0 ? fill : shade(fill, step * 0.05);
    if (getSafeContrastRatio(candidate, panel) >= MARK_EDGE_CONTRAST) {
      return candidate;
    }
  }
  return theme.palette.text.primary;
}

/** Line between two touching marks of the same fill: a darker shade that stands out from it. */
export function getSeamColor(fill) {
  for (let step = 1; step <= 20; step += 1) {
    const candidate = darken(fill, step * 0.05);
    if (getSafeContrastRatio(candidate, fill) >= MARK_EDGE_CONTRAST) {
      return candidate;
    }
  }
  return DEFAULT_DARK_TEXT;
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
