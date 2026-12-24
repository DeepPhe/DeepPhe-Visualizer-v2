import React from "react";
import PropTypes from "prop-types";
import AccessibleForwardIcon from "@mui/icons-material/AccessibleForward";
import { Chip, Tooltip } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export default function AccessibilityBadge({ label = "Accessibility", to = "/accessibility", sx = {} }) {
  return (
    <Tooltip title="View accessibility statement">
      <Chip
        component={RouterLink}
        to={to}
        clickable
        icon={<AccessibleForwardIcon sx={{ fontSize: "1rem" }} />}
        label={label}
        size="small"
        sx={{
          borderRadius: 1,
          border: "1px solid",
          borderColor: "primary.main",
          bgcolor: "action.hover",
          color: "text.primary",
          fontWeight: 600,
          "&:focus-visible": {
            outline: "2px solid",
            outlineColor: "primary.main",
            outlineOffset: 2,
          },
          ...sx,
        }}
      />
    </Tooltip>
  );
}

AccessibilityBadge.propTypes = {
  label: PropTypes.string,
  to: PropTypes.string,
  sx: PropTypes.object,
};

