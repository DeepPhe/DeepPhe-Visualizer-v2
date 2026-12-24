import React from "react";
import PropTypes from "prop-types";
import { Box } from "@mui/material";
import { CONCEPT_MARKER_LABEL } from "../constants/uiExplanations";

/**
 * A small circled "C" marking a concept filter. Rendered as a span so it can sit inside a button, whose
 * tooltip explains it (see describeCardKind).
 */
export default function ConceptMarker({ sx = undefined }) {
  return (
    <Box
      component="span"
      data-testid="concept-marker"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: "1.35em",
        height: "1.35em",
        borderRadius: "50%",
        border: 1.5,
        borderColor: "currentColor",
        fontSize: "0.75em",
        fontWeight: 700,
        lineHeight: 1,
        ...sx,
      }}
    >
      {CONCEPT_MARKER_LABEL}
    </Box>
  );
}

ConceptMarker.propTypes = {
  sx: PropTypes.object,
};
