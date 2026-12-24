import React, { forwardRef } from "react";
import PropTypes from "prop-types";
import { Box, Tooltip } from "@mui/material";
import { describeFilterRowCount } from "../../constants/uiExplanations";
import { LEFT_PADDING, RIGHT_PADDING, formatCountLabel } from "./horizontalBarFilterModel";

// A value in a folded group has no row, so its count is not known here.
const hasCount = (row) => Number.isFinite(row.value);

/**
 * The selected values of a long filter as chips. Each chip takes its value out of the filter when it
 * is clicked, and shows the same count as the value's row. The Details dialog uses them once there are
 * too many selections to show as rows; it sets a fixed `height`. A card on the filter page puts them
 * under its list and grows to fit them up to `maxHeight`.
 * Chips share the rows' `data-row-label`, so the chart finds one the same way it finds a row.
 */
const SelectedValueChips = forwardRef(function SelectedValueChips(
  {
    rows,
    lineHeight,
    height,
    maxHeight,
    caption = "",
    fontSize,
    countFontFamily,
    accentColor,
    focusColor,
    onRemove,
    onRemoveByKey,
  },
  ref
) {
  return (
    <Box
      ref={ref}
      className="horizontal-bar-filter-selected-scroller horizontal-bar-filter-selected-chips"
      sx={{
        // The offset parent of the chips, so a chip's offsetTop is its place in here.
        position: "relative",
        ...(height === undefined ? {} : { height: `${height}px` }),
        ...(maxHeight === undefined ? {} : { maxHeight: `${maxHeight}px` }),
        overflowX: "hidden",
        overflowY: "auto",
        display: "flex",
        flexWrap: "wrap",
        alignContent: "flex-start",
        pl: `${LEFT_PADDING}px`,
        pr: `${RIGHT_PADDING}px`,
      }}
    >
      {caption ? (
        <Box
          component="span"
          className="horizontal-bar-filter-selected-caption"
          sx={{
            height: `${lineHeight}px`,
            display: "flex",
            alignItems: "center",
            pr: 0.75,
            color: "text.secondary",
            fontSize: `${fontSize}px`,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          {caption}
        </Box>
      ) : null}
      {rows.map((row) => (
        <Tooltip key={row.label} title={`Remove ${row.displayLabel}`} describeChild>
          <Box
            component="button"
            type="button"
            className="horizontal-bar-filter-row-overlay horizontal-bar-filter-selected-chip"
            data-row-label={row.label}
            aria-pressed="true"
            aria-label={
              hasCount(row)
                ? `${describeFilterRowCount(
                    row.displayLabel,
                    row.value,
                    row.includedValue,
                    undefined,
                    row.isNotDocumented
                  )} Selected.`
                : `${row.displayLabel}. Selected.`
            }
            disabled={!onRemove}
            onClick={(event) => onRemove?.(event, row.label)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onRemoveByKey?.(row.label, event);
              }
            }}
            sx={{
              // The button fills its line, so the target is 24px while the chip looks smaller.
              height: `${lineHeight}px`,
              maxWidth: "100%",
              minWidth: 0,
              m: 0,
              p: "2px 4px 2px 0",
              border: 0,
              background: "none",
              color: "text.primary",
              font: "inherit",
              fontSize: `${fontSize}px`,
              cursor: "pointer",
              "&:focus-visible": { outline: `2px solid ${focusColor}`, outlineOffset: "-2px", borderRadius: "4px" },
              "&:hover > span": { bgcolor: "action.hover" },
            }}
          >
            <Box
              component="span"
              sx={{
                height: "100%",
                display: "flex",
                alignItems: "center",
                gap: 0.75,
                px: 0.75,
                boxSizing: "border-box",
                border: `1px solid ${accentColor}`,
                borderRadius: "4px",
                lineHeight: 1,
              }}
            >
              <Box
                component="span"
                sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", py: "2px" }}
              >
                {row.displayLabel}
              </Box>
              {hasCount(row) ? (
                <Box
                  component="span"
                  sx={{
                    flexShrink: 0,
                    color: "text.secondary",
                    fontFamily: countFontFamily,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatCountLabel(row.value, row.includedValue)}
                </Box>
              ) : null}
              <Box component="span" aria-hidden="true" sx={{ flexShrink: 0, fontSize: "1.15em" }}>
                ×
              </Box>
            </Box>
          </Box>
        </Tooltip>
      ))}
    </Box>
  );
});

SelectedValueChips.propTypes = {
  rows: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      displayLabel: PropTypes.string.isRequired,
      value: PropTypes.number,
      includedValue: PropTypes.number,
      isNotDocumented: PropTypes.bool,
    })
  ).isRequired,
  lineHeight: PropTypes.number.isRequired,
  height: PropTypes.number,
  maxHeight: PropTypes.number,
  caption: PropTypes.string,
  fontSize: PropTypes.number.isRequired,
  countFontFamily: PropTypes.string,
  accentColor: PropTypes.string,
  focusColor: PropTypes.string,
  onRemove: PropTypes.func,
  onRemoveByKey: PropTypes.func,
};

export default SelectedValueChips;
