import React from "react";
import PropTypes from "prop-types";
import { Box } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

/**
 * Folds and unfolds a section's concept cards, which sit in their own grid below its other cards. It
 * names the cards it holds, by their DeepPhe concept types, so nothing has to be opened to find out.
 */
function FilterConceptGroupToggle({ groupId, contentId, cardNames, selectedCount = 0, isCollapsed, onToggle }) {
  return (
    <Box
      component="button"
      type="button"
      className="filter-concept-group-toggle"
      aria-expanded={!isCollapsed}
      aria-controls={isCollapsed ? undefined : contentId}
      onClick={() => onToggle(groupId, isCollapsed)}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 0.5,
        // Lines up with the cards, which their grid insets by half its spacing.
        width: "calc(100% - 16px)",
        mx: 1,
        minHeight: 28,
        // The same gap as between cards.
        mt: 2,
        mb: isCollapsed ? 0 : 1,
        px: 0.75,
        py: 0.5,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        color: "text.primary",
        font: "inherit",
        fontSize: "0.8125rem",
        lineHeight: 1.4,
        textAlign: "left",
        cursor: "pointer",
        "&:hover": { bgcolor: "action.hover" },
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "2px" },
      }}
    >
      <ExpandMoreIcon
        aria-hidden="true"
        focusable="false"
        sx={{ fontSize: "1.4em", flexShrink: 0, transform: isCollapsed ? "rotate(-90deg)" : "none" }}
      />
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        <Box component="span" sx={{ fontWeight: 600 }}>
          More cards:
        </Box>{" "}
        {cardNames.join(", ")}
      </Box>{" "}
      {selectedCount > 0 ? (
        <Box component="span" sx={{ flexShrink: 0, fontWeight: 600 }}>
          {`${selectedCount} selected`}
        </Box>
      ) : null}
    </Box>
  );
}

FilterConceptGroupToggle.propTypes = {
  groupId: PropTypes.string.isRequired,
  contentId: PropTypes.string.isRequired,
  cardNames: PropTypes.arrayOf(PropTypes.string).isRequired,
  selectedCount: PropTypes.number,
  isCollapsed: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

export default React.memo(FilterConceptGroupToggle);
