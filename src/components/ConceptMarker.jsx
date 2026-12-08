import React from "react";
import PropTypes from "prop-types";
import { Box, Tooltip } from "@mui/material";
import { CONCEPT_FILTER_EXPLANATION, CONCEPT_MARKER_LABEL } from "../constants/uiExplanations";

/**
 * A small circled "C" marking a concept filter, with the full explanation on
 * hover. Rendered as a span so it can sit inside a button.
 */
export default function ConceptMarker({ sx = undefined }) {
  return (
    <Tooltip title={CONCEPT_FILTER_EXPLANATION} placement="top" arrow>
      <Box
        component="span"
        data-testid="concept-marker"
        aria-label="Concept filter"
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
          fontWeight: 800,
          lineHeight: 1,
          cursor: "help",
          ...sx,
        }}
      >
        {CONCEPT_MARKER_LABEL}
      </Box>
    </Tooltip>
  );
}

ConceptMarker.propTypes = {
  sx: PropTypes.object,
};
