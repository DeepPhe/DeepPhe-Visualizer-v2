import React, { useMemo } from "react";
import PropTypes from "prop-types";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import HorizontalBarFilter from "../../components/HorizontalBarFilter";
import { describeCardKind } from "../../constants/uiExplanations";
import { parseAttributeClassKey } from "../../utils/attributeLevels";
import {
  DEFAULT_FILTER_VALUE_SORT_MODE,
  FILTER_SORT_DIMENSION,
  FILTER_SORT_DIRECTION,
} from "./filterDefinitions";

const EMPTY_VALUES = Object.freeze([]);

/**
 * The per-class filter detail dialog: a search box, sort controls, and the
 * class's HorizontalBarFilter chart. Purely presentational — the selection /
 * expansion / custom-sort behavior is wired by FiltersView and passed in.
 */
export default function FilterDetailModal({
  open,
  onClose,
  activeFilterDetail,
  searchQuery,
  onSearchQueryChange,
  sortDimension,
  onSortDimensionChange,
  sortDirection,
  onSortDirectionToggle,
  chartData,
  onSelectionChange,
  onRowToggleExpand,
  customSortOrder,
  fontScale,
  getPatientSummary,
  inlinePatientIdsThreshold,
  showBarBehindDots,
  barLengthMode = "scaled",
  barLengthTotal = null,
  patientCount = null,
  patientsWithValue = null,
  headerControl = null,
  combinesSources = false,
}) {
  const title = activeFilterDetail?.classDisplayName || "Filter details";
  // The chart gets every row and the labels the search matched, so selected
  // values stay in view whatever is being searched for.
  const allRows = activeFilterDetail?.chartData || EMPTY_VALUES;
  const isSearching = searchQuery.trim().length > 0;
  const listedLabels = useMemo(
    () => (isSearching ? chartData.map((row) => row.label) : null),
    [chartData, isSearching]
  );
  const kindExplanation = activeFilterDetail
    ? describeCardKind({
        filterType: activeFilterDetail.type,
        level: parseAttributeClassKey(activeFilterDetail.className).level,
        combinesSources,
      })
    : null;
  const isAscending = sortDirection === FILTER_SORT_DIRECTION.ASC;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="filter-modal-title"
      aria-describedby={kindExplanation ? "filter-modal-kind" : undefined}
    >
      <DialogTitle id="filter-modal-title">{title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {kindExplanation ? (
            <Typography id="filter-modal-kind" variant="body2" color="text.secondary">
              {kindExplanation}
            </Typography>
          ) : null}
          {headerControl}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems="center">
            <TextField
              label="Search values"
              placeholder="Type to filter labels"
              size="small"
              fullWidth
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
              inputProps={{
                "aria-label": "Search filter values",
              }}
            />
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel id="filter-modal-sort-by-label">Sort by</InputLabel>
              <Select
                labelId="filter-modal-sort-by-label"
                value={sortDimension}
                label="Sort by"
                onChange={onSortDimensionChange}
              >
                <MenuItem value={FILTER_SORT_DIMENSION.COUNT}>Count</MenuItem>
                <MenuItem value={FILTER_SORT_DIMENSION.LABEL}>Label</MenuItem>
              </Select>
            </FormControl>
            <Tooltip title={isAscending ? "Ascending" : "Descending"}>
              <IconButton
                onClick={onSortDirectionToggle}
                aria-label={isAscending ? "Sort ascending" : "Sort descending"}
                sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}
              >
                {isAscending ? <ArrowUpwardIcon fontSize="small" /> : <ArrowDownwardIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Stack>
          {activeFilterDetail?.classError ? <Alert severity="error">{activeFilterDetail.classError}</Alert> : null}
          {allRows.length > 0 ? (
            <HorizontalBarFilter
              key={
                activeFilterDetail
                  ? `modal:${activeFilterDetail.type}:${activeFilterDetail.className}:${activeFilterDetail.sortMode}`
                  : "modal:chart"
              }
              className={
                activeFilterDetail?.type === "attributes"
                  ? "filter-modal-chart filter-modal-chart-attributes"
                  : "filter-modal-chart filter-modal-chart-omop"
              }
              title={title}
              showTitle={false}
              allowCollapse={false}
              showSortDimensionToggle={false}
              showSortCycleButton={false}
              data={allRows}
              listedLabels={listedLabels}
              selectedValues={activeFilterDetail?.selectedValues || EMPTY_VALUES}
              onSelectionChange={onSelectionChange}
              onRowToggleExpand={onRowToggleExpand}
              fontScale={fontScale}
              fillContainer={false}
              defaultSort={activeFilterDetail?.sortMode || DEFAULT_FILTER_VALUE_SORT_MODE}
              customSortOrder={customSortOrder}
              inlinePatientIdsThreshold={inlinePatientIdsThreshold}
              showBarBehindDots={showBarBehindDots}
              barLengthMode={barLengthMode}
              barLengthTotal={barLengthTotal}
              patientCount={patientCount}
              patientsWithValue={patientsWithValue}
              getPatientSummary={getPatientSummary}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No matching values.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

FilterDetailModal.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func,
  activeFilterDetail: PropTypes.object,
  searchQuery: PropTypes.string,
  onSearchQueryChange: PropTypes.func,
  sortDimension: PropTypes.string,
  onSortDimensionChange: PropTypes.func,
  sortDirection: PropTypes.string,
  onSortDirectionToggle: PropTypes.func,
  chartData: PropTypes.array,
  onSelectionChange: PropTypes.func,
  onRowToggleExpand: PropTypes.func,
  customSortOrder: PropTypes.array,
  fontScale: PropTypes.number,
  getPatientSummary: PropTypes.func,
  inlinePatientIdsThreshold: PropTypes.number,
  showBarBehindDots: PropTypes.bool,
  barLengthMode: PropTypes.oneOf(["scaled", "absolute"]),
  barLengthTotal: PropTypes.number,
  patientCount: PropTypes.number,
  patientsWithValue: PropTypes.number,
  headerControl: PropTypes.node,
  combinesSources: PropTypes.bool,
};
