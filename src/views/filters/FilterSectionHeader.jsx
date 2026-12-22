import React from "react";
import PropTypes from "prop-types";
import { Box, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { FILTER_SECTION_LABEL_SX } from "./layoutConfig";
import ConceptMarker from "../../components/ConceptMarker";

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
  fontSize: "0.75rem",
  color: "text.secondary",
  textTransform: "none",
  letterSpacing: "normal",
};

const conceptToggleSx = {
  ...toggleButtonSx,
  fontSize: "0.75rem",
  fontWeight: 500,
  letterSpacing: "normal",
  textTransform: "none",
  color: "text.secondary",
  border: "1px solid",
  borderColor: "divider",
  borderRadius: 999,
  px: 0.75,
  py: 0.125,
};

const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * Heading of one filter section. The section label is a button that folds the section; a section
 * that has concept cards among others also gets a second button for just those cards.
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
  conceptGroup = null,
}) {
  const summaryId = `filter-section-summary-${sectionId}`;
  const showSummary = isCollapsed;
  // The button's visible text, which its accessible name has to start with (WCAG 2.5.3).
  const conceptText = conceptGroup?.isCollapsed
    ? `Concepts: ${[
        pluralize(conceptGroup.cardCount, "card"),
        conceptGroup.selectedCount > 0 ? `${conceptGroup.selectedCount} selected` : null,
      ]
        .filter(Boolean)
        .join(", ")}`
    : "Concepts";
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
      {conceptGroup && !isCollapsed ? (
        <Box
          component="button"
          type="button"
          sx={conceptToggleSx}
          aria-expanded={!conceptGroup.isCollapsed}
          aria-controls={contentId}
          aria-label={`${conceptText} in ${label}`}
          onClick={() => onToggle(conceptGroup.id, conceptGroup.isCollapsed)}
        >
          <ExpandMoreIcon aria-hidden="true" focusable="false" sx={chevronSx(conceptGroup.isCollapsed)} />
          <ConceptMarker sx={{ mr: 0.5 }} />
          <span>{conceptText}</span>
        </Box>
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
  conceptGroup: PropTypes.shape({
    id: PropTypes.string.isRequired,
    isCollapsed: PropTypes.bool.isRequired,
    cardCount: PropTypes.number.isRequired,
    selectedCount: PropTypes.number,
  }),
};

export default React.memo(FilterSectionHeader);
