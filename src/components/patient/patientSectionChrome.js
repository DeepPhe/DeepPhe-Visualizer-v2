import { alpha } from "@mui/material/styles";

// Section chrome for the improved patient view (Improved and Beta): spacing and
// soft surfaces mark the major sections, and lines are kept for real data
// structure (table rows, timeline axes and lanes). Alpha keeps its own framing.

// Rounded just enough to read as a surface, not a floating card.
export const SECTION_RADIUS = "6px";

/**
 * The patient view's section colors for a theme: the canvas behind the
 * sections, the section surface, the soft hairline used for section borders and
 * table rows, and the pale fill behind the patient metadata strip. Themes set
 * these in `theme.custom`; the fallbacks derive them from the palette.
 */
export function getPatientSectionChrome(theme) {
  const custom = theme.custom || {};
  const palette = theme.palette;
  return {
    canvas: custom.sectionCanvas || palette.background.default,
    surface: custom.sectionSurface || palette.background.paper,
    rule: custom.sectionRule || alpha(palette.divider, 0.5),
    metaStrip: custom.metaStripBg || alpha(palette.text.primary, 0.04),
  };
}

// Section title row: 12px in from the border, 8px above the content, with the
// badges and controls on the right of the same row.
export const SECTION_HEADER_SX = Object.freeze({
  px: 1.5,
  pt: 1.25,
  pb: 1,
  minHeight: 0,
});

// Soft hairline for table rows inside a section. Pass as an `sx` border color.
export const sectionRuleColor = (theme) => getPatientSectionChrome(theme).rule;

// Timeline panel headers hold the title, its legend and the controls. When they
// don't fit on one line, the legend wraps under the title and the controls wrap
// under both; nothing is truncated or hidden.
export const TIMELINE_HEADER_WRAP_SX = {
  flexWrap: "wrap",
  columnGap: 1,
  rowGap: 0.25,
  "& .MuiCardHeader-content": { flex: "1 1 20rem", minWidth: 0 },
  "& .MuiCardHeader-action": { alignSelf: "center", m: 0, ml: "auto", maxWidth: "100%" },
};

export const TIMELINE_HEADER_TITLE_ROW_SX = {
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  columnGap: 2,
  rowGap: 0.25,
  minWidth: 0,
};
