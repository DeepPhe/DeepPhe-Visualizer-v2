import { TYPE } from "../../constants/typography";

export const FILTER_SECTION_COLUMN_CAP_BY_BREAKPOINT = Object.freeze({
  xs: 1,
  sm: 2,
  md: 3,
  lg: 6,
  xl: 6,
});

// Minimum on-screen widths used to cap how finely the breakpoint-based column
// counts may subdivide the available space. These keep filter cards readable
// (titles, bars, and counts not cut off) regardless of viewport width.
export const FILTER_SECTION_LANE_MIN_WIDTH_PX = 460;
export const FILTER_CARD_MIN_WIDTH_PX = 240;

/**
 * Reduce a configured column count so each resulting column is at least
 * `minColumnWidthPx` wide given `availableWidthPx`. When the available width is
 * unknown (0) the configured cap is returned unchanged.
 * @returns {number}
 */
export function capColumnsByWidth(configuredColumns, availableWidthPx, minColumnWidthPx) {
  const cap = Math.max(1, Math.floor(Number(configuredColumns) || 1));
  const width = Number(availableWidthPx) || 0;
  const minWidth = Math.max(1, Number(minColumnWidthPx) || 1);
  if (width <= 0) {
    return cap;
  }
  const widthCap = Math.max(1, Math.floor(width / minWidth));
  return Math.max(1, Math.min(cap, widthCap));
}

/**
 * Assign measured masonry items to globally balanced columns while keeping the
 * first visible row anchored left-to-right. Items remain in their original DOM
 * order; callers apply the returned column number with CSS `order`.
 *
 * The section count on the filter page is deliberately small, so an exact
 * search gives a visibly better result than the usual one-item-at-a-time
 * shortest-column heuristic. A bounded LPT fallback keeps the helper safe for
 * unexpectedly large custom configurations.
 */
export function buildBalancedMasonryLayout(items = [], columnCount = 1, spacingPx = 0) {
  const normalizedItems = (Array.isArray(items) ? items : [])
    .map((item, index) => ({
      id: String(item?.id ?? index),
      height: Math.max(0, Number(item?.height) || 0),
    }))
    .filter((item) => item.height > 0);
  const resolvedColumnCount = Math.max(
    1,
    Math.min(normalizedItems.length || 1, Math.floor(Number(columnCount) || 1))
  );
  const resolvedSpacing = Math.max(0, Number(spacingPx) || 0);
  const columnById = {};

  if (normalizedItems.length === 0) {
    return { columnById, columnHeights: [], height: 0 };
  }

  const columnHeights = Array(resolvedColumnCount).fill(0);
  const assignments = Array(normalizedItems.length).fill(0);
  const itemOuterHeight = (item) => item.height + resolvedSpacing;

  // Preserve the page's priority hierarchy: the first N domains always form
  // the first visible row, one per column.
  for (let index = 0; index < resolvedColumnCount; index += 1) {
    assignments[index] = index;
    columnHeights[index] += itemOuterHeight(normalizedItems[index]);
  }

  const remainingCount = normalizedItems.length - resolvedColumnCount;
  const searchSize = resolvedColumnCount ** Math.max(0, remainingCount);
  let best = null;

  const considerCurrentAssignment = () => {
    const maxHeight = Math.max(...columnHeights);
    const minHeight = Math.min(...columnHeights);
    const range = maxHeight - minHeight;
    const sequentialPenalty = assignments.reduce(
      (sum, columnIndex, itemIndex) =>
        sum + (columnIndex === itemIndex % resolvedColumnCount ? 0 : 1),
      0
    );
    const score = [range, maxHeight, sequentialPenalty];
    const isBetter =
      !best ||
      score.some(
        (value, scoreIndex) =>
          value < best.score[scoreIndex] &&
          score.slice(0, scoreIndex).every((entry, entryIndex) => entry === best.score[entryIndex])
      );
    if (isBetter) {
      best = {
        score,
        assignments: [...assignments],
        columnHeights: [...columnHeights],
      };
    }
  };

  if (searchSize <= 100000) {
    const search = (itemIndex) => {
      if (itemIndex >= normalizedItems.length) {
        considerCurrentAssignment();
        return;
      }
      const outerHeight = itemOuterHeight(normalizedItems[itemIndex]);
      for (let columnIndex = 0; columnIndex < resolvedColumnCount; columnIndex += 1) {
        assignments[itemIndex] = columnIndex;
        columnHeights[columnIndex] += outerHeight;
        search(itemIndex + 1);
        columnHeights[columnIndex] -= outerHeight;
      }
    };
    search(resolvedColumnCount);
  } else {
    // Large custom layouts: place the tallest remaining domains first into the
    // current shortest column, then restore source order within each column.
    normalizedItems
      .map((item, index) => ({ item, index }))
      .slice(resolvedColumnCount)
      .sort((left, right) => right.item.height - left.item.height || left.index - right.index)
      .forEach(({ item, index }) => {
        const shortestColumn = columnHeights.indexOf(Math.min(...columnHeights));
        assignments[index] = shortestColumn;
        columnHeights[shortestColumn] += itemOuterHeight(item);
      });
    considerCurrentAssignment();
  }

  best.assignments.forEach((columnIndex, itemIndex) => {
    columnById[normalizedItems[itemIndex].id] = columnIndex + 1;
  });

  return {
    columnById,
    columnHeights: best.columnHeights,
    // MUI Masonry adds one spacing unit beyond its measured max column height.
    height: Math.ceil(Math.max(...best.columnHeights) + resolvedSpacing),
  };
}

/**
 * The column heights and total height of items that already have a column each (`columnById`,
 * 1-based, as buildBalancedMasonryLayout returns). Used after the user folds or unfolds a section,
 * so the other sections stay where they are instead of being balanced again.
 * Returns null when an item has no column yet.
 */
export function buildFixedColumnMasonryLayout(items = [], columnById = {}, columnCount = 1, spacingPx = 0) {
  const normalizedItems = (Array.isArray(items) ? items : [])
    .map((item, index) => ({
      id: String(item?.id ?? index),
      height: Math.max(0, Number(item?.height) || 0),
    }))
    .filter((item) => item.height > 0);
  const resolvedSpacing = Math.max(0, Number(spacingPx) || 0);
  const resolvedColumnCount = Math.max(1, Math.floor(Number(columnCount) || 1));
  const columnHeights = Array(resolvedColumnCount).fill(0);
  const nextColumnById = {};
  for (const item of normalizedItems) {
    const column = Number(columnById[item.id]);
    if (!Number.isInteger(column) || column < 1 || column > resolvedColumnCount) {
      return null;
    }
    nextColumnById[item.id] = column;
    columnHeights[column - 1] += item.height + resolvedSpacing;
  }
  if (normalizedItems.length === 0) {
    return { columnById: nextColumnById, columnHeights: [], height: 0 };
  }
  return {
    columnById: nextColumnById,
    columnHeights,
    height: Math.ceil(Math.max(...columnHeights) + resolvedSpacing),
  };
}

/**
 * The columns of the filter page's sections. Sections keep their `pinnedColumnById` columns when
 * those cover exactly these sections; otherwise they are balanced, counting a section the user
 * folded at its `unfoldedHeight` so that folded sections stay spread over the columns and are still
 * balanced once opened. The returned heights are always those of the sections as drawn.
 * @param {Array<{ id: string, height: number, unfoldedHeight?: number }>} items
 */
export function buildSectionColumnsLayout(items = [], pinnedColumnById = {}, columnCount = 1, spacingPx = 0) {
  const pinnedLayout =
    Object.keys(pinnedColumnById).length === items.length
      ? buildFixedColumnMasonryLayout(items, pinnedColumnById, columnCount, spacingPx)
      : null;
  if (pinnedLayout) {
    return pinnedLayout;
  }
  const balancedLayout = buildBalancedMasonryLayout(
    items.map((item) => ({ id: item.id, height: item.height > 0 ? Math.max(item.height, item.unfoldedHeight || 0) : 0 })),
    columnCount,
    spacingPx
  );
  return buildFixedColumnMasonryLayout(items, balancedLayout.columnById, columnCount, spacingPx) || balancedLayout;
}

export const FILTER_SECTION_LABEL_SX = {
  display: "block",
  fontSize: TYPE.groupTitle.fontSize,
  fontWeight: TYPE.groupTitle.fontWeight,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "text.secondary",
  mb: 0.5,
};

export const FILTER_SET_RENDER_PRIORITY = Object.freeze([
  "demographics",
  "cancer-type",
  "tumor-anatomy",
  "staging",
  "pathology",
  "clinical-status",
  "biomarkers",
  "treatment",
  "possible-comorbidities",
  "uncategorized-omop",
  "uncategorized-attributes",
  "uncategorized-concepts",
]);

export const FILTER_SECTION_LAYOUT_COLUMNS = Object.freeze({
  compact: { xs: 1, sm: 2, md: 3, lg: 4, xl: 4 },
  standard: { xs: 1, sm: 1, md: 2, lg: 3, xl: 3 },
});

export const DEFAULT_FILTER_SET_CARD_COLUMN_CAP = Object.freeze({
  xs: 1,
  sm: 1,
  md: 2,
  lg: 2,
  xl: 2,
});

export const FILTER_SET_CARD_COLUMN_CAP_BY_ID = Object.freeze({
  demographics: { xs: 1, sm: 1, md: 3, lg: 3, xl: 3 },
  "cancer-type": { xs: 1, sm: 1, md: 2, lg: 2, xl: 2 },
  "tumor-anatomy": { xs: 1, sm: 1, md: 2, lg: 3, xl: 3 },
  staging: { xs: 1, sm: 2, md: 2, lg: 3, xl: 3 },
  pathology: { xs: 1, sm: 1, md: 2, lg: 2, xl: 3 },
  biomarkers: { xs: 1, sm: 1, md: 2, lg: 2, xl: 3 },
  treatment: { xs: 1, sm: 1, md: 2, lg: 3, xl: 3 },
  "clinical-status": { xs: 1, sm: 1, md: 2, lg: 2, xl: 3 },
  "possible-comorbidities": { xs: 1, sm: 1, md: 2, lg: 2, xl: 3 },
  "uncategorized-omop": { xs: 1, sm: 1, md: 2, lg: 2, xl: 2 },
  "uncategorized-attributes": { xs: 1, sm: 1, md: 2, lg: 2, xl: 2 },
  "uncategorized-concepts": { xs: 1, sm: 1, md: 2, lg: 2, xl: 2 },
});

// Minimum number of charted values a filter card must have to claim its own
// dedicated column. Tunable per density: standard rows are ~1.5x taller
// (rowHeight ~30 vs ~20), so a value list reaches "its own browseable lane"
// length at fewer values there; compact and compact-plus share the tighter row
// height and tolerate longer shared columns.
export const OVERSIZED_MIN_ROWS_BY_DENSITY = Object.freeze({
  standard: 18,
  compact: 25,
  "compact-plus": 25,
});

/**
 * Dedicated-column threshold for a density, in the form the layout machinery
 * expects. The packer compares `rowCount > threshold`, so this returns one less
 * than the inclusive minimum — a card with at least the configured minimum
 * number of charted values gets its own column.
 * @param {string} densityMode "standard" | "compact" | "compact-plus"
 * @returns {number}
 */
export function getOversizedRowThreshold(densityMode) {
  const minRows = OVERSIZED_MIN_ROWS_BY_DENSITY[densityMode] ?? OVERSIZED_MIN_ROWS_BY_DENSITY.standard;
  return Math.max(0, Math.floor(minRows) - 1);
}

export function resolvePackedGridSpan({ displayName = "", rowCount = 0 } = {}) {
  const safeRowCount = Math.max(0, Number(rowCount) || 0);
  const safeNameLength = String(displayName || "").trim().length;

  if (safeRowCount <= 2 && safeNameLength <= 14) {
    return { xs: 1, sm: 1, md: 1, lg: 2, xl: 2 };
  }
  if (safeRowCount >= 12 || safeNameLength >= 28) {
    return { xs: 1, sm: 2, md: 3, lg: 4, xl: 4 };
  }
  if (safeRowCount >= 8 || safeNameLength >= 22) {
    return { xs: 1, sm: 2, md: 2, lg: 3, xl: 3 };
  }
  return { xs: 1, sm: 2, md: 2, lg: 3, xl: 3 };
}

export function toResolvedColumnCap(value, fallback = 1) {
  const numericValue = Number(value);
  const safeFallback = Math.max(1, Number(fallback) || 1);
  return Number.isFinite(numericValue) && numericValue > 0 ? Math.max(1, Math.floor(numericValue)) : safeFallback;
}

export function resolveResponsiveColumnCap(
  columnCapByBreakpoint = FILTER_SECTION_COLUMN_CAP_BY_BREAKPOINT,
  { isSmUp = false, isMdUp = false, isLgUp = false, isXlUp = false } = {}
) {
  const xsCap = toResolvedColumnCap(columnCapByBreakpoint?.xs, 1);
  const smCap = toResolvedColumnCap(columnCapByBreakpoint?.sm, xsCap);
  const mdCap = toResolvedColumnCap(columnCapByBreakpoint?.md, smCap);
  const lgCap = toResolvedColumnCap(columnCapByBreakpoint?.lg, mdCap);
  const xlCap = toResolvedColumnCap(columnCapByBreakpoint?.xl, lgCap);

  if (isXlUp) {
    return xlCap;
  }
  if (isLgUp) {
    return lgCap;
  }
  if (isMdUp) {
    return mdCap;
  }
  if (isSmUp) {
    return smCap;
  }
  return xsCap;
}

export function getFilterSetCardColumnsByBreakpoint(
  filterSetId,
  itemCount = 1,
  { isSmUp = false, isMdUp = false, isLgUp = false, isXlUp = false } = {}
) {
  const spanConfig =
    FILTER_SET_CARD_COLUMN_CAP_BY_ID[String(filterSetId || "").trim()] || DEFAULT_FILTER_SET_CARD_COLUMN_CAP;
  const cappedItemCount = Math.max(1, Number(itemCount) || 1);
  const resolvedColumns = resolveResponsiveColumnCap(spanConfig, {
    isSmUp,
    isMdUp,
    isLgUp,
    isXlUp,
  });
  return Math.max(1, Math.min(cappedItemCount, resolvedColumns));
}

export function getFilterSetPriorityIndex(filterSetId) {
  const normalizedId = String(filterSetId || "").trim();
  const configuredIndex = FILTER_SET_RENDER_PRIORITY.indexOf(normalizedId);
  if (configuredIndex >= 0) {
    return configuredIndex;
  }
  return FILTER_SET_RENDER_PRIORITY.length;
}
