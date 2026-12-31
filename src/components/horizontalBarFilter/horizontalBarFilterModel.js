/**
 * Pure data pipeline for HorizontalBarFilter: normalize raw chart rows, apply
 * the active sort (flat or hierarchical, honoring a custom order), and format
 * count/label text. Kept free of React so it can be unit-tested in isolation.
 */
import { parsePatientIds } from "../../utils/patientIds";
import { TYPE, typePx } from "../../constants/typography";

// Layout constants shared by the geometry math (here) and the SVG render (in
// the component). Kept in the model so there is a single source of truth.
// Smallest pointer target, in px (WCAG 2.5.8).
export const MIN_TARGET_SIZE = 24;
export const LEFT_PADDING = 6;
export const RIGHT_PADDING = 6;
export const COUNT_COLUMN_MIN_WIDTH = 38;
export const LABEL_COLUMN_MAX_SHARE = 0.42;
export const LABEL_COLUMN_SHARE_MULTIPLIER = 1.25;
const COMPACT_LABEL_COLUMN_MAX_SHARE = 0.6;
export const HIERARCHY_ICON_HIT_WIDTH = 14;
export const HIERARCHY_CHILD_INDENT = 14;
export const PATIENT_DOT_RADIUS = 3;
const MIN_BAR_WIDTH = 24;
const MIN_LABEL_COLUMN_WIDTH = 40;
// The rows a card's list keeps beside its selected values. The filter page grows the card so that
// there are three; two is what is left in the moment between selecting a value and the card growing.
export const MIN_CARD_LIST_ROWS = 2;

export function truncateLabel(label, maxCharacters) {
  if (label.length <= maxCharacters) {
    return label;
  }
  return `${label.slice(0, Math.max(1, maxCharacters - 1))}…`;
}

/**
 * A row's count, written the way the page header writes the cohort's: "3 of 48" is 3 selected
 * patients of the 48 with the value. With no filter on there is no included value, and it is "48".
 */
export function formatCountLabel(totalValue, includedValue) {
  const numericTotalValue = Number(totalValue);
  const safeTotalValue = Number.isFinite(numericTotalValue)
    ? Math.max(0, Math.round(numericTotalValue))
    : 0;
  const totalLabel = safeTotalValue.toLocaleString();

  const numericIncludedValue = Number(includedValue);
  const hasIncludedValue = Number.isFinite(numericIncludedValue);
  if (!hasIncludedValue) {
    return totalLabel;
  }

  const safeIncludedValue = Math.max(0, Math.round(numericIncludedValue));
  const includedLabel = safeIncludedValue.toLocaleString();
  return `${includedLabel} of ${totalLabel}`;
}

export function shouldShowPatientDots(row, threshold) {
  if (!row || threshold <= 0) {
    return false;
  }

  return row.value > 0 && row.value <= threshold && row.patientIds.length > 0;
}

/** The ring around a patient dot, half of it outside the dot. */
export const getPatientDotRingWidth = (dotRadius) => Math.max(1, dotRadius * 0.45);

/** How far apart a row's dots are when they are spread over the bar's track. */
export function getPatientDotStep(dotCount, trackWidth, dotRadius) {
  return dotCount > 1 ? Math.max(0, trackWidth - 2 * (dotRadius + 1)) / (dotCount - 1) : 0;
}

/**
 * Whether a row's dots can be told apart: no dot's ring touches the next one's. The rings are only drawn
 * over a bar, but they count without it too, so that hiding the bars does not change which rows have dots.
 */
export function doPatientDotsFit(dotCount, trackWidth, dotRadius) {
  return (
    dotCount <= 1 ||
    getPatientDotStep(dotCount, trackWidth, dotRadius) > 2 * dotRadius + getPatientDotRingWidth(dotRadius)
  );
}

export function toDotPatientIds(row) {
  const safeCount = Math.max(0, Math.round(Number(row?.value) || 0));
  if (safeCount === 0) {
    return [];
  }

  const explicitIds = Array.isArray(row?.patientIds)
    ? row.patientIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  if (explicitIds.length === 0) {
    return [];
  }

  if (explicitIds.length >= safeCount) {
    return explicitIds.slice(0, safeCount);
  }

  return explicitIds;
}

function normalizeCustomSortToken(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

export function createCustomSortIndexMap(customSortOrder = []) {
  if (!Array.isArray(customSortOrder) || customSortOrder.length === 0) {
    return null;
  }

  const indexMap = new Map();
  customSortOrder.forEach((value, index) => {
    const token = normalizeCustomSortToken(value);
    if (!token || indexMap.has(token)) {
      return;
    }
    indexMap.set(token, index);
  });

  return indexMap.size > 0 ? indexMap : null;
}

function compareWithCustomSortOrder(leftRow, rightRow, sortMode, customSortIndexMap) {
  if (!customSortIndexMap || !String(sortMode).startsWith("alpha")) {
    return null;
  }

  const leftIndex = customSortIndexMap.get(
    normalizeCustomSortToken(leftRow.displayLabel || leftRow.label)
  );
  const rightIndex = customSortIndexMap.get(
    normalizeCustomSortToken(rightRow.displayLabel || rightRow.label)
  );

  const leftKnown = Number.isFinite(leftIndex);
  const rightKnown = Number.isFinite(rightIndex);

  if (leftKnown && rightKnown && leftIndex !== rightIndex) {
    return sortMode === "alpha-desc" ? rightIndex - leftIndex : leftIndex - rightIndex;
  }

  if (leftKnown !== rightKnown) {
    return leftKnown ? -1 : 1;
  }

  return null;
}

export function compareRowsBySortMode(leftRow, rightRow, sortMode, customSortIndexMap = null) {
  // The patients without a value come last in every sort order.
  if (Boolean(leftRow.isNotDocumented) !== Boolean(rightRow.isNotDocumented)) {
    return leftRow.isNotDocumented ? 1 : -1;
  }
  // Rows of different sources stay apart in every sort order.
  if ((leftRow.groupRank || 0) !== (rightRow.groupRank || 0)) {
    return (leftRow.groupRank || 0) - (rightRow.groupRank || 0);
  }
  const compareLabel = leftRow.displayLabel.localeCompare(rightRow.displayLabel, undefined, {
    numeric: true,
    sensitivity: "base",
  });
  const customSortComparison = compareWithCustomSortOrder(
    leftRow,
    rightRow,
    sortMode,
    customSortIndexMap
  );

  if (customSortComparison !== null) {
    return customSortComparison;
  }

  if (sortMode === "value-asc") {
    if (leftRow.value !== rightRow.value) {
      return leftRow.value - rightRow.value;
    }
    return compareLabel;
  }

  if (sortMode === "alpha-asc") {
    return compareLabel;
  }

  if (sortMode === "alpha-desc") {
    return -compareLabel;
  }

  if (leftRow.value !== rightRow.value) {
    return rightRow.value - leftRow.value;
  }
  return compareLabel;
}

export function sortHierarchicalRows(rows, sortMode, customSortIndexMap = null) {
  const groups = [];
  let currentGroup = null;

  rows.forEach((row) => {
    if (!row.isChild) {
      currentGroup = {
        parent: row,
        children: [],
      };
      groups.push(currentGroup);
      return;
    }

    if (!currentGroup) {
      groups.push({
        parent: row,
        children: [],
      });
      return;
    }

    currentGroup.children.push(row);
  });

  groups.sort((leftGroup, rightGroup) => {
    return compareRowsBySortMode(
      leftGroup.parent,
      rightGroup.parent,
      sortMode,
      customSortIndexMap
    );
  });

  return groups.flatMap((group) => {
    if (group.children.length === 0) {
      return [group.parent];
    }

    const sortedChildren = [...group.children].sort((leftChild, rightChild) => {
      return compareRowsBySortMode(leftChild, rightChild, sortMode, customSortIndexMap);
    });

    return [group.parent, ...sortedChildren];
  });
}

/**
 * Splits already-sorted rows into the ones the user has selected and the rest,
 * so a selection stays findable in a filter long enough to scroll. Each part
 * keeps the sort order. Hierarchical rows move as whole groups: a parent counts
 * as selected when it or any of its children is selected. Nothing selected
 * returns the input itself as the rest, so an unchanged list stays referentially
 * stable.
 *
 * With `wholeGroupsOnly`, a group leaves the list only when every row in it is
 * selected. The compact Selected container shows just the selected values, so a
 * group's other values have to stay in the list to be reachable.
 */
export function partitionRowsBySelection(rows, selectedSet, { wholeGroupsOnly = false } = {}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  if (!selectedSet || selectedSet.size === 0) {
    return { selectedRows: [], otherRows: safeRows };
  }

  const groups = [];
  safeRows.forEach((row) => {
    const lastGroup = groups[groups.length - 1];
    if (row.isChild && lastGroup) {
      lastGroup.rows.push(row);
      lastGroup.isSelected = wholeGroupsOnly
        ? lastGroup.isSelected && selectedSet.has(row.label)
        : lastGroup.isSelected || selectedSet.has(row.label);
      return;
    }

    groups.push({ rows: [row], isSelected: selectedSet.has(row.label) });
  });

  const selectedGroups = groups.filter((group) => group.isSelected);
  if (selectedGroups.length === 0) {
    return { selectedRows: [], otherRows: safeRows };
  }

  const selectedRows = [];
  const otherRows = [];
  groups.forEach((group) => {
    (group.isSelected ? selectedRows : otherRows).push(...group.rows);
  });

  return { selectedRows, otherRows };
}

/**
 * Sizes the Selected container above the list, within the height they share.
 *
 * Its outer height is always a whole number of rows, header, border and gap
 * included, because the filter page fits card heights to whole list rows. It
 * takes up to about half of the shared height, or more when that still leaves the
 * list `minListRows`. `fitsAllRows` is false when that is not enough.
 */
export function computeSelectedSectionLayout({
  selectedRowCount,
  rowHeight,
  sharedHeight,
  listContentHeight,
  isCompactDensity,
  minListRows = Number.POSITIVE_INFINITY,
}) {
  if (!(selectedRowCount > 0)) {
    return { outerHeight: 0, visibleRowCount: 0, headerHeight: 0, gap: 0, fitsAllRows: true };
  }

  const gap = isCompactDensity ? 2 : 4;
  const maxOuterRows = Math.max(
    2,
    Math.round(sharedHeight / 2 / rowHeight),
    Math.floor(sharedHeight / rowHeight) - minListRows,
    // Rounded up: together the two must still fill the shared height, or a card
    // sized by its content would shrink and shrink the container with it.
    Math.ceil((sharedHeight - listContentHeight) / rowHeight)
  );
  const outerRows = Math.min(selectedRowCount + 1, maxOuterRows);

  return {
    outerHeight: outerRows * rowHeight,
    visibleRowCount: outerRows - 1,
    headerHeight: rowHeight - gap - 2,
    gap,
    fitsAllRows: outerRows - 1 >= selectedRowCount,
  };
}

// Smallest pointer target, in px (WCAG 2.5.8).
export const SELECTED_CHIP_LINE_MIN_HEIGHT = 24;
// Everything in a chip besides its text: padding, the gap before the count and the × icon.
const SELECTED_CHIP_CHROME_WIDTH = 40;
// Average character width as a share of the font size, for text that has many characters.
const CHIP_CHARACTER_WIDTH = 0.52;
// A card's selected values take at most this many lines of chips; past that they scroll.
const MAX_CARD_CHIP_LINES = 12;

/** Height of one line of chips, and the most the chips under a card's list may take. */
export function computeCardChipsLayout(rowHeight) {
  const lineHeight = Math.max(SELECTED_CHIP_LINE_MIN_HEIGHT, rowHeight - 4);
  return { lineHeight, maxHeight: MAX_CARD_CHIP_LINES * lineHeight };
}

/**
 * One row per selected value, in the order they were picked, so a new pick goes last and the others
 * stay where they are. A value without a row of its own (its group is folded) is still listed.
 */
export function getSelectedRowsInPickOrder(rows, selectedValues) {
  const rowByLabel = new Map(rows.map((row) => [row.label, row]));
  return selectedValues.map((label) => rowByLabel.get(label) || { label, displayLabel: label });
}

/** About how many lines the chips wrap onto. The chart measures whether they really fit. */
export function estimateChipLineCount(chipLabels, availableWidth, textFontSize) {
  let lineCount = 0;
  let usedWidth = Number.POSITIVE_INFINITY;
  chipLabels.forEach((chipLabel) => {
    const chipWidth = Math.min(
      availableWidth,
      Math.ceil(chipLabel.length * textFontSize * CHIP_CHARACTER_WIDTH) + SELECTED_CHIP_CHROME_WIDTH
    );
    if (usedWidth + chipWidth > availableWidth) {
      lineCount += 1;
      usedWidth = 0;
    }
    usedWidth += chipWidth;
  });
  return lineCount;
}

/**
 * Sizes the Selected container when its values are drawn as chips, which is once
 * they no longer all fit as rows. Like the row version its outer height is a whole
 * number of list rows. It grows to show every chip, up to leaving the list `minListRows`.
 */
export function computeSelectedChipsLayout({
  chipLabels,
  chartWidth,
  textFontSize,
  rowHeight,
  sharedHeight,
  listContentHeight,
  isCompactDensity,
  minListRows,
}) {
  const gap = isCompactDensity ? 2 : 4;
  const headerHeight = rowHeight - gap - 2;
  const lineHeight = Math.max(SELECTED_CHIP_LINE_MIN_HEIGHT, rowHeight - 4);
  // Border, gap and header; what is left of the container holds the chip lines.
  const chromeHeight = headerHeight + gap + 2;
  const lineCount = estimateChipLineCount(
    chipLabels,
    Math.max(1, chartWidth - LEFT_PADDING - RIGHT_PADDING),
    textFontSize
  );
  const wantedRows = Math.ceil((chromeHeight + lineCount * lineHeight) / rowHeight);
  const maxRows = Math.max(
    Math.ceil((chromeHeight + lineHeight) / rowHeight),
    Math.floor(sharedHeight / rowHeight) - minListRows,
    Math.ceil((sharedHeight - listContentHeight) / rowHeight)
  );
  const outerHeight = Math.min(wantedRows, maxRows) * rowHeight;
  const visibleLineCount = Math.max(1, Math.floor((outerHeight - chromeHeight) / lineHeight));

  return {
    outerHeight,
    headerHeight,
    gap,
    lineHeight,
    visibleLineCount,
  };
}

const MIN_ROW_SQUEEZE = 0.85;

/**
 * Sizes a scrolling list so that its last visible row is never cut off part-way. With
 * `fillsRoom` the list takes all of its room: it shows the nearest whole number of rows, each
 * a little taller or shorter than usual, so no blank space is left under it. Otherwise the
 * rows keep their height and the list ends at the last one that fits.
 */
export function computeListRowLayout({
  availableHeight,
  rowHeight,
  verticalPaddingTop,
  rowCount,
  fillsRoom = false,
}) {
  const rowRoom = Math.max(0, availableHeight - verticalPaddingTop);
  if (!fillsRoom) {
    const wholeRows = Math.max(1, Math.floor(rowRoom / rowHeight + 0.01));
    return {
      listHeight: Math.max(0, Math.min(availableHeight, verticalPaddingTop + wholeRows * rowHeight)),
      rowHeight,
    };
  }
  const nearestRows = Math.min(Math.max(1, Math.round(rowRoom / rowHeight)), Math.max(1, rowCount));
  // One value left out is worth squeezing in, as long as the rows stay easy to read and click.
  const fitsLastRow = nearestRows === rowCount - 1 && rowRoom / rowCount >= rowHeight * MIN_ROW_SQUEEZE;
  // Never so many that a row is too short to be a pointer target.
  const mostRows = Math.max(1, Math.floor(rowRoom / MIN_TARGET_SIZE + 0.01));
  const wholeRows = Math.min(mostRows, fitsLastRow ? rowCount : nearestRows);
  return { listHeight: availableHeight, rowHeight: rowRoom > 0 ? rowRoom / wholeRows : rowHeight };
}

/** How many whole rows a scrolling list shows at a time. */
export function countRowsInView({ rowCount, listHeight, rowHeight, verticalPaddingTop }) {
  const fittingRows = Math.floor((listHeight - verticalPaddingTop + 1) / rowHeight);
  return Math.min(rowCount, Math.max(0, fittingRows));
}

/**
 * The sums of the card's counts: every patient with each value (`total`) and, with a
 * filter on, the selected ones (`included`, undefined until every row's count is in).
 * The values under an expanded group are already part of the group's own count, and the patients
 * without a value are not part of any.
 */
export function sumRowCounts(rows) {
  let total = 0;
  let included = 0;
  let hasIncluded = rows.length > 0;
  rows.forEach((row) => {
    if (row.isChild || row.isNotDocumented) {
      return;
    }
    total += row.value;
    if (row.includedValue === undefined) {
      hasIncluded = false;
      return;
    }
    included += row.includedValue;
  });
  return { total, included: hasIncluded ? included : undefined };
}

/**
 * Reshape raw chart rows into the normalized shape the chart renders. Drops
 * rows with an empty label; coerces numeric/patient-id fields defensively.
 */
export function normalizeChartData(data) {
  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((item) => {
      const rawLabel = typeof item?.label === "string" ? item.label : String(item?.label ?? "");
      const label = rawLabel.trim();
      const rawDisplayLabel =
        typeof item?.displayLabel === "string" ? item.displayLabel : String(item?.displayLabel ?? "");
      const displayLabel = rawDisplayLabel.trim() || label;
      const numericValue = Number(item?.value);
      const value = Number.isFinite(numericValue) ? Math.max(0, numericValue) : 0;
      const numericIncludedValue = Number(item?.includedValue);
      const includedValue = Number.isFinite(numericIncludedValue) ? Math.max(0, numericIncludedValue) : undefined;
      const numericAvailableValue = Number(item?.availableValue);
      const availableValue =
        item?.availableValue !== undefined && item?.availableValue !== null && Number.isFinite(numericAvailableValue)
          ? Math.max(0, numericAvailableValue)
          : undefined;
      const patientIds = parsePatientIds(
        item?.patientIds ?? item?.patient_ids ?? item?.patientId ?? item?.patient_id
      );
      return {
        label,
        displayLabel,
        value,
        includedValue,
        availableValue,
        patientIds,
        isRolledUp: Boolean(item?._isRolledUp),
        isExpandable: Boolean(item?._expandable),
        isChild: Boolean(item?._isChild),
        isExpandedParent: Boolean(item?._isExpandedParent),
        groupRank: Number(item?.groupRank) || 0,
        isNotDocumented: Boolean(item?.isNotDocumented),
        explanation: String(item?.explanation || ""),
      };
    })
    .filter((item) => item.label.length > 0);
}

/**
 * Sort normalized rows by the active mode. Hierarchical data keeps parents with
 * their children; flat data is a straight comparator sort.
 */
export function sortChartData(normalizedData, { sortMode, customSortIndexMap = null, hasHierarchyRows = false } = {}) {
  const rows = [...(Array.isArray(normalizedData) ? normalizedData : [])];

  if (hasHierarchyRows) {
    return sortHierarchicalRows(rows, sortMode, customSortIndexMap);
  }

  rows.sort((leftRow, rightRow) => compareRowsBySortMode(leftRow, rightRow, sortMode, customSortIndexMap));
  return rows;
}

/**
 * Pure SVG layout math for the chart: row/bar/font metrics (density- and
 * font-scale aware), the label/bar/count column geometry pinned to the right
 * edge, and the intrinsic chart height. Returns every derived pixel metric the
 * render needs. `labelColumnMaxShare` is the most of the label and bar room the labels may take, for a
 * card whose names need more of it than the default. No viewport/virtualization state — that stays in the component.
 */
export function computeChartGeometry({
  isCompactDensity,
  safeFontScale,
  safeBarRegionScale,
  chartWidth,
  maxLabelLength,
  maxCountLabelLength,
  hasHierarchyRows,
  rowCount,
  labelColumnMaxShare = isCompactDensity
    ? COMPACT_LABEL_COLUMN_MAX_SHARE
    : LABEL_COLUMN_MAX_SHARE * LABEL_COLUMN_SHARE_MULTIPLIER,
}) {
  const textFontSize = isCompactDensity
    ? Math.max(9, typePx(TYPE.axisTick, safeFontScale))
    : Math.max(10, typePx(TYPE.caption, safeFontScale));
  const rowHeight = isCompactDensity
    ? MIN_TARGET_SIZE
    : Math.min(34, Math.max(28, Math.round(30 * safeFontScale)));
  const barHeight = isCompactDensity
    ? Math.min(14, Math.max(10, Math.round(12 * safeFontScale)))
    : Math.min(22, Math.max(16, Math.round(18 * safeFontScale)));
  const dotRadius = Math.max(2, Math.round(PATIENT_DOT_RADIUS * safeFontScale));
  const dotHitRadius = Math.max(8, dotRadius + 4);
  const countColumnWidth = Math.max(
    COUNT_COLUMN_MIN_WIDTH,
    Math.ceil(maxCountLabelLength * textFontSize * 0.62) + 12
  );

  const hierarchyInsetWidth = hasHierarchyRows ? HIERARCHY_ICON_HIT_WIDTH + HIERARCHY_CHILD_INDENT : 0;
  const columnGap = Math.max(6, Math.round(8 * safeFontScale));
  // Pin count to the right edge first; derive bar region from remaining space.
  const countColumnStartX = chartWidth - RIGHT_PADDING - countColumnWidth;
  const labelBarRegionWidth = Math.max(0, countColumnStartX - columnGap - LEFT_PADDING);
  const estimatedLabelWidth = Math.ceil(maxLabelLength * textFontSize * 0.58) + 16 + hierarchyInsetWidth;
  const minLabelWidth = isCompactDensity
    ? Math.ceil(52 + safeFontScale * 6)
    : Math.ceil(78 + safeFontScale * 14);
  const maxLabelWidth = Math.max(
    isCompactDensity ? 60 : 82,
    Math.round(labelBarRegionWidth * labelColumnMaxShare)
  );
  // The count is never cut off or drawn over: in a narrow chart the label gives way
  // first, then the bar.
  const widestLabelBesideBar = Math.max(0, labelBarRegionWidth - columnGap - MIN_BAR_WIDTH);
  const labelColumnWidth = Math.min(
    maxLabelWidth,
    Math.max(minLabelWidth, estimatedLabelWidth),
    Math.max(MIN_LABEL_COLUMN_WIDTH, widestLabelBesideBar)
  );
  const barStartX = LEFT_PADDING + labelColumnWidth + columnGap;
  const fullBarMaxWidth = Math.max(0, countColumnStartX - columnGap - barStartX);
  const barMaxWidth = Math.max(
    Math.min(MIN_BAR_WIDTH, fullBarMaxWidth),
    Math.round(fullBarMaxWidth * safeBarRegionScale)
  );
  const maxLabelCharacters = Math.max(
    3,
    Math.floor((labelColumnWidth - 12 - hierarchyInsetWidth) / Math.max(1, textFontSize * 0.58))
  );

  const columnHeaderHeight = Math.max(24, Math.round(26 * safeFontScale));
  const columnHeaderFontSize = Math.max(10, typePx(TYPE.badge, safeFontScale));
  const verticalPaddingTop = isCompactDensity ? 3 : 4;
  const verticalPaddingBottom = isCompactDensity ? 3 : 4;
  const calculatedHeight = Math.max(
    rowHeight + verticalPaddingTop + verticalPaddingBottom,
    rowCount * rowHeight + verticalPaddingTop + verticalPaddingBottom
  );

  return {
    textFontSize,
    rowHeight,
    barHeight,
    dotRadius,
    dotHitRadius,
    countColumnWidth,
    hierarchyInsetWidth,
    columnGap,
    countColumnStartX,
    labelBarRegionWidth,
    estimatedLabelWidth,
    minLabelWidth,
    maxLabelWidth,
    labelColumnWidth,
    barStartX,
    fullBarMaxWidth,
    barMaxWidth,
    maxLabelCharacters,
    columnHeaderHeight,
    columnHeaderFontSize,
    verticalPaddingTop,
    verticalPaddingBottom,
    calculatedHeight,
  };
}
