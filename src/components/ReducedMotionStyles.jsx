import React from "react";
import PropTypes from "prop-types";
import { GlobalStyles } from "@mui/material";

const STILL = {
  "*, *::before, *::after": {
    transitionDuration: "0.01ms !important",
    animationDuration: "0.01ms !important",
    animationIterationCount: "1 !important",
  },
  // A loading spinner is essential feedback, and a frozen one reads as "hung", so
  // spinners keep turning. The class names outrank the universal selector above.
  ".MuiCircularProgress-indeterminate, .MuiCircularProgress-circleIndeterminate": {
    animationDuration: "1.4s !important",
    animationIterationCount: "infinite !important",
  },
};

const SYSTEM_STYLES = <GlobalStyles styles={{ "@media (prefers-reduced-motion: reduce)": STILL }} />;
const FORCED_STYLES = <GlobalStyles styles={STILL} />;

/**
 * Flattens animation and transitions on the whole page: always when the
 * operating system asks for reduced motion, and also when `forced` is set by the
 * Accessibility menu's "Reduce motion" switch.
 */
export default function ReducedMotionStyles({ forced = false }) {
  return (
    <>
      {SYSTEM_STYLES}
      {forced ? FORCED_STYLES : null}
    </>
  );
}

ReducedMotionStyles.propTypes = {
  forced: PropTypes.bool,
};
