import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useId } from "react";
import PropTypes from "prop-types";
import { compositeColor } from "../utils/colorContrast";
import { countRender, profilePropsComparator, useRenderCause } from "../utils/renderProfile";
import { Box, Menu, MenuItem, Tooltip, Typography, useTheme } from "@mui/material";
import PatientSummaryTooltip from "./PatientSummaryTooltip";
import BarFilterHeader from "./horizontalBarFilter/BarFilterHeader";
import SelectedValueChips from "./horizontalBarFilter/SelectedValueChips";
import {
  HIERARCHY_CHILD_INDENT,
  HIERARCHY_ICON_HIT_WIDTH,
  LEFT_PADDING,
  RIGHT_PADDING,
  MIN_CARD_LIST_ROWS,
  MIN_TARGET_SIZE,
  computeCardChipsLayout,
  computeChartGeometry,
  computeListRowLayout,
  computeSelectedChipsLayout,
  computeSelectedSectionLayout,
  countRowsInView,
  createCustomSortIndexMap,
  formatCountLabel,
  getSelectedRowsInPickOrder,
  normalizeChartData,
  partitionRowsBySelection,
  doPatientDotsFit,
  getPatientDotRingWidth,
  getPatientDotStep,
  shouldShowPatientDots,
  sortChartData,
  sumRowCounts,
  toDotPatientIds,
  truncateLabel,
} from "./horizontalBarFilter/horizontalBarFilterModel";
import {
  DISABLED_FILTER_ROW_EXPLANATION,
  DISABLED_NOT_DOCUMENTED_EXPLANATION,
  describeCardTotal,
  describeFilterRowCount,
} from "../constants/uiExplanations";
import { TYPE } from "../constants/typography";
import { NOT_DOCUMENTED_LABEL } from "../constants/notDocumented";

const SORT_MODES = ["value-desc", "value-asc", "alpha-asc", "alpha-desc"];
const VALUE_SORT_MODES = ["value-desc", "value-asc"];
const SORT_MODE_LABELS = {
  "value-desc": "count: highest first",
  "value-asc": "count: lowest first",
  "alpha-asc": "value: A to Z",
  "alpha-desc": "value: Z to A",
};
const DEFAULT_SORT_MODE = "alpha-asc";
const DEFAULT_TITLE = "Horizontal Bar Filter";
const NOOP = () => {};

// How long the patient summary waits before it opens, and how long it stays once the pointer leaves
// the dot, so there is time to move onto it.
const SUMMARY_OPEN_DELAY_MS = 200;
const SUMMARY_CLOSE_DELAY_MS = 300;

// Focus from the keyboard, not from a click.
function isKeyboardFocus(element) {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

const FALLBACK_CHART_WIDTH = 780;
const MIN_CHART_WIDTH = 160;
// The list's 1px border, top and bottom.
const LIST_BORDER_HEIGHT = 2;
const MIN_BAR_REGION_SCALE = 0.2;
// Width of a character of the "Not documented" row's name, in bold, as a share of the font size.
const NOT_DOCUMENTED_CHARACTER_WIDTH = 0.54;

const visuallyHiddenStyles = {
  position: "absolute",
  // "1px", not 1: MUI's sx treats a bare 1 on width/height as 100%, which makes
  // the hidden text full-width and pushes a horizontal scrollbar onto the page.
  width: "1px",
  height: "1px",
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

function joinClassNames(...values) {
  return values
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ");
}

function clampFontScale(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 1;
  }
  return Math.max(0.5, Math.min(2, numericValue));
}

function clampBarRegionScale(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 1;
  }
  return Math.max(MIN_BAR_REGION_SCALE, Math.min(1, numericValue));
}

function getNextSortMode(currentMode, modes) {
  const currentIndex = modes.indexOf(currentMode);
  if (currentIndex < 0) {
    return modes[0];
  }
  return modes[(currentIndex + 1) % modes.length];
}

function createFallbackPatientSummary(patientId) {
  const normalizedPatientId = String(patientId || "").trim();
  return {
    patientId: normalizedPatientId,
    docCount: 0,
    activeDx: [],
    negatedDx: [],
    staging: [],
    biomarkers: [],
    procedures: [],
    treatments: [],
    activeFindings: [],
    negatedFindings: [],
  };
}

function getSortDimension(mode) {
  return String(mode).startsWith("alpha") ? "instance" : "count";
}

function getSortModesForDimension(dimension, availableModes) {
  const preferredModes =
    dimension === "instance" ? ["alpha-asc", "alpha-desc"] : ["value-desc", "value-asc"];
  const filteredModes = preferredModes.filter((mode) => availableModes.includes(mode));

  return filteredModes.length > 0 ? filteredModes : availableModes;
}

function getDefaultSortModeForDimension(dimension, availableModes) {
  const preferredModes =
    dimension === "instance" ? ["alpha-asc", "alpha-desc"] : ["value-desc", "value-asc"];
  const nextMode = preferredModes.find((mode) => availableModes.includes(mode));

  return nextMode || availableModes[0];
}

function findRowOverlay(container, label) {
  const overlays = container?.querySelectorAll?.(".horizontal-bar-filter-row-overlay");
  if (!overlays) {
    return null;
  }
  return Array.from(overlays).find((node) => node.getAttribute("data-row-label") === label) || null;
}

// Rows just outside the visible part of a long list are drawn too, so the first row is not enough.
function findFirstRowInView(viewport) {
  const top = viewport?.getBoundingClientRect().top;
  return Array.from(viewport?.querySelectorAll(".horizontal-bar-filter-row-overlay[tabindex='0']") || []).find(
    (node) => node.getBoundingClientRect().top >= top
  );
}

/**
 * The full label of a row. It follows the mouse, or sits above the row when the keyboard opens it:
 * the keyboard has no pointer, so the label would otherwise be at the page's corner.
 */
function RowLabelTooltip({ label, children }) {
  // The row, while the keyboard has its label open.
  const [keyboardAnchor, setKeyboardAnchor] = useState(null);

  return (
    <Tooltip
      title={label}
      placement="top"
      describeChild
      followCursor
      onOpen={(event) => setKeyboardAnchor(event.type === "focus" ? event.currentTarget : null)}
      PopperProps={keyboardAnchor ? { anchorEl: keyboardAnchor } : undefined}
      enterDelay={0}
      enterNextDelay={0}
      enterTouchDelay={0}
    >
      {children}
    </Tooltip>
  );
}

RowLabelTooltip.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.element.isRequired,
};

function HorizontalBarFilter({
  title = "",
  data = [],
  listedLabels = null,
  selectedValues = [],
  // Keeps selected values in their place in a long list and names them in a strip under it, instead
  // of moving them into a container above it.
  keepSelectedInPlace = false,
  onSelectionChange,
  onRowToggleExpand,
  onSortDimensionChange = NOOP,
  onSortModeChange,
  height,
  fillContainer = false,
  fontScale = 1,
  defaultExpanded = true,
  defaultSort = DEFAULT_SORT_MODE,
  sortValuesOnly = false,
  showTitle = true,
  allowCollapse = true,
  showSortDimensionToggle = false,
  showSortCycleButton = true,
  customSortOrder = [],
  inlinePatientIdsThreshold = 0,
  showBarBehindDots = false,
  barLengthMode = "scaled",
  barLengthTotal = null,
  patientCount = null,
  patientsWithValue = null,
  getPatientSummary,
  onOpenPatientDocumentView,
  barRegionScale = 1,
  labelColumnMaxShare = undefined,
  density = "standard",
  className = "",
  sectionLabel = "",
}) {
  countRender("hbf");
  const isCompactDensity = density === "compact";
  const theme = useTheme();
  const generatedId = useId();
  const chartRegionId = `${generatedId}-chart-region`;
  const selectedHeaderId = `${generatedId}-selected-header`;
  const summaryTooltipId = `${generatedId}-patient-summary`;

  const availableSortModes = useMemo(
    () => (sortValuesOnly ? VALUE_SORT_MODES : SORT_MODES),
    [sortValuesOnly]
  );
  const safeFontScale = clampFontScale(fontScale);
  const safeBarRegionScale = clampBarRegionScale(barRegionScale);
  const [isExpanded, setIsExpanded] = useState(Boolean(defaultExpanded));
  const [sortMode, setSortMode] = useState(
    availableSortModes.includes(defaultSort) ? defaultSort : availableSortModes[0]
  );
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const chartContainerRef = useRef(null);
  // Wraps the Selected container and the scrolling list, so its height is the
  // room the two share and does not change when a value moves between them.
  const chartFrameRef = useRef(null);
  const selectedScrollerRef = useRef(null);
  const [hasHiddenChips, setHasHiddenChips] = useState(false);
  const scrollFrameRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(FALLBACK_CHART_WIDTH);
  const [frameClientHeight, setFrameClientHeight] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [hoveredRowLabel, setHoveredRowLabel] = useState(null);
  const [focusedRowLabel, setFocusedRowLabel] = useState(null);
  const hoverTimerRef = useRef(null);
  const hoverRequestIdRef = useRef(0);
  const summaryCloseTimerRef = useRef(null);
  const hoveredDotKeyRef = useRef("");
  // The patients of a row whose dots are too close together to be clicked one by one.
  const [patientListState, setPatientListState] = useState({
    open: false,
    anchorEl: null,
    rowLabel: "",
    description: "",
    patientIds: [],
    nearestIndex: 0,
  });
  // The row that was just toggled. Toggling moves it between the list and the
  // Selected container, so focus and scroll positions are settled after the
  // move. The counter makes that effect run even when the row did not move.
  const pendingToggleRef = useRef(null);
  const [toggleRequest, setToggleRequest] = useState(0);
  const lastToggledLabelRef = useRef(null);
  // The chip to focus once a removed one is gone, so the keyboard keeps its place.
  const pendingChipFocusRef = useRef(null);
  const previousListHeightRef = useRef(0);
  const [summaryTooltipState, setSummaryTooltipState] = useState({
    open: false,
    anchorEl: null,
    summaryData: null,
    pinned: false,
  });
  useRenderCause("hbf", {
    data,
    selectedValues,
    onSelectionChange,
    onRowToggleExpand,
    fontScale,
    customSortOrder,
    density,
    getPatientSummary,
    theme,
    chartWidth,
    frameClientHeight,
    scrollTop,
    hoveredRowLabel,
    focusedRowLabel,
    sortMode,
    isExpanded,
    summaryTooltipState,
  });
  const isChartExpanded = allowCollapse ? isExpanded : true;
  const sortDimension = getSortDimension(sortMode);
  const sortModesForCurrentDimension = getSortModesForDimension(
    sortDimension,
    availableSortModes
  );

  // Measure the chart container BEFORE paint. chartWidth starts at a fallback
  // (FALLBACK_CHART_WIDTH) and the entire SVG geometry — bar start/width, count
  // column position — is derived from it. If this ran as a post-paint useEffect,
  // the chart would paint once at the fallback geometry and then snap to the
  // measured width a frame later (the "bars jump into place after the cards
  // appear" flash). useLayoutEffect resolves the real width before the first
  // paint, so the chart's initial paint already uses the correct layout. The
  // ResizeObserver below still handles later container resizes.
  useLayoutEffect(() => {
    const element = chartContainerRef.current;
    const frame = chartFrameRef.current;
    if (!element || !frame) {
      return undefined;
    }

    const updateSize = () => {
      // The minimum stands in for a container with no width yet. A chart drawn wider than its
      // container would have its counts cut off.
      const measuredWidth = Math.floor(element.clientWidth);
      setChartWidth(measuredWidth > 0 ? measuredWidth : MIN_CHART_WIDTH);
      setFrameClientHeight(Math.max(0, Math.floor(frame.clientHeight - LIST_BORDER_HEIGHT)));
    };

    updateSize();

    if (typeof ResizeObserver !== "undefined") {
      const resizeObserver = new ResizeObserver(updateSize);

      resizeObserver.observe(element);
      resizeObserver.observe(frame);

      return () => {
        resizeObserver.disconnect();
      };
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", updateSize);
      return () => {
        window.removeEventListener("resize", updateSize);
      };
    }

    return undefined;
  }, [isChartExpanded]);

  useEffect(() => {
    if (availableSortModes.includes(sortMode)) {
      return;
    }
    setSortMode(availableSortModes[0]);
  }, [availableSortModes, sortMode]);
  useEffect(() => {
    if (typeof onSortModeChange !== "function") {
      return;
    }
    onSortModeChange(sortMode);
  }, [onSortModeChange, sortMode]);

  const clearHoverTimer = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };
  const clearSummaryCloseTimer = () => {
    if (summaryCloseTimerRef.current) {
      clearTimeout(summaryCloseTimerRef.current);
      summaryCloseTimerRef.current = null;
    }
  };
  const clearScrollFrame = () => {
    if (!scrollFrameRef.current) {
      return;
    }
    if (typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(scrollFrameRef.current);
    } else {
      clearTimeout(scrollFrameRef.current);
    }
    scrollFrameRef.current = null;
  };

  useEffect(
    () => () => {
      clearHoverTimer();
      clearSummaryCloseTimer();
      clearScrollFrame();
    },
    []
  );

  const normalizedData = useMemo(() => normalizeChartData(data), [data]);
  const hasHierarchyRows = useMemo(
    () =>
      normalizedData.some(
        (row) =>
          row.isRolledUp || row.isExpandable || row.isChild || row.isExpandedParent
      ),
    [normalizedData]
  );
  const showColumnSortHeader =
    showSortDimensionToggle &&
    availableSortModes.some((mode) => mode.startsWith("alpha")) &&
    availableSortModes.some((mode) => mode.startsWith("value"));
  const showSortCycleControl = showSortCycleButton;
  const safeSelectedValues = useMemo(
    () => (Array.isArray(selectedValues) ? selectedValues : []),
    [selectedValues]
  );
  const selectedSet = useMemo(() => new Set(safeSelectedValues), [safeSelectedValues]);
  const hasSelections = selectedSet.size > 0;
  const isInteractive = typeof onSelectionChange === "function";
  const customSortIndexMap = useMemo(
    () => createCustomSortIndexMap(customSortOrder),
    [customSortOrder]
  );

  const sortedData = useMemo(
    () => sortChartData(normalizedData, { sortMode, customSortIndexMap, hasHierarchyRows }),
    [customSortIndexMap, hasHierarchyRows, normalizedData, sortMode]
  );

  const maxValue = useMemo(
    () => sortedData.reduce((currentMax, row) => (row.isNotDocumented ? currentMax : Math.max(currentMax, row.value)), 0),
    [sortedData]
  );
  // Absolute bars need the dataset total; until it has loaded they stay scaled.
  const isAbsoluteBarLength =
    barLengthMode === "absolute" && Number.isFinite(barLengthTotal) && barLengthTotal > 0;
  const barLengthDenominator = isAbsoluteBarLength ? barLengthTotal : maxValue;
  const maxLabelLength = useMemo(
    () => sortedData.reduce((currentMax, row) => Math.max(currentMax, row.displayLabel.length), 0),
    [sortedData]
  );
  const { totalLabel, totalSum } = useMemo(() => {
    const sums = sumRowCounts(sortedData);
    return { totalLabel: formatCountLabel(sums.total, sums.included), totalSum: sums.total };
  }, [sortedData]);
  // Not a row kept from another source of the Cancer card, which is named after that source.
  const notDocumentedRow = sortedData.find((row) => row.isNotDocumented && row.displayLabel === NOT_DOCUMENTED_LABEL);
  const totalExplanation = describeCardTotal({
    total: totalSum,
    patientCount: patientCount ?? Number.NaN,
    patientsWithValue: patientsWithValue ?? Number.NaN,
    notDocumentedCount: notDocumentedRow
      ? formatCountLabel(notDocumentedRow.value, notDocumentedRow.includedValue)
      : undefined,
  });
  const maxCountLabelLength = useMemo(
    () =>
      sortedData.reduce(
        (currentMax, row) => Math.max(currentMax, formatCountLabel(row.value, row.includedValue).length),
        0
      ),
    [sortedData]
  );

  // Density- and font-scale-aware SVG layout math lives in computeChartGeometry
  // (pure + unit-tested). The viewport/virtualization derivations below stay
  // here because they depend on live scroll/measurement state.
  const {
    textFontSize,
    rowHeight: naturalRowHeight,
    barHeight,
    dotRadius,
    dotHitRadius,
    countColumnWidth,
    columnGap,
    countColumnStartX,
    labelColumnWidth,
    barStartX,
    barMaxWidth,
    maxLabelCharacters,
    columnHeaderHeight,
    columnHeaderFontSize,
    verticalPaddingTop,
    calculatedHeight,
  } = computeChartGeometry({
    isCompactDensity,
    safeFontScale,
    safeBarRegionScale,
    chartWidth,
    maxLabelLength,
    maxCountLabelLength,
    hasHierarchyRows,
    rowCount: sortedData.length,
    labelColumnMaxShare,
  });
  const viewportHeight = fillContainer
    ? undefined
    : typeof height === "number" && height > 0
      ? height
      : Math.min(calculatedHeight, 420);
  // The height the Selected container and the list share.
  const sharedHeight = fillContainer
    ? frameClientHeight || Math.min(calculatedHeight, 420)
    : viewportHeight;
  // The test is on all the rows, so neither the Selected container nor a search changes the answer.
  const isScrollable = calculatedHeight > sharedHeight;
  // In a filter long enough to scroll, selected values leave the list for a
  // container above it that does not scroll with it. A filter that fits keeps
  // its order, because every selected row is already on screen. They stay rows
  // while they all fit; past that they become chips, so all of them can be seen.
  const selectedGroups = useMemo(
    () => partitionRowsBySelection(sortedData, selectedSet),
    [selectedSet, sortedData]
  );
  const pinsSelectedRows =
    !keepSelectedInPlace && selectedGroups.selectedRows.length > 0 && isScrollable;
  // Kept in place, a selected row can be scrolled out of view, so the strip names all of them.
  const stripRows = useMemo(
    () =>
      keepSelectedInPlace && isScrollable && safeSelectedValues.length > 0
        ? getSelectedRowsInPickOrder(sortedData, safeSelectedValues)
        : [],
    [isScrollable, keepSelectedInPlace, safeSelectedValues, sortedData]
  );
  // The height is fixed, so the two share it evenly.
  const minListRows = Math.max(MIN_CARD_LIST_ROWS, Math.ceil(sharedHeight / naturalRowHeight / 2));
  const listChromeHeight = calculatedHeight - sortedData.length * naturalRowHeight;
  const selectedRowsSection = computeSelectedSectionLayout({
    selectedRowCount: pinsSelectedRows ? selectedGroups.selectedRows.length : 0,
    rowHeight: naturalRowHeight,
    sharedHeight,
    listContentHeight: Math.max(1, selectedGroups.otherRows.length) * naturalRowHeight + listChromeHeight,
    isCompactDensity,
    minListRows,
  });
  const usesSelectedChips = !selectedRowsSection.fitsAllRows;
  const { selectedRows, otherRows } = useMemo(() => {
    if (!usesSelectedChips) {
      return selectedGroups;
    }
    return {
      selectedRows: sortedData.filter((row) => selectedSet.has(row.label)),
      otherRows: partitionRowsBySelection(sortedData, selectedSet, { wholeGroupsOnly: true }).otherRows,
    };
  }, [selectedGroups, selectedSet, sortedData, usesSelectedChips]);
  const listedLabelSet = useMemo(
    () => (listedLabels ? new Set([...listedLabels].map((label) => String(label).trim())) : null),
    [listedLabels]
  );
  const listRows = useMemo(() => {
    const rows = pinsSelectedRows ? otherRows : sortedData;
    return listedLabelSet ? rows.filter((row) => listedLabelSet.has(row.label)) : rows;
  }, [listedLabelSet, otherRows, pinsSelectedRows, sortedData]);
  const selectedValueCount = useMemo(
    () => selectedRows.filter((row) => selectedSet.has(row.label)).length,
    [selectedRows, selectedSet]
  );
  // At least one row high, to leave room for the "no values" message.
  const naturalChartHeight = Math.max(1, listRows.length) * naturalRowHeight + listChromeHeight;
  const selectedSection = usesSelectedChips
    ? computeSelectedChipsLayout({
        chipLabels: selectedRows.map(
          (row) => `${row.displayLabel} ${formatCountLabel(row.value, row.includedValue)}`
        ),
        chartWidth,
        textFontSize,
        rowHeight: naturalRowHeight,
        sharedHeight,
        listContentHeight: naturalChartHeight,
        isCompactDensity,
        minListRows,
      })
    : selectedRowsSection;
  const cardChipsLayout = computeCardChipsLayout(naturalRowHeight);
  const listRoomHeight = Math.max(0, sharedHeight - selectedSection.outerHeight);
  const { listHeight: listViewportHeight, rowHeight } = isScrollable
    ? computeListRowLayout({
        availableHeight: listRoomHeight,
        rowHeight: naturalRowHeight,
        verticalPaddingTop,
        rowCount: listRows.length,
        fillsRoom: fillContainer && !pinsSelectedRows,
      })
    : { listHeight: listRoomHeight, rowHeight: naturalRowHeight };
  const rowsHeight = verticalPaddingTop + Math.max(1, listRows.length) * rowHeight;
  const hasRowsOutOfView = isScrollable && rowsHeight > listViewportHeight + 1;
  // A list that shows all of its rows by filling its room exactly has none left for the padding
  // under the last one.
  const chartHeight =
    isScrollable && !hasRowsOutOfView
      ? Math.min(naturalChartHeight, listViewportHeight)
      : rowsHeight + listChromeHeight - verticalPaddingTop;
  const shouldVirtualizeRows =
    listRows.length > 30 && listViewportHeight > 0 && chartHeight > listViewportHeight;
  const visibleRowRange = useMemo(() => {
    if (!shouldVirtualizeRows) {
      return { start: 0, end: listRows.length };
    }

    const overscanRows = 4;
    const firstVisibleRow = Math.floor(
      Math.max(0, scrollTop - verticalPaddingTop) / Math.max(1, rowHeight)
    );
    const visibleRowCount = Math.ceil(listViewportHeight / Math.max(1, rowHeight));
    const start = Math.max(0, firstVisibleRow - overscanRows);
    const end = Math.min(listRows.length, firstVisibleRow + visibleRowCount + overscanRows);

    return { start, end };
  }, [
    listRows.length,
    listViewportHeight,
    rowHeight,
    scrollTop,
    shouldVirtualizeRows,
    verticalPaddingTop,
  ]);
  // How many rows the list shows at a time. It does not depend on the scroll position.
  const shownRowCount = hasRowsOutOfView
    ? countRowsInView({
        rowCount: listRows.length,
        listHeight: listViewportHeight,
        rowHeight,
        verticalPaddingTop,
      })
    : listRows.length;
  // The line under the list counts the values, which the patients without one are not.
  const listedValueCount = listRows.filter((row) => !row.isNotDocumented).length;
  // The row with the focus stays drawn when it is scrolled out of view. Removing it would drop the
  // focus, and the arrow keys and Tab would lose their place (WCAG 2.4.3).
  const [heldRowLabel, setHeldRowLabel] = useState(null);
  const visibleRows = useMemo(() => {
    const { start, end } = visibleRowRange;
    const rows = listRows.slice(start, end).map((row, offset) => ({ row, index: start + offset }));
    const heldIndex =
      heldRowLabel === null ? -1 : listRows.findIndex((row) => row.label === heldRowLabel);
    if (heldIndex >= 0 && heldIndex < start) {
      rows.unshift({ row: listRows[heldIndex], index: heldIndex });
    } else if (heldIndex >= end) {
      rows.push({ row: listRows[heldIndex], index: heldIndex });
    }
    return rows;
  }, [heldRowLabel, listRows, visibleRowRange]);
  const handleListFocus = (event) => {
    setIsListFocused(event.target === event.currentTarget);
    if (!shouldVirtualizeRows) {
      return;
    }
    const row = event.target.closest?.(".horizontal-bar-filter-row");
    const label = row
      ?.querySelector(".horizontal-bar-filter-row-overlay")
      ?.getAttribute("data-row-label");
    setHeldRowLabel(label ?? null);
  };
  const handleListBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsListFocused(false);
      setHeldRowLabel(null);
    }
  };

  // Theme custom tokens
  const custom = theme.custom || {};
  const barTrackColor = custom.barTrack || "transparent";
  const patientDotHaloColor = compositeColor(
    theme.palette.background.paper,
    theme.palette.background.default
  );
  const barFillColor = custom.barFill || theme.palette.primary.main;
  const barActiveColor = custom.barActive || theme.palette.primary.main;
  const barMinWidth = parseInt(custom.barMinWidth, 10) || 3;
  const selectedLabelWeight = custom.selectedLabelWeight || 600;
  const selectedCountColor = custom.selectedCountColor || theme.palette.primary.light;
  const countFontFamily = custom.countFontFamily || "inherit";
  const categoryLabelColor = custom.categoryLabelColor || theme.palette.text.primary;
  const focusRing = custom.focusRing || theme.palette.primary.main;
  const focusRingWidth = Number.parseFloat(custom.focusRingWidth) || 2;
  const rowHoverFill = custom.rowHoverBg || (
    theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.04)"
  );
  const sortIconActiveColor = custom.barActive || theme.palette.primary.main;
  const sortIconInactiveColor = theme.palette.text.disabled || theme.palette.text.secondary;

  const stripeFill =
    theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.04)";
  const selectedRowFill = custom.rowHoverBg || (
    theme.palette.mode === "dark" ? "rgba(144, 202, 249, 0.16)" : "rgba(25, 118, 210, 0.14)"
  );
  const selectedHeaderFill = theme.palette.action.hover;
  const selectedHeaderTextColor = theme.palette.text.secondary;
  const currentSortLabel = SORT_MODE_LABELS[sortMode];
  const nextSortMode = getNextSortMode(sortMode, sortModesForCurrentDimension);
  const nextSortLabel = SORT_MODE_LABELS[nextSortMode];
  const sortButtonLabel = `Currently sorted ${currentSortLabel}. Click to sort ${nextSortLabel}.`;
  const isAscending = String(sortMode).endsWith("asc");
  const activeDirectionGlyph = isAscending ? "\u25b2" : "\u25bc";

  const resolvedTitle = String(title || "").trim();
  const showInlineTitle = showTitle && resolvedTitle.length > 0;
  const shouldRenderHeaderRow = allowCollapse || showInlineTitle || showSortCycleControl;
  const chartAriaLabel = resolvedTitle ? `${resolvedTitle} horizontal bar chart` : DEFAULT_TITLE;
  // Qualify the region landmark with its section so charts that share a title
  // across sections (e.g. two "Tissue" filters) stay uniquely named — otherwise
  // axe's landmark-unique rule flags the collision.
  const resolvedSectionLabel = String(sectionLabel || "").trim();
  const chartRegionAriaLabel = resolvedTitle
    ? resolvedSectionLabel
      ? `${resolvedTitle} chart region, ${resolvedSectionLabel}`
      : `${resolvedTitle} chart region`
    : "Horizontal bar chart region";
  const toggleButtonLabel = resolvedTitle
    ? `${isChartExpanded ? "Collapse" : "Expand"} ${resolvedTitle} chart`
    : `${isChartExpanded ? "Collapse" : "Expand"} chart`;

  const handleToggleExpanded = () => {
    if (!allowCollapse) {
      return;
    }
    setIsExpanded((previousState) => !previousState);
  };

  const handleSortClick = () => {
    const nextMode = getNextSortMode(sortMode, sortModesForCurrentDimension);
    setSortMode(nextMode);
    setSortAnnouncement(`Sort order changed to ${SORT_MODE_LABELS[nextMode]}.`);
  };

  const handleColumnSortClick = (nextDimension) => {
    if (!nextDimension) {
      return;
    }

    const modesForDimension = getSortModesForDimension(nextDimension, availableSortModes);
    if (modesForDimension.length === 0) {
      return;
    }

    const nextMode =
      nextDimension === sortDimension
        ? getNextSortMode(sortMode, modesForDimension)
        : getDefaultSortModeForDimension(nextDimension, availableSortModes);
    setSortMode(nextMode);
    setSortAnnouncement(`Sort order changed to ${SORT_MODE_LABELS[nextMode]}.`);

    if (nextDimension !== sortDimension) {
      onSortDimensionChange(nextDimension);
    }
  };
  const handleViewportScroll = (event) => {
    // Only virtualized rows depend on the scroll position.
    if (!shouldVirtualizeRows) {
      return;
    }

    const nextScrollTop = Number(event.currentTarget?.scrollTop) || 0;
    const schedule =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame
        : (callback) => setTimeout(callback, 0);
    clearScrollFrame();
    scrollFrameRef.current = schedule(() => {
      scrollFrameRef.current = null;
      setScrollTop((previousScrollTop) =>
        Math.abs(previousScrollTop - nextScrollTop) <= 1 ? previousScrollTop : nextScrollTop
      );
    });
  };

  const handleToggleSelection = (label, { isKeyboard = false, hadFocus = isKeyboard } = {}) => {
    if (!isInteractive) {
      return;
    }

    const isSelecting = !selectedSet.has(label);
    const nextValues = isSelecting
      ? [...new Set([...safeSelectedValues, label])]
      : safeSelectedValues.filter((value) => value !== label);
    if (keepSelectedInPlace) {
      // The row stays where it is, so scroll, focus and hover have nothing to catch up with.
      lastToggledLabelRef.current = label;
      onSelectionChange(nextValues);
      return;
    }

    // The list row to hold still while the toggled one moves out of or into the
    // list: the next row down when selecting, so the values still to be read
    // stay put, and the top visible row when removing.
    const viewportScrollTop = Number(chartContainerRef.current?.scrollTop) || 0;
    let anchorIndex = Math.ceil(Math.max(0, viewportScrollTop - verticalPaddingTop) / rowHeight);
    if (isSelecting) {
      const nextSelectedSet = new Set(nextValues);
      const remainingLabels = new Set(
        partitionRowsBySelection(sortedData, nextSelectedSet, {
          wholeGroupsOnly: usesSelectedChips,
        }).otherRows.map((row) => row.label)
      );
      const toggledIndex = listRows.findIndex((row) => row.label === label);
      anchorIndex = listRows.findIndex(
        (row, index) => index > toggledIndex && remainingLabels.has(row.label)
      );
    }

    lastToggledLabelRef.current = label;
    pendingToggleRef.current = {
      label,
      isKeyboard,
      hadFocus,
      wasSelected: !isSelecting,
      anchorLabel: listRows[anchorIndex]?.label,
      anchorIndex,
      // A list at its top stays there, so its first values are not hidden.
      holdsScroll: viewportScrollTop > 0,
      sectionHeight: selectedSection.outerHeight,
    };
    setToggleRequest((request) => request + 1);
    // The row leaves the pointer without a mouseleave when it moves.
    setHoveredRowLabel(null);

    onSelectionChange(nextValues);
  };

  const handleStripChipRemove = (event, label) => {
    // The second click of a double-click lands on the chip that moved into the removed one's place.
    if (event.type === "click" && event.detail > 1 && lastToggledLabelRef.current !== label) {
      return;
    }
    const index = stripRows.findIndex((row) => row.label === label);
    pendingChipFocusRef.current = {
      removedLabel: label,
      nextLabel: (stripRows[index + 1] || stripRows[index - 1])?.label,
      hadFocus: document.activeElement === event.currentTarget,
    };
    handleToggleSelection(label);
  };

  const handleRowClick = (event, label) => {
    // The second click of a double-click lands on whichever row took the place
    // of the one that just moved. It was not meant for that row.
    if (event.detail > 1 && lastToggledLabelRef.current !== label) {
      return;
    }
    handleToggleSelection(label, { hadFocus: document.activeElement === event.currentTarget });
  };

  // A removed chip takes the focus with it. Give it to the chip that follows, or, after the last one,
  // to the first row on screen.
  useLayoutEffect(() => {
    const pending = pendingChipFocusRef.current;
    if (!pending || selectedSet.has(pending.removedLabel)) {
      return;
    }
    pendingChipFocusRef.current = null;
    if (!pending.hadFocus) {
      return;
    }
    const nextChip =
      pending.nextLabel && findRowOverlay(selectedScrollerRef.current, pending.nextLabel);
    const target = nextChip || findFirstRowInView(chartContainerRef.current);
    target?.focus({ preventScroll: true });
  }, [selectedSet]);

  // A card stretched into free space has no room to grow for the strip, so its list gives up rows at
  // the bottom. If the value just picked was one of them, scroll it back into view.
  useLayoutEffect(() => {
    const previousListHeight = previousListHeightRef.current;
    previousListHeightRef.current = listViewportHeight;
    const viewport = chartContainerRef.current;
    if (!keepSelectedInPlace || !viewport || listViewportHeight >= previousListHeight) {
      return;
    }
    const index = listRows.findIndex((row) => row.label === lastToggledLabelRef.current);
    const rowBottom = verticalPaddingTop + (index + 1) * rowHeight;
    const viewportTop = Number(viewport.scrollTop) || 0;
    if (
      index >= 0 &&
      rowBottom > viewportTop + listViewportHeight &&
      rowBottom <= viewportTop + previousListHeight + 1
    ) {
      viewport.scrollTop = rowBottom - listViewportHeight;
      setScrollTop(Number(viewport.scrollTop) || 0);
    }
  }, [keepSelectedInPlace, listRows, listViewportHeight, rowHeight, verticalPaddingTop]);

  // A new search starts at its first match, not wherever the list was scrolled.
  const listedKey = listedLabelSet ? [...listedLabelSet].join("\n") : null;
  const previousListedKeyRef = useRef(listedKey);
  useLayoutEffect(() => {
    if (previousListedKeyRef.current === listedKey) {
      return;
    }
    previousListedKeyRef.current = listedKey;
    if (chartContainerRef.current) {
      chartContainerRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [listedKey]);
  // The chips' line count is an estimate, so whether some are out of view is measured.
  const drawsChips = usesSelectedChips || stripRows.length > 0;
  useLayoutEffect(() => {
    const scroller = selectedScrollerRef.current;
    setHasHiddenChips(Boolean(drawsChips && scroller && scroller.scrollHeight > scroller.clientHeight + 1));
  }, [chartWidth, drawsChips, selectedRows, selectedSection.outerHeight, stripRows, textFontSize]);
  // Scrolling is only tracked while rows are virtualized, so catch up when a
  // value moving back makes the list long enough to be.
  useLayoutEffect(() => {
    if (shouldVirtualizeRows) {
      setScrollTop(Number(chartContainerRef.current?.scrollTop) || 0);
    }
  }, [shouldVirtualizeRows]);

  // Settles scroll and focus once a toggled row has moved. Focus is only
  // restored when the move dropped it, never taken back from somewhere the user
  // went, and only a keyboard toggle scrolls the list to the row.
  useLayoutEffect(() => {
    const pending = pendingToggleRef.current;
    const viewport = chartContainerRef.current;
    if (!pending || !viewport) {
      return;
    }
    const { label, isKeyboard, hadFocus, wasSelected } = pending;
    // The parent may not have applied the new selection yet; wait for it.
    if (selectedSet.has(label) === wasSelected) {
      return;
    }
    pendingToggleRef.current = null;

    const scrollList = (nextScrollTop) => {
      viewport.scrollTop = Math.max(0, nextScrollTop);
      setScrollTop(Number(viewport.scrollTop) || 0);
    };

    if (pending.holdsScroll) {
      const nextAnchorIndex = listRows.findIndex((row) => row.label === pending.anchorLabel);
      const shift =
        nextAnchorIndex < 0
          ? 0
          : selectedSection.outerHeight -
            pending.sectionHeight +
            (nextAnchorIndex - pending.anchorIndex) * rowHeight;
      if (shift !== 0) {
        scrollList((Number(viewport.scrollTop) || 0) + shift);
      }
      pending.holdsScroll = false;
    }

    const selectedIndex = pinsSelectedRows
      ? selectedRows.findIndex((row) => row.label === label)
      : -1;
    const scroller = selectedScrollerRef.current;
    if (selectedIndex >= 0 && scroller && !wasSelected && usesSelectedChips) {
      // Only matters once there are more chips than the container shows.
      const chip = findRowOverlay(scroller, label);
      if (chip && chip.offsetTop + chip.offsetHeight > scroller.scrollTop + scroller.clientHeight) {
        scroller.scrollTop = chip.offsetTop + chip.offsetHeight - scroller.clientHeight;
      } else if (chip && chip.offsetTop < scroller.scrollTop) {
        scroller.scrollTop = chip.offsetTop;
      }
    } else if (selectedIndex >= 0 && scroller && !wasSelected) {
      const rowTop = selectedIndex * rowHeight;
      const scrollerHeight = selectedSection.visibleRowCount * rowHeight;
      if (rowTop < scroller.scrollTop) {
        scroller.scrollTop = rowTop;
      } else if (rowTop + rowHeight > scroller.scrollTop + scrollerHeight) {
        scroller.scrollTop = rowTop + rowHeight - scrollerHeight;
      }
    }

    if (!hadFocus) {
      return;
    }

    const overlay = findRowOverlay(chartFrameRef.current, label);
    const listIndex = selectedIndex >= 0 ? -1 : listRows.findIndex((row) => row.label === label);
    if (isKeyboard && listIndex >= 0) {
      const rowTop = verticalPaddingTop + listIndex * rowHeight;
      const currentScrollTop = Number(viewport.scrollTop) || 0;
      if (rowTop < currentScrollTop) {
        scrollList(rowTop - verticalPaddingTop);
      } else if (rowTop + rowHeight > currentScrollTop + listViewportHeight) {
        scrollList(rowTop + rowHeight - listViewportHeight);
      }
      // Virtualized rows render after the scroll state updates; try again then.
      if (!overlay) {
        pendingToggleRef.current = pending;
        return;
      }
    }

    // After the old element is removed, the browser reports focus on it or on
    // <body> until its next update. Either means focus was lost.
    const activeElement = document.activeElement;
    if (
      overlay &&
      (!activeElement ||
        activeElement === overlay ||
        activeElement === document.body ||
        !activeElement.isConnected)
    ) {
      overlay.focus({ preventScroll: true });
    }
  }, [
    listRows,
    listViewportHeight,
    pinsSelectedRows,
    rowHeight,
    scrollTop,
    selectedRows,
    selectedSection.outerHeight,
    selectedSection.visibleRowCount,
    selectedSet,
    toggleRequest,
    usesSelectedChips,
    verticalPaddingTop,
  ]);
  const handleToggleExpandedRow = (row) => {
    if (!row?.isExpandable || typeof onRowToggleExpand !== "function") {
      return;
    }

    onRowToggleExpand(row.label, !row.isExpandedParent, row);
  };
  const openPatientSummary = (anchorNode, patientId, delayMs = 0, pinned = false) => {
    if (typeof getPatientSummary !== "function") {
      return;
    }
    const normalizedPatientId = String(patientId || "").trim();
    if (!normalizedPatientId) {
      return;
    }

    clearHoverTimer();
    clearSummaryCloseTimer();
    const requestId = hoverRequestIdRef.current + 1;
    hoverRequestIdRef.current = requestId;

    const run = async () => {
      setSummaryTooltipState({
        open: true,
        anchorEl: anchorNode,
        summaryData: createFallbackPatientSummary(normalizedPatientId),
        pinned,
      });
      try {
        const summary = await getPatientSummary(normalizedPatientId);
        if (hoverRequestIdRef.current !== requestId) {
          return;
        }
        setSummaryTooltipState({
          open: true,
          anchorEl: anchorNode,
          summaryData: summary || createFallbackPatientSummary(normalizedPatientId),
          pinned,
        });
      } catch {
        if (hoverRequestIdRef.current !== requestId) {
          return;
        }
        setSummaryTooltipState({
          open: true,
          anchorEl: anchorNode,
          summaryData: createFallbackPatientSummary(normalizedPatientId),
          pinned,
        });
      }
    };

    if (delayMs > 0) {
      hoverTimerRef.current = setTimeout(run, delayMs);
      return;
    }

    run();
  };
  const handlePatientDotClick = (event, patientId) => {
    // Clicking a dot opens that patient's document view in the patient drawer.
    // Hovering still shows the summary tooltip (handled separately). Where no
    // open-document-view handler is wired (e.g. the filter detail modal), fall
    // back to the previous behavior of pinning the summary tooltip.
    if (typeof onOpenPatientDocumentView === "function") {
      onOpenPatientDocumentView(patientId);
      return;
    }
    openPatientSummary(event.currentTarget, patientId, 0, true);
  };
  const openPatientList = (event, rowLabel, description, patientIds, nearestIndex = 0) => {
    handleSummaryTooltipClose();
    setPatientListState({
      open: true,
      anchorEl: event.currentTarget,
      rowLabel,
      description,
      patientIds,
      nearestIndex,
    });
  };
  const closePatientList = () => {
    handleSummaryTooltipClose();
    // The names stay while the list fades out.
    setPatientListState((previousState) => ({ ...previousState, open: false }));
  };
  const handlePatientListChoice = (patientId) => {
    const { anchorEl } = patientListState;
    closePatientList();
    // The list's item is about to go, so a pinned summary hangs on the strip.
    handlePatientDotClick({ currentTarget: anchorEl }, patientId);
  };
  const handlePatientDotMouseEnter = (event, patientId, rowLabel) => {
    setHoveredRowLabel(rowLabel);
    openPatientSummary(event.currentTarget, patientId, SUMMARY_OPEN_DELAY_MS, false);
  };
  // Same summary for the keyboard as for the pointer (WCAG 2.1.1).
  const handlePatientDotFocus = (event, patientId, rowLabel) => {
    setHoveredRowLabel(rowLabel);
    if (isKeyboardFocus(event.currentTarget)) {
      openPatientSummary(event.currentTarget, patientId, SUMMARY_OPEN_DELAY_MS, false);
    }
  };
  const handlePatientDotMouseLeave = (rowLabel) => {
    setHoveredRowLabel((previousLabel) => (previousLabel === rowLabel ? null : previousLabel));
    clearHoverTimer();
    clearSummaryCloseTimer();
    // Not at once: the pointer may be on its way to the summary (WCAG 1.4.13).
    summaryCloseTimerRef.current = setTimeout(() => {
      summaryCloseTimerRef.current = null;
      hoverRequestIdRef.current += 1;
      setSummaryTooltipState((previousState) =>
        previousState.pinned ? previousState : { ...previousState, open: false, anchorEl: null }
      );
    }, SUMMARY_CLOSE_DELAY_MS);
  };
  // Stable, because the open summary listens for Escape with it.
  const handleSummaryTooltipClose = useCallback(() => {
    hoverRequestIdRef.current += 1;
    [hoverTimerRef, summaryCloseTimerRef].forEach((timerRef) => {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    });
    setSummaryTooltipState((previousState) => ({
      ...previousState,
      open: false,
      anchorEl: null,
      pinned: false,
    }));
  }, []);

  // A row is unselectable when it matches no patients under the other cards' filters. The
  // numerator (selected patients with the value) is not the test: an
  // unselected value often has numerator 0 but still adds patients
  // through the card's OR. "Available" is the patients it would match
  // with the other cards' filters applied; it falls back to the
  // numerator where the two are the same. Rows with no data at all
  // (value 0) are likewise disabled. An already-selected row is never
  // disabled, so it can always be toggled back off.
  const isRowDisabled = (row) => {
    const numericAvailableValue = Number(row.availableValue ?? row.includedValue);
    const isExcludedByCurrentFilters =
      Number.isFinite(numericAvailableValue) && numericAvailableValue === 0;
    return (
      isInteractive &&
      !selectedSet.has(row.label) &&
      (row.value === 0 || isExcludedByCurrentFilters)
    );
  };
  // Unavailable values take no focus. When every value on screen is one, the list itself takes it,
  // so the keyboard can still scroll to the others (WCAG 2.1.1). It keeps it until it is left.
  const [isListFocused, setIsListFocused] = useState(false);
  const isListTabStop =
    hasRowsOutOfView &&
    (isListFocused || !isInteractive || visibleRows.every(({ row }) => isRowDisabled(row)));

  // Draws one row, in the list or in the Selected container. `index` is the
  // row's place within whichever of the two it is in.
  const drawnRowHeight = Math.round(rowHeight);
  const renderRow = (row, index, rowTop) => {
    const rowCenterY = rowTop + drawnRowHeight / 2;
    const barY = rowCenterY - barHeight / 2;
    const toBarWidth = (count) => {
      const rawBarWidth =
        barLengthDenominator > 0
          ? Math.min(1, count / barLengthDenominator) * barMaxWidth
          : 0;
      return count > 0 ? Math.min(barMaxWidth, Math.max(barMinWidth, rawBarWidth)) : 0;
    };
    // With a selection, the bars match the count beside them: the solid bar is the
    // selected patients with the value (20 in "20 of 500"), and the value's total in all
    // patients (500) is a lighter bar behind it, on the same scale.
    const numericIncludedValue =
      row.includedValue === null || row.includedValue === undefined || row.includedValue === ""
        ? Number.NaN
        : Number(row.includedValue);
    const drawsSelectedCount =
      Number.isFinite(numericIncludedValue) && numericIncludedValue !== row.value;
    const barWidth = toBarWidth(drawsSelectedCount ? numericIncludedValue : row.value);
    const totalBarWidth = drawsSelectedCount ? toBarWidth(row.value) : 0;
    const valueLabel = formatCountLabel(row.value, row.includedValue);
    const isSelected = selectedSet.has(row.label);
    const isDisabled = isRowDisabled(row);

    const rowPatientIds = shouldShowPatientDots(row, inlinePatientIdsThreshold) ? toDotPatientIds(row) : [];
    // Dots that would run together say nothing, so such a row is a plain bar, like one with more patients.
    const showPatientDots =
      rowPatientIds.length > 0 && doPatientDotsFit(rowPatientIds.length, barMaxWidth, dotRadius);
    const dotPatientIds = showPatientDots ? rowPatientIds : [];
    const dotTrackStartX = barStartX + dotRadius + 1;
    const dotStep = getPatientDotStep(dotPatientIds.length, barMaxWidth, dotRadius);
    const patientsDescription = row.isNotDocumented
      ? "patients with no value documented"
      : `patients with ${row.displayLabel}`;
    // Scaled bars compare the card's values, and this row is not one: its count can be many times the
    // largest value. As a share of all patients it can be drawn like the others.
    const drawsBar = !row.isNotDocumented || isAbsoluteBarLength;
    const canToggleExpand =
      row.isExpandable && !isDisabled && typeof onRowToggleExpand === "function";
    const countExplanation = describeFilterRowCount(
      row.displayLabel,
      row.value,
      row.includedValue,
      isSelected ? undefined : row.availableValue,
      row.isNotDocumented
    );
    // Dots with room around them are targets of their own. Closer than that, a click could open the
    // neighbor's patient, so the strip of dots is one target that lists its patients (WCAG 2.5.8).
    const isDotStripCrowded = dotPatientIds.length > 1 && dotStep < MIN_TARGET_SIZE;
    const getNearestDotIndex = (event) => {
      const strip = event.currentTarget.getBoundingClientRect();
      if (!(strip.width > 0) || !(dotStep > 0)) {
        return 0;
      }
      const x = barStartX + ((event.clientX - strip.left) / strip.width) * barMaxWidth;
      const index = Math.round((x - dotTrackStartX) / dotStep);
      return Math.max(0, Math.min(dotPatientIds.length - 1, index));
    };
    const tooltipText = showPatientDots
      ? `${countExplanation} Each dot is one patient: ${
          isDotStripCrowded
            ? "hover for a summary, click to choose a patient from a list."
            : "hover for a summary, click to open the patient."
        } Click the label to filter.`
      : countExplanation;
    const hierarchyBaseOffset = hasHierarchyRows ? HIERARCHY_ICON_HIT_WIDTH : 0;
    const labelX =
      LEFT_PADDING + hierarchyBaseOffset + (row.isChild ? HIERARCHY_CHILD_INDENT : 0);
    // Every card has the "Not documented" row, so its name is not cut off where it fits: up to the bar
    // or the dots, or up to the count when neither is drawn.
    const labelEndX = drawsBar || showPatientDots ? barStartX : countColumnStartX;
    const fitsWholeLabel =
      row.isNotDocumented &&
      row.displayLabel.length * textFontSize * NOT_DOCUMENTED_CHARACTER_WIDTH <= labelEndX - labelX;
    const shortLabel = fitsWholeLabel ? row.displayLabel : truncateLabel(row.displayLabel, maxLabelCharacters);
    const iconCenterX = LEFT_PADDING + HIERARCHY_ICON_HIT_WIDTH / 2;
    const iconHalfWidth = Math.max(2.5, Math.round(3 * safeFontScale));
    const iconHalfHeight = Math.max(2.5, Math.round(3 * safeFontScale));
    const iconPath = row.isExpandedParent
      ? `M ${iconCenterX - iconHalfWidth} ${rowCenterY - iconHalfHeight} L ${iconCenterX + iconHalfWidth} ${rowCenterY - iconHalfHeight} L ${iconCenterX} ${rowCenterY + iconHalfHeight} Z`
      : `M ${iconCenterX - iconHalfWidth} ${rowCenterY - iconHalfHeight} L ${iconCenterX - iconHalfWidth} ${rowCenterY + iconHalfHeight} L ${iconCenterX + iconHalfWidth} ${rowCenterY} Z`;

    const rowFillColor = isSelected ? barActiveColor : barFillColor;
    const baseRowFillOpacity = hasSelections ? (isSelected ? 1 : 0.35) : 0.9;
    const rowFillOpacity = isDisabled ? 0.22 : baseRowFillOpacity;
    const disabledTextFill = theme.palette.text.disabled || theme.palette.text.secondary;
    const labelFill = isDisabled
      ? disabledTextFill
      : isSelected
        ? selectedCountColor
        : categoryLabelColor;
    const labelWeight = isSelected ? selectedLabelWeight : 400;
    const countFill = isDisabled
      ? disabledTextFill
      : isSelected
        ? selectedCountColor
        : theme.palette.text.secondary;
    const isHovered =
      hoveredRowLabel === row.label && !isDisabled && !isSelected;
    const isFocused =
      focusedRowLabel === row.label && isInteractive && !isDisabled;
    const isPatientDotActive = isSelected || isHovered || isFocused;
    // Always full strength: any fainter and a dot falls below 3:1 on the tinted track (WCAG
    // 1.4.11). Selected rows stand out by color, bold text and the accent bar instead.
    const patientDotOpacity = 1;
    const patientDotStrokeOpacity = isPatientDotActive ? 0.35 : 0;
    const patientDotHitRadius = Math.max(dotHitRadius, MIN_TARGET_SIZE / 2);

    return (
      <g
        className={joinClassNames(
          "horizontal-bar-filter-row",
          isSelected ? "is-selected" : "",
          row.isChild ? "is-child" : "",
          isDisabled ? "is-disabled" : "",
          row.isNotDocumented ? "is-not-documented" : ""
        )}
        key={`${row.label}-${index}`}
        data-row-index={index}
        style={{ pointerEvents: isDisabled ? "none" : undefined }}
        aria-disabled={isDisabled ? "true" : undefined}
      >
        {index % 2 === 1 ? (
          <rect
            className="horizontal-bar-filter-row-stripe"
            x={0}
            y={rowTop}
            width={chartWidth}
            height={drawnRowHeight}
            fill={stripeFill}
          />
        ) : null}
        <rect
          className="horizontal-bar-filter-row-hover"
          x={0}
          y={rowTop}
          width={chartWidth}
          height={drawnRowHeight}
          fill={rowHoverFill}
          opacity={isHovered ? 1 : 0}
          pointerEvents="none"
          data-hover-highlight="true"
          style={{ transition: "opacity 120ms ease" }}
        />
        {isSelected ? (
          <rect
            className="horizontal-bar-filter-row-selected-bg"
            x={0}
            y={rowTop}
            width={chartWidth}
            height={drawnRowHeight}
            fill={selectedRowFill}
          />
        ) : null}

        {/* Selected row left accent */}
        {isSelected ? (
          <rect
            className="horizontal-bar-filter-row-selected-accent"
            x={0}
            y={rowTop}
            width={3}
            height={drawnRowHeight}
            fill={barActiveColor}
          />
        ) : null}
        {isFocused ? (
          <rect
            className="horizontal-bar-filter-row-focus-ring"
            x={1}
            y={rowTop + 1}
            width={Math.max(0, chartWidth - 2)}
            height={Math.max(0, drawnRowHeight - 2)}
            rx={3}
            fill="none"
            stroke={focusRing}
            strokeWidth={2}
            pointerEvents="none"
            data-focus-ring="true"
          />
        ) : null}

        {/* Sets the patients without a value apart from the values above them. */}
        {row.isNotDocumented && index > 0 ? (
          <line
            className="horizontal-bar-filter-row-separator"
            x1={LEFT_PADDING}
            x2={chartWidth - RIGHT_PADDING}
            y1={rowTop + 0.5}
            y2={rowTop + 0.5}
            stroke={theme.palette.text.secondary}
            strokeWidth={1}
            strokeDasharray="3 3"
            pointerEvents="none"
          />
        ) : null}

        <text
          className="horizontal-bar-filter-row-label"
          x={labelX}
          y={rowCenterY}
          dominantBaseline="middle"
          textAnchor="start"
          fontSize={textFontSize}
          fontWeight={labelWeight}
          fontStyle={row.isNotDocumented ? "italic" : undefined}
          fill={labelFill}
        >
          {shortLabel}
        </text>

        {row.isExpandable ? (
          <path
            className="horizontal-bar-filter-row-expand-icon"
            d={iconPath}
            fill={labelFill}
            fillOpacity={canToggleExpand ? 0.95 : 0.55}
          />
        ) : null}

        {/* Bar track */}
        {drawsBar ? (
          <rect
            className="horizontal-bar-filter-row-bar-track"
            x={barStartX}
            y={barY}
            width={barMaxWidth}
            height={barHeight}
            rx={2}
            fill={barTrackColor}
          />
        ) : null}

        {/* Bar fill. Normally the full proportional bar. When the
            row renders as patient dots, the bar is hidden unless the
            "bars behind dots" option is on — then the same
            proportional bar is drawn behind the dots at half the
            dots' opacity, so the dots stay the dominant mark. */}
        {drawsBar && (!showPatientDots || showBarBehindDots) && totalBarWidth > 0 ? (
          <rect
            className="horizontal-bar-filter-row-total-bar"
            x={barStartX + 0.5}
            y={barY + 0.5}
            width={Math.max(0, totalBarWidth - 1)}
            height={Math.max(0, barHeight - 1)}
            rx={2}
            fill={rowFillColor}
            fillOpacity={rowFillOpacity * 0.25}
            stroke={rowFillColor}
            strokeOpacity={rowFillOpacity * 0.8}
            strokeWidth={1}
            pointerEvents="none"
          />
        ) : null}

        {!drawsBar ? null : !showPatientDots ? (
          <rect
            className="horizontal-bar-filter-row-bar"
            x={barStartX}
            y={barY}
            width={barWidth}
            height={barHeight}
            rx={2}
            fill={rowFillColor}
            fillOpacity={rowFillOpacity}
          >
            <title>{tooltipText}</title>
          </rect>
        ) : showBarBehindDots ? (
          <rect
            className="horizontal-bar-filter-row-bar horizontal-bar-filter-row-bar-behind-dots"
            x={barStartX}
            y={barY}
            width={barWidth}
            height={barHeight}
            rx={2}
            fill={rowFillColor}
            fillOpacity={isSelected || !hasSelections ? 0.4 : 0.2}
            pointerEvents="none"
          />
        ) : null}

        <text
          className="horizontal-bar-filter-row-count"
          x={countColumnStartX + countColumnWidth}
          y={rowCenterY}
          dominantBaseline="middle"
          textAnchor="end"
          fontSize={textFontSize}
          fontFamily={countFontFamily}
          fill={countFill}
          fontWeight={isSelected ? 500 : 400}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {valueLabel.includes(" of ") ? (
            <>
              <tspan fontWeight={700} fill={isDisabled ? countFill : theme.palette.text.primary}>
                {valueLabel.split(" of ")[0]}
              </tspan>
              {` of ${valueLabel.split(" of ")[1]}`}
            </>
          ) : (
            valueLabel
          )}
        </text>

        {/* Interactive overlay. Wrapped in an MUI Tooltip so the
            full (untruncated) attribute label shows immediately on
            hover. It replaces a native SVG <title>, which had a
            slow, browser-controlled delay and was skipped entirely
            for patient-dot rows. describeChild keeps the rect's own
            aria-label as the accessible name. */}
        <RowLabelTooltip label={[row.displayLabel, row.explanation].filter(Boolean).join(". ")}>
        <rect
          className="horizontal-bar-filter-row-overlay"
          x={0}
          y={rowTop}
          width={chartWidth}
          height={drawnRowHeight}
          fill="transparent"
          data-row-label={row.label}
          // An unavailable value keeps its role; without one, its label may not be read.
          role={isInteractive ? "button" : undefined}
          aria-label={
            isInteractive
              ? isDisabled
                ? `${countExplanation} ${
                    row.isNotDocumented ? DISABLED_NOT_DOCUMENTED_EXPLANATION : DISABLED_FILTER_ROW_EXPLANATION
                  }`
                : `${countExplanation} ${isSelected ? "Selected" : "Not selected"}.`
              : undefined
          }
          aria-pressed={isInteractive ? isSelected : undefined}
          aria-disabled={isDisabled ? "true" : undefined}
          tabIndex={isInteractive && !isDisabled ? 0 : undefined}
          style={{ cursor: isInteractive && !isDisabled ? "pointer" : "default" }}
          onMouseEnter={
            isInteractive && !isDisabled
              ? () => {
                  setHoveredRowLabel(row.label);
                }
              : undefined
          }
          onMouseLeave={() => {
            setHoveredRowLabel((previousLabel) =>
              previousLabel === row.label ? null : previousLabel
            );
          }}
          onClick={
            isInteractive && !isDisabled
              ? (event) => handleRowClick(event, row.label)
              : undefined
          }
          onKeyDown={
            isInteractive && !isDisabled
              ? (event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleToggleSelection(row.label, { isKeyboard: true });
                  }
                }
              : undefined
          }
          onFocus={
            isInteractive
              ? () => {
                  setFocusedRowLabel(row.label);
                }
              : undefined
          }
          onBlur={
            isInteractive
              ? () => {
                  setFocusedRowLabel((previousLabel) =>
                    previousLabel === row.label ? null : previousLabel
                  );
                }
              : undefined
          }
        />
        </RowLabelTooltip>
        {showPatientDots
          ? dotPatientIds.map((patientId, dotIndex) => {
              const dotCenterX =
                dotPatientIds.length === 1
                  ? barStartX + barMaxWidth / 2
                  : dotTrackStartX + dotStep * dotIndex;
              const patientDotLabel =
                typeof onOpenPatientDocumentView === "function"
                  ? `Patient ${patientId}. Open document view.`
                  : `Patient ${patientId}. View summary.`;
              const isSummaryTarget =
                summaryTooltipState.open &&
                summaryTooltipState.anchorEl?.getAttribute?.("data-dot-key") ===
                  `${row.label}-${patientId}`;

              return (
                <g key={`${row.label}-${patientId}-${dotIndex}`}>
                  <circle
                    className="horizontal-bar-filter-patient-dot"
                    cx={dotCenterX}
                    cy={rowCenterY}
                    r={dotRadius}
                    fill={rowFillColor}
                    fillOpacity={isDisabled ? 0.24 : patientDotOpacity}
                    // On a bar of the same color, a ring in the card's color keeps the dot visible.
                    stroke={showBarBehindDots ? patientDotHaloColor : rowFillColor}
                    strokeOpacity={showBarBehindDots ? 1 : patientDotStrokeOpacity}
                    strokeWidth={getPatientDotRingWidth(dotRadius)}
                    data-patient-dot="true"
                    data-dot-key={`${row.label}-${patientId}`}
                    data-patient-id={patientId}
                    pointerEvents="none"
                    style={{
                      transition:
                        "fill-opacity 120ms ease, stroke-opacity 120ms ease",
                    }}
                  />
                  {isDotStripCrowded ? null : (
                  <circle
                    className="horizontal-bar-filter-patient-dot-hitbox"
                    cx={dotCenterX}
                    cy={rowCenterY}
                    r={patientDotHitRadius}
                    data-dot-key={`${row.label}-${patientId}`}
                    aria-describedby={isSummaryTarget ? summaryTooltipId : undefined}
                    fill="transparent"
                    role="button"
                    // An unavailable row takes no clicks, so its dots take no focus either.
                    aria-disabled={isDisabled ? "true" : undefined}
                    tabIndex={isDisabled ? undefined : 0}
                    aria-label={patientDotLabel}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={(event) =>
                      handlePatientDotMouseEnter(event, patientId, row.label)
                    }
                    onMouseLeave={() => handlePatientDotMouseLeave(row.label)}
                    onClick={(event) => {
                      event.stopPropagation();
                      handlePatientDotClick(event, patientId);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        handlePatientDotClick(event, patientId);
                      }
                    }}
                    onFocus={(event) => handlePatientDotFocus(event, patientId, row.label)}
                    onBlur={() => handlePatientDotMouseLeave(row.label)}
                  />
                  )}
                </g>
              );
            })
          : null}
        {isDotStripCrowded ? (
          <rect
            className="horizontal-bar-filter-patient-strip"
            x={barStartX}
            y={rowTop}
            width={barMaxWidth}
            height={drawnRowHeight}
            rx={3}
            fill="transparent"
            role="button"
            aria-haspopup="menu"
            aria-expanded={patientListState.open && patientListState.rowLabel === row.label}
            aria-disabled={isDisabled ? "true" : undefined}
            aria-label={`${dotPatientIds.length} ${patientsDescription}. Choose a patient.`}
            tabIndex={isDisabled ? undefined : 0}
            style={{ cursor: "pointer" }}
            onMouseMove={(event) => {
              const patientId = dotPatientIds[getNearestDotIndex(event)];
              const dotKey = `${row.label}-${patientId}`;
              if (patientListState.open || hoveredDotKeyRef.current === dotKey) {
                return;
              }
              hoveredDotKeyRef.current = dotKey;
              const dot = Array.from(
                event.currentTarget.parentNode.querySelectorAll("[data-patient-dot]")
              ).find((node) => node.getAttribute("data-dot-key") === dotKey);
              if (dot) {
                handlePatientDotMouseEnter({ currentTarget: dot }, patientId, row.label);
              }
            }}
            onMouseLeave={() => {
              hoveredDotKeyRef.current = "";
              handlePatientDotMouseLeave(row.label);
            }}
            onClick={(event) => {
              event.stopPropagation();
              openPatientList(
                event,
                row.label,
                patientsDescription,
                dotPatientIds,
                getNearestDotIndex(event)
              );
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
                event.preventDefault();
                event.stopPropagation();
                openPatientList(event, row.label, patientsDescription, dotPatientIds);
              }
            }}
          />
        ) : null}
        {row.isExpandable ? (
          <rect
            className="horizontal-bar-filter-row-expand-hitbox"
            x={1}
            y={rowTop}
            width={MIN_TARGET_SIZE}
            height={drawnRowHeight}
            fill="transparent"
            role={canToggleExpand ? "button" : undefined}
            aria-label={
              canToggleExpand
                ? `${row.isExpandedParent ? "Collapse" : "Expand"} ${row.displayLabel}`
                : undefined
            }
            aria-expanded={canToggleExpand ? row.isExpandedParent : undefined}
            tabIndex={canToggleExpand ? 0 : undefined}
            style={{
              cursor: canToggleExpand ? "pointer" : "default",
              outline: "none",
            }}
            onClick={
              canToggleExpand
                ? (event) => {
                    event.stopPropagation();
                    handleToggleExpandedRow(row);
                  }
                : undefined
            }
            onKeyDown={
              canToggleExpand
                ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      handleToggleExpandedRow(row);
                    }
                  }
                : undefined
            }
            onFocus={
              canToggleExpand
                ? (event) => {
                    const el = event.target;
                    el.setAttribute("stroke", focusRing);
                    el.setAttribute("stroke-width", String(focusRingWidth));
                    el.setAttribute("rx", "4");
                  }
                : undefined
            }
            onBlur={
              canToggleExpand
                ? (event) => {
                    const el = event.target;
                    el.removeAttribute("stroke");
                    el.removeAttribute("stroke-width");
                  }
                : undefined
            }
          />
        ) : null}
      </g>
    );
  };

  let emptyListMessage = "No matching values.";
  if (pinsSelectedRows) {
    emptyListMessage =
      otherRows.length > 0 ? "No other matching values." : "All values are selected.";
  }

  return (
    <Box
      className={joinClassNames("horizontal-bar-filter", className)}
      sx={{
        width: "100%",
        ...(fillContainer
          ? {
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }
          : {}),
      }}
    >
      {shouldRenderHeaderRow ? (
        <BarFilterHeader
          allowCollapse={allowCollapse}
          isChartExpanded={isChartExpanded}
          chartRegionId={chartRegionId}
          toggleButtonLabel={toggleButtonLabel}
          onToggleExpanded={handleToggleExpanded}
          showInlineTitle={showInlineTitle}
          resolvedTitle={resolvedTitle}
          showSortCycleControl={showSortCycleControl}
          currentSortLabel={currentSortLabel}
          sortButtonLabel={sortButtonLabel}
          onSortClick={handleSortClick}
        />
      ) : null}

      <Box
        component="span"
        className="horizontal-bar-filter-sort-announcement"
        aria-live="polite"
        sx={visuallyHiddenStyles}
      >
        {sortAnnouncement}
      </Box>

      <Box
        className="horizontal-bar-filter-chart-region"
        id={chartRegionId}
        role="region"
        aria-label={chartRegionAriaLabel}
        hidden={!isChartExpanded}
        sx={{
          width: "100%",
          mt: shouldRenderHeaderRow ? 1.25 : 0,
          display: isChartExpanded ? (fillContainer ? "flex" : "block") : "none",
          ...(fillContainer
            ? {
                flex: 1,
                minHeight: 0,
                flexDirection: "column",
              }
            : {}),
        }}
      >
        {showColumnSortHeader ? (
          <Box
            className="horizontal-bar-filter-column-sort-header"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: `${columnGap}px`,
              px: `${LEFT_PADDING}px`,
              pr: `${RIGHT_PADDING}px`,
              pb: 0.5,
            }}
          >
            <Box
              className="horizontal-bar-filter-sort-label-button"
              component="button"
              type="button"
              onClick={() => handleColumnSortClick("instance")}
              aria-label={`Sort by label. Current order: ${currentSortLabel}.`}
              aria-pressed={sortDimension === "instance"}
              sx={{
                width: `${labelColumnWidth}px`,
                minWidth: `${labelColumnWidth}px`,
                maxWidth: `${labelColumnWidth}px`,
                minHeight: `${columnHeaderHeight}px`,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "flex-start",
                gap: 0.5,
                px: 0.75,
                border: "none",
                borderBottom: `2px solid ${
                  sortDimension === "instance" ? sortIconActiveColor : "transparent"
                }`,
                borderRadius: "4px 4px 0 0",
                backgroundColor: "transparent",
                color:
                  sortDimension === "instance" ? sortIconActiveColor : sortIconInactiveColor,
                font: "inherit",
                fontSize: `${columnHeaderFontSize}px`,
                fontWeight: sortDimension === "instance" ? 700 : 600,
                lineHeight: 1.2,
                letterSpacing: 0.6,
                textTransform: "uppercase",
                cursor: "pointer",
                transition:
                  "background-color 140ms ease, border-color 140ms ease, color 140ms ease",
                "&:hover": {
                  bgcolor:
                    theme.palette.mode === "dark"
                      ? "rgba(255, 255, 255, 0.05)"
                      : "rgba(0, 0, 0, 0.05)",
                  color:
                    sortDimension === "instance"
                      ? sortIconActiveColor
                      : theme.palette.text.primary,
                },
                "&:focus-visible": {
                  outline: `${focusRingWidth}px solid ${focusRing}`,
                  outlineOffset: 1,
                },
              }}
            >
              <Box component="span">Label</Box>
              {sortDimension === "instance" ? (
                <Box component="span" aria-hidden="true" sx={{ fontSize: "0.9em" }}>
                  {activeDirectionGlyph}
                </Box>
              ) : null}
            </Box>
            <Box
              sx={{
                width: `${barMaxWidth}px`,
                minWidth: `${barMaxWidth}px`,
                maxWidth: `${barMaxWidth}px`,
              }}
            />
            <Box
              className="horizontal-bar-filter-sort-count-button"
              component="button"
              type="button"
              onClick={() => handleColumnSortClick("count")}
              aria-label={`Sort by count. Current order: ${currentSortLabel}.`}
              aria-pressed={sortDimension === "count"}
              sx={{
                width: `${countColumnWidth}px`,
                minWidth: `${countColumnWidth}px`,
                maxWidth: `${countColumnWidth}px`,
                minHeight: `${columnHeaderHeight}px`,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 0.5,
                px: 0.75,
                border: "none",
                borderBottom: `2px solid ${
                  sortDimension === "count" ? sortIconActiveColor : "transparent"
                }`,
                borderRadius: "4px 4px 0 0",
                backgroundColor: "transparent",
                color: sortDimension === "count" ? sortIconActiveColor : sortIconInactiveColor,
                font: "inherit",
                fontSize: `${columnHeaderFontSize}px`,
                fontWeight: sortDimension === "count" ? 700 : 600,
                lineHeight: 1.2,
                letterSpacing: 0.6,
                textTransform: "uppercase",
                cursor: "pointer",
                transition:
                  "background-color 140ms ease, border-color 140ms ease, color 140ms ease",
                "&:hover": {
                  bgcolor:
                    theme.palette.mode === "dark"
                      ? "rgba(255, 255, 255, 0.05)"
                      : "rgba(0, 0, 0, 0.05)",
                  color:
                    sortDimension === "count"
                      ? sortIconActiveColor
                      : theme.palette.text.primary,
                },
                "&:focus-visible": {
                  outline: `${focusRingWidth}px solid ${focusRing}`,
                  outlineOffset: 1,
                },
              }}
            >
              <Box component="span">Count</Box>
              {sortDimension === "count" ? (
                <Box component="span" aria-hidden="true" sx={{ fontSize: "0.9em" }}>
                  {activeDirectionGlyph}
                </Box>
              ) : null}
            </Box>
          </Box>
        ) : null}
        {sortedData.length === 0 ? (
          <Typography
            className="horizontal-bar-filter-empty"
            variant="body2"
            color="text.secondary"
            sx={{ fontSize: `${textFontSize}px` }}
          >
            No data available
          </Typography>
        ) : (
          <Box
            className="horizontal-bar-filter-chart-frame"
            ref={chartFrameRef}
            sx={
              fillContainer
                ? { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }
                : undefined
            }
          >
            {pinsSelectedRows ? (
              <Box
                className="horizontal-bar-filter-selected-section"
                role="group"
                aria-labelledby={selectedHeaderId}
                sx={{
                  flex: "0 0 auto",
                  boxSizing: "border-box",
                  height: `${selectedSection.outerHeight - selectedSection.gap}px`,
                  mb: `${selectedSection.gap}px`,
                  border: `1px solid ${barActiveColor}`,
                  borderRadius: 1,
                  overflow: "hidden",
                }}
              >
                <Box
                  sx={{
                    height: `${selectedSection.headerHeight}px`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    whiteSpace: "nowrap",
                    px: `${LEFT_PADDING}px`,
                    bgcolor: selectedHeaderFill,
                    color: selectedHeaderTextColor,
                    fontSize: `${textFontSize}px`,
                    fontWeight: 600,
                    lineHeight: 1,
                  }}
                >
                  <span id={selectedHeaderId} className="horizontal-bar-filter-selected-header">
                    {`Selected (${selectedValueCount})`}
                  </span>
                  {usesSelectedChips && hasHiddenChips ? (
                    <Box
                      component="span"
                      className="horizontal-bar-filter-selected-scroll-hint"
                      sx={{ fontWeight: 400 }}
                    >
                      Scroll to see all
                    </Box>
                  ) : null}
                </Box>
                {usesSelectedChips ? (
                  <SelectedValueChips
                    ref={selectedScrollerRef}
                    rows={selectedRows}
                    lineHeight={selectedSection.lineHeight}
                    height={selectedSection.visibleLineCount * selectedSection.lineHeight}
                    fontSize={textFontSize}
                    countFontFamily={countFontFamily}
                    accentColor={barActiveColor}
                    focusColor={focusRing}
                    onRemove={isInteractive ? handleRowClick : undefined}
                    onRemoveByKey={(label) => handleToggleSelection(label, { isKeyboard: true })}
                  />
                ) : (
                <Box
                  className="horizontal-bar-filter-selected-scroller"
                  ref={selectedScrollerRef}
                  sx={{
                    height: `${selectedSection.visibleRowCount * rowHeight}px`,
                    overflow: "hidden",
                    scrollbarGutter: "stable",
                  }}
                >
                  <svg
                    className="horizontal-bar-filter-selected-svg"
                    role="presentation"
                    width={chartWidth}
                    height={selectedRows.length * rowHeight}
                    viewBox={`0 0 ${chartWidth} ${selectedRows.length * rowHeight}`}
                    style={{ display: "block" }}
                  >
                    {selectedRows.map((row, index) => renderRow(row, index, index * rowHeight))}
                  </svg>
                </Box>
                )}
              </Box>
            ) : null}
            <Box
              className="horizontal-bar-filter-chart-viewport"
              ref={chartContainerRef}
              onScroll={handleViewportScroll}
              onFocus={handleListFocus}
              onBlur={handleListBlur}
              {...(isListTabStop
                ? {
                    tabIndex: 0,
                    role: "group",
                    "aria-label": `${resolvedTitle || "Filter"} values. Scroll with the arrow keys.`,
                  }
                : {})}
              sx={{
                width: "100%",
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 1,
                "&:focus-visible": {
                  outline: `${focusRingWidth}px solid ${focusRing}`,
                  outlineOffset: -2,
                },
                ...(fillContainer
                  ? {
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                      overflowX: "hidden",
                    }
                  : {
                      boxSizing: "border-box",
                      maxHeight: listViewportHeight + LIST_BORDER_HEIGHT,
                      overflowY: chartHeight > listViewportHeight ? "auto" : "hidden",
                      overflowX: "hidden",
                    }),
                // Keeps the columns lined up with the Selected container's.
                ...(pinsSelectedRows ? { scrollbarGutter: "stable" } : {}),
              }}
            >
              <svg
                className="horizontal-bar-filter-svg"
                // The sizes the page plans card heights with, whatever the rows are drawn at.
                data-natural-height={naturalChartHeight}
                data-natural-row-height={naturalRowHeight}
                data-first-row-offset={verticalPaddingTop}
                role="group"
                aria-label={chartAriaLabel}
                width={chartWidth}
                height={chartHeight}
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                // Inline, it would leave a gap for descenders under the last row.
                style={{ display: "block" }}
              >
                {visibleRows.map(({ row, index }) =>
                  renderRow(row, index, verticalPaddingTop + Math.round(index * rowHeight))
                )}
                {listRows.length === 0 ? (
                  <text
                    className="horizontal-bar-filter-list-empty"
                    x={LEFT_PADDING}
                    y={verticalPaddingTop + rowHeight / 2}
                    dominantBaseline="middle"
                    fontSize={textFontSize}
                    fill={theme.palette.text.secondary}
                  >
                    {emptyListMessage}
                  </text>
                ) : null}
              </svg>
            </Box>
          </Box>
        )}
        {sortedData.length > 0 ? (
          <Box
            className="horizontal-bar-filter-total"
            sx={{
              flex: "0 0 auto",
              pl: `${LEFT_PADDING}px`,
              // Lines the total up with the counts, past the list's border.
              pr: `${RIGHT_PADDING + LIST_BORDER_HEIGHT / 2}px`,
              pt: isCompactDensity ? 0.25 : 0.5,
              pb: isCompactDensity ? 0.25 : 0.5,
              fontSize: `${textFontSize}px`,
              lineHeight: 1.35,
              color: "text.primary",
            }}
          >
            {/* How many of the rows the list shows, then the total under the counts. The total goes to a
                line of its own when a card is too narrow for both, so neither is cut off. */}
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1, whiteSpace: "nowrap" }}>
              {hasRowsOutOfView ? (
                <Box
                  component="span"
                  className="horizontal-bar-filter-rows-shown"
                  sx={{ position: "relative", color: "text.secondary" }}
                >
                  <span aria-hidden="true">{"\u2195 "}</span>
                  {`${Math.min(shownRowCount, listedValueCount).toLocaleString()} of ${listedValueCount.toLocaleString()} rows`}
                  {shownRowCount < listedValueCount ? null : `, then ${NOT_DOCUMENTED_LABEL}`}
                  <Box component="span" sx={visuallyHiddenStyles}>
                    {" shown, scroll for the rest"}
                  </Box>
                </Box>
              ) : null}
              <Box component="span" sx={{ ml: "auto", fontWeight: 700 }}>
                {"Total "}
                <Box
                  component="span"
                  className="horizontal-bar-filter-total-count"
                  sx={{ fontFamily: countFontFamily, fontVariantNumeric: "tabular-nums" }}
                >
                  {totalLabel}
                </Box>
              </Box>
            </Box>
            {totalExplanation ? (
              <Box
                className="horizontal-bar-filter-total-explanation"
                sx={{ color: "text.secondary", fontSize: TYPE.axisTick.fontSize }}
              >
                {totalExplanation}
              </Box>
            ) : null}
          </Box>
        ) : null}
        {stripRows.length > 0 ? (
          <Box
            className="horizontal-bar-filter-selected-strip"
            role="group"
            aria-label={resolvedTitle ? `Selected values, ${resolvedTitle}` : "Selected values"}
            sx={{
              flex: "0 0 auto",
              py: isCompactDensity ? 0.25 : 0.5,
              borderTop: `1px solid ${theme.palette.divider}`,
            }}
          >
            <SelectedValueChips
              ref={selectedScrollerRef}
              rows={stripRows}
              lineHeight={cardChipsLayout.lineHeight}
              maxHeight={cardChipsLayout.maxHeight}
              caption={hasHiddenChips ? `Selected (${stripRows.length}), scroll to see all` : "Selected"}
              fontSize={textFontSize}
              countFontFamily={countFontFamily}
              accentColor={barActiveColor}
              focusColor={focusRing}
              onRemove={isInteractive ? handleStripChipRemove : undefined}
              onRemoveByKey={(label, event) => handleStripChipRemove(event, label)}
            />
          </Box>
        ) : null}
      </Box>
      {patientListState.anchorEl ? (
      <Menu
        open={patientListState.open}
        anchorEl={patientListState.anchorEl}
        onClose={closePatientList}
        slotProps={{ paper: { sx: { maxHeight: 320 } } }}
        MenuListProps={{
          dense: true,
          "aria-label": patientListState.description.replace(/^p/, "P"),
        }}
      >
        {patientListState.patientIds.map((patientId, index) => (
          <MenuItem
            key={patientId}
            // The list opens on the patient nearest the click.
            selected={index === patientListState.nearestIndex}
            aria-describedby={
              summaryTooltipState.open && summaryTooltipState.summaryData?.patientId === patientId
                ? summaryTooltipId
                : undefined
            }
            onMouseEnter={(event) =>
              openPatientSummary(event.currentTarget, patientId, SUMMARY_OPEN_DELAY_MS, false)
            }
            onMouseLeave={() => handlePatientDotMouseLeave(patientListState.rowLabel)}
            onFocus={(event) => {
              if (isKeyboardFocus(event.currentTarget)) {
                openPatientSummary(event.currentTarget, patientId, SUMMARY_OPEN_DELAY_MS, false);
              }
            }}
            onBlur={() => handlePatientDotMouseLeave(patientListState.rowLabel)}
            onClick={() => handlePatientListChoice(patientId)}
          >
            {patientId}
          </MenuItem>
        ))}
      </Menu>
      ) : null}
      <PatientSummaryTooltip
        id={summaryTooltipId}
        open={summaryTooltipState.open}
        anchorEl={summaryTooltipState.anchorEl}
        summaryData={summaryTooltipState.summaryData}
        onClose={handleSummaryTooltipClose}
        onPointerInside={clearSummaryCloseTimer}
      />
    </Box>
  );
}

HorizontalBarFilter.propTypes = {
  title: PropTypes.string,
  data: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      displayLabel: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      includedValue: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      availableValue: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      patientIds: PropTypes.arrayOf(PropTypes.string),
      _isRolledUp: PropTypes.bool,
      _expandable: PropTypes.bool,
      _isChild: PropTypes.bool,
      _isExpandedParent: PropTypes.bool,
      // The patients who have none of the values: always last, and in no total. See
      // constants/notDocumented. `explanation` is added to the row's hover text.
      isNotDocumented: PropTypes.bool,
      explanation: PropTypes.string,
    })
  ),
  // Limits the list to these labels, e.g. the matches of a search. Selected
  // values stay in the Selected container either way. null lists every row.
  listedLabels: PropTypes.arrayOf(PropTypes.string),
  selectedValues: PropTypes.arrayOf(PropTypes.string),
  keepSelectedInPlace: PropTypes.bool,
  onSelectionChange: PropTypes.func,
  onRowToggleExpand: PropTypes.func,
  onSortDimensionChange: PropTypes.func,
  onSortModeChange: PropTypes.func,
  height: PropTypes.number,
  fillContainer: PropTypes.bool,
  fontScale: PropTypes.number,
  defaultExpanded: PropTypes.bool,
  defaultSort: PropTypes.oneOf(SORT_MODES),
  sortValuesOnly: PropTypes.bool,
  showTitle: PropTypes.bool,
  allowCollapse: PropTypes.bool,
  showSortDimensionToggle: PropTypes.bool,
  showSortCycleButton: PropTypes.bool,
  customSortOrder: PropTypes.arrayOf(PropTypes.string),
  inlinePatientIdsThreshold: PropTypes.number,
  showBarBehindDots: PropTypes.bool,
  barLengthMode: PropTypes.oneOf(["scaled", "absolute"]),
  barLengthTotal: PropTypes.number,
  // All patients in the dataset, and how many of them have at least one of these values. Together
  // they say why the card's total is not the number of patients. null while unknown.
  patientCount: PropTypes.number,
  patientsWithValue: PropTypes.number,
  getPatientSummary: PropTypes.func,
  onOpenPatientDocumentView: PropTypes.func,
  barRegionScale: PropTypes.number,
  // The most of the label and bar room the labels may take (0 to 1).
  labelColumnMaxShare: PropTypes.number,
  density: PropTypes.oneOf(["standard", "compact"]),
  className: PropTypes.string,
  // Section/group label used to disambiguate the chart's region landmark name.
  sectionLabel: PropTypes.string,
};

// Memoized so the chart's SVG layout/draw is skipped when its props are
// unchanged. The filters view renders one of these per filter class; without
// memoization, any state change in FiltersView re-rendered every chart. For
// this to be effective the parent must pass stable prop identities (callbacks
// and array props), which FiltersView now does.
export default memo(HorizontalBarFilter, profilePropsComparator("HorizontalBarFilter"));
