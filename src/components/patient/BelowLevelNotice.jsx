import React from "react";
import PropTypes from "prop-types";
import { Box, Button, Typography } from "@mui/material";
import { describeBelowLevel } from "../../constants/uiExplanations";
import { TYPE } from "../../constants/typography";

/**
 * Says how many findings or concepts are below the confidence level, with a button that shows them
 * and hides them again. The text stays mounted while empty, so that screen readers announce changes.
 */
export default function BelowLevelNotice({
  count,
  total,
  level,
  noun,
  scope = "",
  isShown,
  onToggle,
  sx = undefined,
}) {
  const hasItems = count > 0;
  return (
    <Box
      data-testid="below-level-notice"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: 1.5,
        ...(hasItems ? sx : {}),
      }}
    >
      <Typography component="p" variant="caption" color="text.secondary" aria-live="polite">
        {hasItems ? describeBelowLevel({ count, total, level, noun, isShown, scope }) : ""}
      </Typography>
      {hasItems ? (
        <Button
          size="small"
          onClick={onToggle}
          sx={{ minHeight: 24, ml: -0.75, px: 0.75, py: 0, fontSize: TYPE.caption.fontSize, textTransform: "none" }}
        >
          {`${isShown ? "Hide" : "Show"} ${noun}${count === 1 ? "" : "s"} below ${level}%`}
        </Button>
      ) : null}
    </Box>
  );
}

BelowLevelNotice.propTypes = {
  count: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  /** Percent. */
  level: PropTypes.number.isRequired,
  /** Singular: "finding" or "concept". */
  noun: PropTypes.string.isRequired,
  scope: PropTypes.string,
  isShown: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  sx: PropTypes.object,
};
