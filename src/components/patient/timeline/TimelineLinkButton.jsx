import React, { useState } from "react";
import PropTypes from "prop-types";
import { Box, Button, Tooltip } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import LinkIcon from "@mui/icons-material/Link";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import {
  TIMELINES_LINKED_EXPLANATION,
  TIMELINES_UNLINKED_EXPLANATION,
} from "../../../constants/uiExplanations";

/**
 * Unlinks the two patient timelines, and links them again. Each timeline has one beside its date
 * slider (TimelineSliderLink), and both show the same state. Outlined while unlinked, so the way
 * back is easy to find. As wide as its longer label in both states, so pressing it moves nothing.
 */
export default function TimelineLinkButton({ isLinked, onToggle, testId = undefined }) {
  const [status, setStatus] = useState("");

  return (
    <>
      <Tooltip
        title={isLinked ? TIMELINES_LINKED_EXPLANATION : TIMELINES_UNLINKED_EXPLANATION}
        describeChild
      >
        <Button
          size="small"
          variant={isLinked ? "text" : "outlined"}
          startIcon={isLinked ? <LinkIcon /> : <LinkOffIcon />}
          aria-label={isLinked ? "Unlink timelines" : "Link timelines"}
          data-testid={testId}
          onClick={() => {
            setStatus(isLinked ? "Timelines unlinked" : "Timelines linked");
            onToggle();
          }}
          sx={{
            textTransform: "none",
            minWidth: 0,
            minHeight: "max(24px, 1.5rem)",
            py: 0,
            px: 0.375,
            // The outline takes space in both states.
            border: 1,
            ...(isLinked ? { borderColor: "transparent" } : {}),
            lineHeight: "1.375rem",
            whiteSpace: "nowrap",
            "& .MuiButton-startIcon": { mr: 0.25, ml: 0 },
          }}
        >
          <Box component="span" sx={{ display: "inline-grid", justifyItems: "start" }}>
            <Box component="span" sx={{ gridArea: "1 / 1" }}>
              {isLinked ? "Unlink" : "Link"}
            </Box>
            <Box component="span" aria-hidden="true" sx={{ gridArea: "1 / 1", visibility: "hidden" }}>
              Unlink
            </Box>
          </Box>
        </Button>
      </Tooltip>
      <Box component="span" role="status" sx={visuallyHidden}>
        {status}
      </Box>
    </>
  );
}

TimelineLinkButton.propTypes = {
  isLinked: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  testId: PropTypes.string,
};
