import React from "react";
import PropTypes from "prop-types";
import { Box, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { FILTER_SECTION_LABEL_SX } from "./layoutConfig";
import { TYPE } from "../../constants/typography";

const toggleButtonSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  // Smallest target WCAG 2.5.8 allows: the cards start right below.
  minHeight: 24,
  m: 0,
  p: 0,
  border: 0,
  background: "none",
  color: "inherit",
  font: "inherit",
  letterSpacing: "inherit",
  textTransform: "inherit",
  textAlign: "left",
  cursor: "pointer",
  borderRadius: 0.5,
  "&:focus-visible": {
    outline: "2px solid",
    outlineColor: "primary.main",
    outlineOffset: "2px",
  },
};

const chevronSx = (isCollapsed) => ({
  fontSize: "1.15em",
  flexShrink: 0,
  transform: isCollapsed ? "rotate(-90deg)" : "none",
});

const summarySx = {
  fontSize: TYPE.caption.fontSize,
  color: "text.secondary",
  textTransform: "none",
  letterSpacing: "normal",
};

const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * Heading of one filter section. The section label is a button that folds the section.
 * The summary (card count, selected values) is computed by the caller from the selection state.
 */
function FilterSectionHeader({
  sectionId,
  label,
  contentId,
  isCollapsed,
  onToggle,
  cardCount,
  selectedCount = 0,
}) {
  const summaryId = `filter-section-summary-${sectionId}`;
  const showSummary = isCollapsed;
  const summaryText = [
    pluralize(cardCount, "card"),
    selectedCount > 0 ? `${selectedCount} selected` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Box className="filter-set-header" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.25 }}>
      <Typography component="h2" variant="caption" sx={FILTER_SECTION_LABEL_SX}>
        <Box
          component="button"
          type="button"
          sx={toggleButtonSx}
          aria-expanded={!isCollapsed}
          aria-controls={contentId}
          aria-describedby={showSummary ? summaryId : undefined}
          onClick={() => onToggle(sectionId, isCollapsed)}
        >
          <ExpandMoreIcon aria-hidden="true" focusable="false" sx={chevronSx(isCollapsed)} />
          {label}
        </Box>
      </Typography>
      {showSummary ? (
        <Typography component="span" id={summaryId} sx={summarySx}>
          {summaryText}
        </Typography>
      ) : null}
    </Box>
  );
}

FilterSectionHeader.propTypes = {
  sectionId: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  contentId: PropTypes.string.isRequired,
  isCollapsed: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  cardCount: PropTypes.number.isRequired,
  selectedCount: PropTypes.number,
};

export default React.memo(FilterSectionHeader);
