import React, { useState } from "react";
import PropTypes from "prop-types";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import SortByAlphaIcon from "@mui/icons-material/SortByAlpha";
import TagIcon from "@mui/icons-material/Tag";
import { visuallyHidden } from "@mui/utils";
import { FILTER_SORT_MODES } from "../../hooks/useFilterPagePreferences";
import {
  FILTER_SORT_DIMENSION,
  FILTER_SORT_DIRECTION,
  getSortDimensionFromMode,
  getSortDirectionFromMode,
  toSortMode,
} from "./filterDefinitions";

const { COUNT, LABEL } = FILTER_SORT_DIMENSION;
const { ASC, DESC } = FILTER_SORT_DIRECTION;

const DIMENSION_OPTIONS = [
  // Each starts in the direction people expect: A to Z, and the most common value first.
  { dimension: LABEL, name: "Sort alphabetically", startMode: toSortMode(LABEL, ASC), Icon: SortByAlphaIcon },
  { dimension: COUNT, name: "Sort by count", startMode: toSortMode(COUNT, DESC), Icon: TagIcon },
];

const DESCRIPTION_BY_MODE = {
  "alpha-asc": "alphabetically, ascending",
  "alpha-desc": "alphabetically, descending",
  "value-asc": "by count, lowest first",
  "value-desc": "by count, highest first",
};

/** The toolbar box that sets how the values in every filter card are sorted. */
export default function DefaultSortControl({ sortMode, onChangeSortMode = undefined, getToggleButtonSx = () => ({}) }) {
  // Empty until something is chosen here, so that loading the page announces nothing.
  const [announcement, setAnnouncement] = useState("");
  const sortDimension = getSortDimensionFromMode(sortMode);
  const isAscending = getSortDirectionFromMode(sortMode) === ASC;

  const changeSortMode = (nextMode) => {
    if (nextMode === sortMode) {
      return;
    }
    onChangeSortMode?.(nextMode);
    setAnnouncement(`All filters sorted ${DESCRIPTION_BY_MODE[nextMode]}.`);
  };

  const getButtonSx = (isActive) => [
    getToggleButtonSx(isActive),
    { width: "max(24px, 1.625rem)", height: "max(24px, 1.625rem)", p: 0 },
    !isActive && { borderColor: "transparent" },
  ];

  return (
    <Box
      role="group"
      aria-label="Sort all filters"
      data-testid="default-sort-control"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.25,
        height: "2rem",
        pl: 1,
        pr: 0.25,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        flexShrink: 0,
      }}
    >
      <Typography component="span" variant="body2" aria-hidden="true" sx={{ color: "text.secondary", mr: 0.5 }}>
        Sort
      </Typography>
      {DIMENSION_OPTIONS.map(({ dimension, name, startMode, Icon }) => {
        const isActive = dimension === sortDimension;
        return (
          <Tooltip key={dimension} title={name}>
            <IconButton
              size="small"
              onClick={() => (isActive ? undefined : changeSortMode(startMode))}
              aria-label={name}
              aria-pressed={isActive}
              sx={getButtonSx(isActive)}
            >
              <Icon sx={{ fontSize: "1.125rem" }} />
            </IconButton>
          </Tooltip>
        );
      })}
      <Box aria-hidden="true" sx={{ width: "1px", height: "1.125rem", bgcolor: "divider", mx: 0.25 }} />
      <Tooltip title={`Sorted ${DESCRIPTION_BY_MODE[sortMode]}. Click to reverse.`}>
        <IconButton
          size="small"
          onClick={() => changeSortMode(toSortMode(sortDimension, isAscending ? DESC : ASC))}
          aria-label={isAscending ? "Sort direction: ascending" : "Sort direction: descending"}
          sx={getButtonSx(false)}
        >
          {isAscending ? <ArrowUpwardIcon sx={{ fontSize: "1.125rem" }} /> : <ArrowDownwardIcon sx={{ fontSize: "1.125rem" }} />}
        </IconButton>
      </Tooltip>
      <Box component="span" role="status" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Box>
  );
}

DefaultSortControl.propTypes = {
  sortMode: PropTypes.oneOf(FILTER_SORT_MODES).isRequired,
  onChangeSortMode: PropTypes.func,
  getToggleButtonSx: PropTypes.func,
};
