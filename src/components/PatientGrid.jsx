import React, { useCallback, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import SearchIcon from "@mui/icons-material/Search";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Popover,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import PropTypes from "prop-types";
import { attributeColumnId, createColumns } from "./patientGrid/patientGridColumns";
import { GRID_ATTRIBUTE_COLUMNS } from "../views/filters/patientSummaryNormalization";
import { getSummaryCancers } from "../controllers/patientSummary";
import PatientGridRow from "./patientGrid/PatientGridRow";
import { exportFilteredSortedRowsToCsv } from "./patientGrid/patientGridExport";
import { getOverlaySurface } from "../utils/colorContrast";
import { useTextScale } from "../utils/textSize";

function getClinicalSearchText(summary) {
  return getSummaryCancers(summary).flatMap((cancer) =>
    [cancer, ...cancer.tumors].flatMap((entity) => [
      entity.label,
      ...entity.attributes.flatMap((attribute) => attribute.values.map((value) => value.value)),
    ])
  );
}
const DEFAULT_PAGE_SIZE = 10;
const COLUMN_BUTTON_STEP_PX = 40;
const DEFAULT_COLUMN_MIN_PX = 20;
// TanStack's own default is Number.MAX_SAFE_INTEGER, which a screen reader would read out.
const DEFAULT_COLUMN_MAX_PX = 1000;

function getColumnLabel(column) {
  const { header } = column.columnDef;
  return typeof header === "string" ? header : column.id;
}

function getColumnLimits(column) {
  return {
    min: column.columnDef.minSize || DEFAULT_COLUMN_MIN_PX,
    max: Math.min(column.columnDef.maxSize || DEFAULT_COLUMN_MAX_PX, DEFAULT_COLUMN_MAX_PX),
  };
}

const SUMMARY_COLUMN_IDS = GRID_ATTRIBUTE_COLUMNS.map(attributeColumnId);

function getCoreColumnVisibility() {
  return Object.fromEntries(SUMMARY_COLUMN_IDS.map((columnId) => [columnId, false]));
}

function getInitialColumnVisibility() {
  if (typeof window !== "undefined" && window.innerWidth < 1200) {
    return getCoreColumnVisibility();
  }

  return {};
}

function toExpandedState(updaterResult) {
  if (!updaterResult || updaterResult === true) {
    return {};
  }

  const expandedRowIds = Object.keys(updaterResult).filter((rowId) => Boolean(updaterResult[rowId]));
  if (expandedRowIds.length === 0) {
    return {};
  }

  const mostRecentRowId = expandedRowIds[expandedRowIds.length - 1];
  return { [mostRecentRowId]: true };
}

function PatientGrid({
  data = [],
  cohortSize = 0,
  totalCohortCount = 0,
  totalPages = 0,
  currentPage = 0,
  pageSize = DEFAULT_PAGE_SIZE,
  onPageChange = () => {},
  isLoading = false,
  error = "",
  onRetry = () => {},
  embedded = false,
  title = embedded ? "Patient Grid" : "Patient Details",
  subtitle = "",
  collapsible = false,
  expanded = true,
  onToggleExpanded = () => {},
  compactHeader = false,
  toggleButtonTestId = undefined,
  collapsiblePanelId = undefined,
  collapsedHeaderSummary = null,
  onPatientOpen = undefined,
  openPatientIds = [],
}) {
  const theme = useTheme();
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});
  const [columnVisibility, setColumnVisibility] = useState(getInitialColumnVisibility);
  const [columnSizing, setColumnSizing] = useState({});
  const [columnSizingInfo, setColumnSizingInfo] = useState({});
  const [columnMenuAnchorEl, setColumnMenuAnchorEl] = useState(null);

  const [contextMenu, setContextMenu] = useState(null); // { mouseX, mouseY, patientId } | null

  const toggleRowExpansion = useCallback((rowId) => {
    setExpandedRows((previous) => (previous?.[rowId] ? {} : { [rowId]: true }));
  }, []);

  const handleDetailRowContextMenu = useCallback(
    (event, patientId) => {
      if (typeof onPatientOpen !== "function") return;
      event.preventDefault();
      setContextMenu({ mouseX: event.clientX, mouseY: event.clientY, patientId });
    },
    [onPatientOpen]
  );

  const handleContextMenuClose = useCallback(() => setContextMenu(null), []);

  const textScale = useTextScale();
  const columns = useMemo(
    () => createColumns({ onToggleRow: toggleRowExpansion, onPatientOpen, textScale }),
    [toggleRowExpansion, onPatientOpen, textScale]
  );

  const handleExpandedChange = useCallback((updater) => {
    setExpandedRows((previous) => {
      const nextExpanded = typeof updater === "function" ? updater(previous) : updater;
      return toExpandedState(nextExpanded);
    });
  }, []);

  const table = useReactTable({
    data,
    columns,
    state: {
      globalFilter,
      sorting,
      expanded: expandedRows,
      columnVisibility,
      columnSizing,
      columnSizingInfo,
    },
    getRowCanExpand: (row) => Boolean(row?.original?._raw),
    globalFilterFn: (row, _, filterValue) => {
      const query = String(filterValue ?? "")
        .trim()
        .toLowerCase();
      if (!query) {
        return true;
      }

      const candidateValues = [
        row.original?.patientId,
        row.original?.docCount,
        row.original?.ageAtDx,
        row.original?.gender,
        row.original?.race,
        row.original?.ethnicity,
        row.original?.cancerType,
        row.original?.stage,
        row.original?.grade,
        row.original?.activeDx,
      ];

      const baseMatch = candidateValues
        .map((value) => String(value ?? "").toLowerCase())
        .some((value) => value.includes(query));

      if (baseMatch) {
        return true;
      }

      return getClinicalSearchText(row?.original?._raw).some((value) => value.toLowerCase().includes(query));
    },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onExpandedChange: handleExpandedChange,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    onColumnSizingInfoChange: setColumnSizingInfo,
    columnResizeMode: "onChange",
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const tableMinWidth = table.getVisibleLeafColumns().reduce((totalWidth, column) => totalWidth + column.getSize(), 0);

  const filteredCount = table.getFilteredRowModel().rows.length;
  const loadedRowCount = data.length;
  const safePageSize = Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE);
  const safeTotalCohortCount = Math.max(
    0,
    Number.isFinite(Number(totalCohortCount)) ? Number(totalCohortCount) : Number(cohortSize) || 0
  );
  const safeCurrentPage = Math.max(0, Number(currentPage) || 0);
  const safeTotalPages = Math.max(Number(totalPages) || 0, Math.ceil(safeTotalCohortCount / safePageSize));
  const visibleColumnCount = table.getVisibleLeafColumns().length;
  const totalColumnCount = columns.length;
  const isColumnMenuOpen = Boolean(columnMenuAnchorEl);
  const adjustableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide() || column.getCanResize());
  const resizeColumn = (column, change) => {
    const { min, max } = getColumnLimits(column);
    const nextSize = Math.max(min, Math.min(max, column.getSize() + change));
    setColumnSizing((previous) => ({ ...previous, [column.id]: nextSize }));
  };
  const isSearchActive = Boolean(String(globalFilter || "").trim());
  const showToolbarTitle = Boolean(String(title || "").trim());
  const showToolbarSubtitle = Boolean(String(subtitle || "").trim());
  const showSummaryRow = !(embedded && compactHeader);
  // Spoken when there is no visible summary row to announce changes (WCAG 4.1.3).
  const statusMessage = isLoading
    ? "Loading patients…"
    : error
    ? String(error)
    : isSearchActive
    ? filteredCount === 0
      ? "No patients match your search."
      : `${filteredCount.toLocaleString()} of ${loadedRowCount.toLocaleString()} loaded patients match your search.`
    : `Showing ${loadedRowCount.toLocaleString()} of ${safeTotalCohortCount.toLocaleString()} patients.`;
  const shouldRenderGridBody = !collapsible || expanded;
  const showCollapsedHeaderSummary = Boolean(collapsible && collapsedHeaderSummary);

  const content = (
    <Box
      sx={
        embedded
          ? {
              display: "flex",
              flexDirection: "column",
              height: "100%",
              minHeight: 0,
            }
          : undefined
      }
    >
      <Stack
        direction={{ xs: "column", lg: "row" }}
        alignItems={{ xs: "stretch", lg: "center" }}
        justifyContent="space-between"
        spacing={1.5}
        sx={{ mb: 1.5 }}
      >
        {showToolbarTitle || showToolbarSubtitle ? (
          <Stack spacing={0.25} sx={{ minWidth: 0, flex: { xs: "0 0 auto", lg: "1 1 260px" } }}>
            {showToolbarTitle ? (
              <Typography component="h2" variant={embedded ? "subtitle1" : "h6"}>
                {title}
                {!embedded ? (
                  <Typography component="span" variant="body2" sx={{ ml: 1, color: "text.secondary" }}>
                    {cohortSize.toLocaleString()} patients
                  </Typography>
                ) : null}
              </Typography>
            ) : null}
            {showToolbarSubtitle ? (
              <Typography variant="body2" color="text.secondary" noWrap>
                {subtitle}
              </Typography>
            ) : null}
          </Stack>
        ) : (
          <Box sx={{ flex: { xs: "0 0 auto", lg: "1 1 auto" } }} />
        )}

        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            flexWrap: "wrap",
            width: { xs: "100%", lg: "auto" },
            justifyContent: { xs: "flex-start", lg: "flex-end" },
          }}
        >
          <TextField
            size="small"
            variant="outlined"
            placeholder="Search current page…"
            value={globalFilter}
            onChange={(event) => setGlobalFilter(event.target.value)}
            inputProps={{ "aria-label": "Search loaded patient page" }}
            sx={{ width: { xs: "100%", sm: "18.125rem" } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />

          <Tooltip title="Choose visible columns">
            <Button
              size="small"
              variant="outlined"
              startIcon={<ViewColumnIcon />}
              // Starts with the visible text, so voice control can find it by name (WCAG 2.5.3).
              aria-label={`Columns ${visibleColumnCount}/${totalColumnCount}, choose visible columns`}
              aria-haspopup="dialog"
              aria-expanded={isColumnMenuOpen}
              onClick={(event) => setColumnMenuAnchorEl(event.currentTarget)}
            >
              {`Columns ${visibleColumnCount}/${totalColumnCount}`}
            </Button>
          </Tooltip>

          <Tooltip title="Export current page to CSV">
            <Button
              size="small"
              variant="outlined"
              startIcon={<FileDownloadIcon />}
              aria-label="Export page of patients to CSV"
              onClick={() => exportFilteredSortedRowsToCsv(table, `cohort-patients-page-${safeCurrentPage + 1}.csv`)}
            >
              Export page
            </Button>
          </Tooltip>

          {collapsible ? (
            <Button
              size="small"
              variant={expanded ? "outlined" : "contained"}
              onClick={onToggleExpanded}
              aria-expanded={expanded}
              aria-controls={collapsiblePanelId}
              data-testid={toggleButtonTestId}
            >
              {expanded ? "Collapse" : "Expand"}
            </Button>
          ) : null}
        </Stack>
      </Stack>

      {showCollapsedHeaderSummary ? (
        <Box sx={{ mb: 1.25 }} data-testid="patient-grid-collapsed-summary">
          {collapsedHeaderSummary}
        </Box>
      ) : null}

      {/* A popover, not a menu: a menu may not hold checkboxes (WCAG 1.3.1, 4.1.2). */}
      <Popover
        anchorEl={columnMenuAnchorEl}
        open={isColumnMenuOpen}
        onClose={() => setColumnMenuAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Patient table columns",
            "data-testid": "patient-grid-columns-popover",
            sx: {
              minWidth: 300,
              maxHeight: "min(70vh, 560px)",
              bgcolor: getOverlaySurface,
              border: "1px solid",
              borderColor: "divider",
            },
          },
        }}
      >
        <Stack direction="row" spacing={1} sx={{ px: 1.5, py: 1 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              setColumnVisibility(getCoreColumnVisibility());
              setColumnMenuAnchorEl(null);
            }}
          >
            Core
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              setColumnVisibility({});
              setColumnMenuAnchorEl(null);
            }}
          >
            All
          </Button>
          <Button size="small" variant="text" onClick={() => setColumnSizing({})}>
            Reset widths
          </Button>
        </Stack>
        <Divider sx={{ borderColor: "divider" }} />
        <Box sx={{ px: 1.5, py: 0.75 }}>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Checkbox
                size="small"
                checked={table.getIsAllColumnsVisible()}
                indeterminate={table.getIsSomeColumnsVisible() && !table.getIsAllColumnsVisible()}
                onChange={table.getToggleAllColumnsVisibilityHandler()}
              />
            }
            label={<Typography variant="body2">Toggle all columns</Typography>}
          />
        </Box>
        <Divider sx={{ borderColor: "divider" }} />
        <Box role="group" aria-label="Show and size columns" sx={{ px: 1.5, py: 0.5 }}>
          {adjustableColumns.map((column) => {
            const label = getColumnLabel(column);
            return (
              <Box key={column.id} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <FormControlLabel
                  sx={{ m: 0, flex: "1 1 auto", py: 0.25 }}
                  control={
                    <Checkbox
                      size="small"
                      checked={column.getIsVisible()}
                      disabled={!column.getCanHide()}
                      onChange={column.getToggleVisibilityHandler()}
                    />
                  }
                  label={<Typography variant="body2">{label}</Typography>}
                />
                {/* Resizing without dragging (WCAG 2.5.7). */}
                {column.getCanResize() && column.getIsVisible() ? (
                  <>
                    {[
                      { name: `Narrower ${label} column`, step: -COLUMN_BUTTON_STEP_PX, Icon: RemoveIcon },
                      { name: `Wider ${label} column`, step: COLUMN_BUTTON_STEP_PX, Icon: AddIcon },
                    ].map(({ name, step, Icon }) => (
                      <Tooltip key={name} title={name}>
                        <IconButton
                          size="small"
                          aria-label={name}
                          onClick={() => resizeColumn(column, step)}
                        >
                          <Icon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ))}
                  </>
                ) : null}
              </Box>
            );
          })}
        </Box>
      </Popover>

      {showSummaryRow ? (
        <Stack spacing={0.35} sx={{ mb: 1 }} aria-live="polite">
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            {isLoading && !safeTotalCohortCount
              ? "Loading patients…"
              : isSearchActive
              ? `Showing ${filteredCount.toLocaleString()} of ${loadedRowCount.toLocaleString()} loaded (filtered) · ${safeTotalCohortCount.toLocaleString()} in cohort`
              : `Showing ${loadedRowCount.toLocaleString()} of ${safeTotalCohortCount.toLocaleString()} patients`}
          </Typography>
          {isSearchActive ? (
            <Typography variant="caption" color="text.secondary">
              Searching within loaded page
            </Typography>
          ) : null}
        </Stack>
      ) : (
        <Box role="status" sx={visuallyHidden} data-testid="patient-grid-status">
          {statusMessage}
        </Box>
      )}

      <Box
        id={collapsiblePanelId}
        hidden={!shouldRenderGridBody}
        aria-hidden={!shouldRenderGridBody}
        sx={{
          display: shouldRenderGridBody ? (embedded ? "flex" : "block") : "none",
          flexDirection: embedded ? "column" : undefined,
          flex: embedded ? "1 1 auto" : undefined,
          minHeight: embedded ? 0 : undefined,
        }}
      >
        <TableContainer
          sx={{
            maxHeight: embedded ? "none" : 560,
            overflowX: "auto",
            overflowY: "auto",
            // Inside the Selected Patients drawer the table box is often as tall as its rows,
            // so it has nothing to scroll. "contain" would then swallow the wheel before it
            // reached the drawer panel that can scroll. "auto" hands the wheel up when this box
            // is at its limit; the stand-alone grid keeps its own contained scroller.
            overscrollBehavior: embedded ? "auto" : "contain",
            scrollbarGutter: "stable",
            flex: embedded ? "1 1 auto" : undefined,
            minHeight: embedded ? 0 : undefined,
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
          }}
        >
          <Table stickyHeader size="small" sx={{ tableLayout: "fixed", minWidth: tableMinWidth }}>
            <TableHead>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDirection = header.column.getIsSorted();
                    const columnMeta = header.column.columnDef.meta || {};
                    const headerDefinition = header.column.columnDef.header;
                    const headerLabel = getColumnLabel(header.column);
                    return (
                      <TableCell
                        key={header.id}
                        data-column-id={header.column.id}
                        data-column-size={header.getSize()}
                        sortDirection={sortDirection || false}
                        sx={{
                          userSelect: "none",
                          whiteSpace: "nowrap",
                          width: header.getSize(),
                          minWidth: header.getSize(),
                          maxWidth: header.getSize(),
                          position: "sticky",
                          top: 0,
                          left: columnMeta.pinned ? columnMeta.stickyLeft : "auto",
                          zIndex: columnMeta.pinned ? 4 : 3,
                          pr: 1.5,
                          bgcolor: "background.paper",
                          boxShadow:
                            header.column.id === "patientId"
                              ? (muiTheme) => `2px 0 4px ${alpha(muiTheme.palette.common.black, 0.1)}`
                              : "none",
                        }}
                      >
                        {canSort ? (
                          <TableSortLabel
                            active={Boolean(sortDirection)}
                            direction={sortDirection || "asc"}
                            onClick={header.column.getToggleSortingHandler()}
                            aria-label={`Sort ${headerLabel} on current page`}
                            title={`Sort ${headerLabel} on current page`}
                          >
                            {flexRender(headerDefinition, header.getContext())}
                          </TableSortLabel>
                        ) : (
                          flexRender(headerDefinition, header.getContext())
                        )}
                        {header.column.getCanResize() ? (
                          <Box
                            role="separator"
                            tabIndex={0}
                            aria-label={`Resize ${headerLabel} column`}
                            aria-orientation="vertical"
                            aria-valuemin={getColumnLimits(header.column).min}
                            aria-valuemax={getColumnLimits(header.column).max}
                            aria-valuenow={header.column.getSize()}
                            data-testid={`patient-grid-column-resizer-${header.column.id}`}
                            onMouseDown={(event) => {
                              event.stopPropagation();
                              header.getResizeHandler()(event);
                            }}
                            onTouchStart={(event) => {
                              event.stopPropagation();
                              header.getResizeHandler()(event);
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                                return;
                              }

                              event.preventDefault();
                              event.stopPropagation();
                              const direction = event.key === "ArrowRight" ? 1 : -1;
                              const step = event.shiftKey ? 25 : 10;
                              resizeColumn(header.column, direction * step);
                            }}
                            sx={{
                              position: "absolute",
                              top: 0,
                              right: -5,
                              height: "100%",
                              width: 10,
                              cursor: "col-resize",
                              touchAction: "none",
                              zIndex: 2,
                              "&:focus-visible": {
                                outline: "2px solid",
                                outlineColor: "primary.main",
                                outlineOffset: -2,
                              },
                              "&::after": {
                                content: '""',
                                position: "absolute",
                                top: "20%",
                                bottom: "20%",
                                left: "50%",
                                transform: "translateX(-50%)",
                                width: 2,
                                borderRadius: 999,
                                bgcolor: header.column.getIsResizing()
                                  ? "primary.main"
                                  : alpha(theme.palette.text.primary, 0.18),
                              },
                            }}
                          />
                        ) : null}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableHead>

            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={visibleColumnCount || totalColumnCount} align="center" sx={{ py: 3 }}>
                    <Stack direction="row" alignItems="center" justifyContent="center" spacing={1}>
                      <CircularProgress size={16} />
                      <Typography color="text.secondary">Loading patient details...</Typography>
                    </Stack>
                  </TableCell>
                </TableRow>
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={visibleColumnCount || totalColumnCount} align="center" sx={{ py: 2.5 }}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      alignItems="center"
                      justifyContent="center"
                      spacing={1}
                    >
                      <Typography color="error.main">{String(error || "Failed to load patient details.")}</Typography>
                      <Button size="small" variant="outlined" onClick={onRetry}>
                        Retry
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ) : (
                table
                  .getRowModel()
                  .rows.map((row, rowIndex) => (
                    <PatientGridRow
                      key={row.id}
                      row={row}
                      rowIndex={rowIndex}
                      columnCount={visibleColumnCount}
                      onToggleExpansion={toggleRowExpansion}
                      onPatientOpen={onPatientOpen}
                      onDetailContextMenu={handleDetailRowContextMenu}
                    />
                  ))
              )}

              {!isLoading && !error && table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={visibleColumnCount || totalColumnCount} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No patients match your search.</Typography>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </TableContainer>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ xs: "flex-start", sm: "center" }}
          justifyContent="space-between"
          spacing={0.5}
        >
          <Typography variant="caption" color="text.secondary" sx={{ px: 1, py: { xs: 1, sm: 0 } }}>
            Search, sort, and export apply to this loaded page.
          </Typography>
          <TablePagination
            component="div"
            count={safeTotalCohortCount}
            page={safeCurrentPage}
            rowsPerPage={safePageSize}
            rowsPerPageOptions={[safePageSize]}
            onPageChange={(_, nextPage) => onPageChange(nextPage)}
            // While the first page of a new cohort loads the count is not known yet,
            // so don't claim "0 of 0 patients".
            labelDisplayedRows={({ from, to, count }) =>
              isLoading && !count
                ? "Loading patients…"
                : `${from}\u2013${to} of ${Number(count || 0).toLocaleString()} patients`
            }
            backIconButtonProps={{ disabled: isLoading || safeCurrentPage <= 0 }}
            nextIconButtonProps={{
              disabled: isLoading || safeTotalPages <= 0 || safeCurrentPage >= Math.max(0, safeTotalPages - 1),
            }}
            sx={{
              ml: { sm: "auto" },
              ".MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows": {
                color: "text.secondary",
              },
            }}
          />
        </Stack>
      </Box>

      {/* Right-click context menu on detail rows */}
      <Menu
        open={Boolean(contextMenu)}
        onClose={handleContextMenuClose}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
      >
        {contextMenu && Array.isArray(openPatientIds) && openPatientIds.includes(contextMenu.patientId) ? (
          [
            <MenuItem
              key="goto"
              onClick={() => {
                onPatientOpen?.(contextMenu.patientId);
                handleContextMenuClose();
              }}
            >
              Go to tab
            </MenuItem>,
            <Divider key="divider" />,
            <MenuItem
              key="open"
              onClick={() => {
                onPatientOpen?.(contextMenu.patientId);
                handleContextMenuClose();
              }}
            >
              Open in new tab
            </MenuItem>,
          ]
        ) : (
          <MenuItem
            onClick={() => {
              onPatientOpen?.(contextMenu?.patientId);
              handleContextMenuClose();
            }}
          >
            Open in new tab
          </MenuItem>
        )}
      </Menu>
    </Box>
  );

  if (embedded) {
    return (
      <Box
        data-testid="patient-grid-embedded"
        sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}
      >
        {content}
      </Box>
    );
  }

  return (
    <Card
      elevation={0}
      sx={{
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <CardContent sx={{ pb: 1 }}>{content}</CardContent>
    </Card>
  );
}

const summaryValueShape = PropTypes.shape({
  display: PropTypes.string,
  full: PropTypes.string,
  overflow: PropTypes.number,
});

PatientGrid.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      patientId: PropTypes.string,
      docCount: PropTypes.number,
      ageAtDx: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      gender: PropTypes.string,
      race: PropTypes.string,
      ethnicity: PropTypes.string,
      cancerType: PropTypes.string,
      stage: PropTypes.string,
      stageSortRank: PropTypes.number,
      grade: PropTypes.string,
      activeDx: PropTypes.string,
      activeDxMeta: PropTypes.shape({
        name: PropTypes.string,
        historic: PropTypes.bool,
        uncertain: PropTypes.bool,
      }),
      attributeSummaries: PropTypes.objectOf(summaryValueShape),
      _raw: PropTypes.object,
    })
  ),
  cohortSize: PropTypes.number,
  totalCohortCount: PropTypes.number,
  totalPages: PropTypes.number,
  currentPage: PropTypes.number,
  pageSize: PropTypes.number,
  onPageChange: PropTypes.func,
  isLoading: PropTypes.bool,
  error: PropTypes.string,
  onRetry: PropTypes.func,
  embedded: PropTypes.bool,
  title: PropTypes.string,
  subtitle: PropTypes.string,
  collapsible: PropTypes.bool,
  expanded: PropTypes.bool,
  onToggleExpanded: PropTypes.func,
  compactHeader: PropTypes.bool,
  toggleButtonTestId: PropTypes.string,
  collapsiblePanelId: PropTypes.string,
  collapsedHeaderSummary: PropTypes.node,
  onPatientOpen: PropTypes.func,
  openPatientIds: PropTypes.arrayOf(PropTypes.string),
};

// Memoized so the patient grid only re-renders when its props actually change
// (e.g. the selected-patient set), not on every parent re-render.
export default React.memo(PatientGrid);
