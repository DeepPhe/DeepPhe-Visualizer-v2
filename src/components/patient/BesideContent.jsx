import React from "react";
import PropTypes from "prop-types";
import { Box } from "@mui/material";
import { getPatientSectionChrome } from "./patientSectionChrome";

// The least room `aside` needs next to the content, in px. With less than this left over, it
// moves above the content.
const ASIDE_MIN_WIDTH_PX = 300;

/**
 * Lays out a section's content with `aside` (the patient's demographics) in the space to its right,
 * so the aside doesn't need a row of its own. `fill` is for content that uses all the width it can
 * get; other content keeps its natural width and the aside takes the rest.
 */
export default function BesideContent({ children, aside = null, fill = false }) {
  if (!aside) {
    return children;
  }

  return (
    <Box
      sx={{
        display: "flex",
        // Reversed, so the aside lands above the content, not below it, when the two don't fit.
        flexWrap: "wrap-reverse",
        alignItems: "flex-end",
        columnGap: 3,
        rowGap: 1,
        minWidth: 0,
      }}
    >
      <Box sx={{ flex: fill ? "999 1 480px" : "0 1 auto", minWidth: 0, maxWidth: "100%" }}>{children}</Box>
      <Box
        data-testid="beside-content-aside"
        sx={{
          flex: `1 1 ${ASIDE_MIN_WIDTH_PX}px`,
          minWidth: 0,
          alignSelf: "stretch",
          pl: 2,
          pt: 0.5,
          borderLeft: 1,
          borderColor: (theme) => getPatientSectionChrome(theme).rule,
        }}
      >
        {aside}
      </Box>
    </Box>
  );
}

BesideContent.propTypes = {
  children: PropTypes.node.isRequired,
  aside: PropTypes.node,
  fill: PropTypes.bool,
};
