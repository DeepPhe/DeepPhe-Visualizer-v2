import { alpha } from "@mui/material/styles";

// The two bars of a filter row, as the key to them: solid for the selected patients, and the same
// color as an outline for all patients.
const getBarColor = (theme) => theme.custom?.barFill || theme.palette.primary.main;

/** A swatch in the color of a filter card's solid bar: the selected patients. */
export const barSwatchSx = {
  display: "inline-block",
  width: "1.125rem",
  height: "0.75rem",
  mr: 0.625,
  borderRadius: "2px",
  verticalAlign: "-1px",
  border: "1px solid",
  borderColor: getBarColor,
  bgcolor: getBarColor,
  // Windows high contrast would otherwise blank both, as it does any background.
  forcedColorAdjust: "none",
};

/** Added to barSwatchSx: the outlined bar behind it, for every patient with the value. */
export const totalBarSwatchSx = { bgcolor: (theme) => alpha(getBarColor(theme), 0.25) };
