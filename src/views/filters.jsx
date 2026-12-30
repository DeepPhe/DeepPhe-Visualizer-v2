import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Box,
  CircularProgress,
  CssBaseline,
  GlobalStyles,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha, createTheme } from "@mui/material/styles";
import Masonry from "@mui/lab/Masonry";
import { getSummary as getOmopSummary } from "../controllers/omap";
import { getSummary as getAttributesSummary } from "../controllers/attributes";
import { getSummary as getConceptsSummary } from "../controllers/concepts";
import {
  fetchDeepPheFilterCount,
  fetchDeepPheFilterCountBatch,
  fetchDeepPheFilterSummary,
  fetchPatientDocuments,
} from "../clients/deepphe-data-api";
import { useBatchDataLoader } from "../hooks/useBatchDataLoader";
import { useMergedFilterCards } from "../hooks/useMergedFilterCards";
import { useNotDocumentedCounts } from "../hooks/useNotDocumentedCounts";
import { useRollupParentTotals } from "../hooks/useRollupParentTotals";
import { usePatientsWithValueByCard } from "../hooks/usePatientsWithValueByCard";
import { useThemeBuilderState } from "../hooks/useThemeBuilderState";
import { useMeasurementConvergenceGuard } from "../hooks/useMeasurementConvergenceGuard";
import {
  CANCER_SOURCE,
  FONT_SCALE_OPTIONS,
  findClosestFontScaleIndex,
  useFilterPagePreferences,
} from "../hooks/useFilterPagePreferences";
import { getThemeByKey } from "../themes";
import {
  THEME_EDITOR_MENU_VALUE,
  buildThemeColorOverridePatch,
  collectThemeColorEntries,
} from "./filters/themeColorOverrides";
import { normalizeClassName, summarizeInstances } from "../utils/dataProcessing";
import { endSpan, logMilestone, startSpan } from "../utils/perfTracker";
import { ProfileBoundary, ROOT_PROFILE_ID, countRender, useRenderCause } from "../utils/renderProfile";
import { getOnScreenCardKeys, orderCountRequestsForDisplay } from "./filters/countRequestOrder";
import { createIncludedRowsBuilder } from "./filters/includedRows";
import { resolveFilterSetsWithExtras, resolveFilterSetsForAttributesAndConcepts } from "./filterSets";
import {
  buildFilterSectionLayout,
  estimateCardHeight,
  snapCardHeightToWholeRows,
} from "./filterLayout";
import ReducedMotionStyles from "../components/ReducedMotionStyles";
import SkipLink from "../components/SkipLink";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { DOCK_SCROLL_PADDING_STYLES } from "../hooks/useStickyTopOffset";
import ThemeProvider from "./filters/StableThemeProvider";
import FilterSectionCard from "./filters/FilterSectionCard";
import FilterDetailModal from "./filters/FilterDetailModal";
import ThemeBuilderDialog from "./filters/ThemeBuilderDialog";
import FiltersToolbar from "./filters/FiltersToolbar";
import ExampleCard from "./filters/ExampleCard";
import CancerSourceToggle from "./filters/CancerSourceToggle";
import { selectCancerSourceRows } from "./filters/mergedCards";
import { withNotDocumentedRow } from "./filters/notDocumented";
import { isNotDocumentedValue } from "../constants/notDocumented";
import { NOT_DOCUMENTED_FAILED_MESSAGE } from "../constants/uiExplanations";
import FilterSectionHeader from "./filters/FilterSectionHeader";
import {
  buildCollapsibleSections,
  getCardKey,
  getHiddenCardKeys,
  readCollapseOverrides,
  readSectionColumns,
  resolveCollapsedSectionIds,
  writeSectionColumns,
  writeCollapseOverrides,
} from "./filters/collapsibleSections";
import {
  FILTER_CARD_MIN_WIDTH_PX,
  FILTER_SECTION_COLUMN_CAP_BY_BREAKPOINT,
  FILTER_SECTION_LANE_MIN_WIDTH_PX,
  FILTER_SECTION_LAYOUT_COLUMNS,
  buildSectionColumnsLayout,
  capColumnsByWidth,
  getFilterSetCardColumnsByBreakpoint,
  getFilterSetPriorityIndex,
  getOversizedRowThreshold,
  resolvePackedGridSpan,
  resolveResponsiveColumnCap,
} from "./filters/layoutConfig";
import PatientDrawer from "./filters/PatientDrawer";
import {
  buildChildChartData,
  buildRollupInstanceMap,
  buildRolledUpChartData,
  isExpandable,
} from "./rollup";
import {
  AGE_AT_DX_CLASS,
  AGE_SELECTION_MODE,
  FILTER_SORT_DIMENSION,
  FILTER_SORT_DIRECTION,
  buildAgeDecileChartData,
  buildAgeDecileInstanceMap,
  filterRowsByQuery,
  getFilterCustomSortOrder,
  getFilterDisplayName,
  getFilterMaxHeightPx,
  getSortDimensionFromMode,
  getSortDirectionFromMode,
  isAttributeRollupClass,
  normalizeChartSortMode,
  normalizeInstanceValues,
  normalizeFilterInstances,
  getAttributeBarValueField,
  toChartData,
  toDisplayInstanceValue,
  toSortMode,
  withCompactCustomSortOrder,
  withCompactFilterLabels,
} from "./filters/filterDefinitions";
import { formatSelectionText } from "./filters/cohortNarrative";
import { buildPatientIdIndex, computeFilterPatientSet } from "./filters/clientFilterMath";
import {
  buildActiveFilters,
  getFilterClassKey,
  getFilterRowKey,
  getRowInstancesForClass,
  isSameFilterClass,
  resolveRequestFilters,
  syncExpandedParentsByClass,
  syncSelectionByClass,
  toFilterItem,
} from "./filters/filterRequest";
import {
  buildPatientSummaryFromFilterSummary,
  getZeroResultHint,
  normalizeCountResponse,
  normalizePatientIds,
  resolveDocumentCountFromPayload,
  transformSummaryToGridRow,
} from "./filters/patientSummaryNormalization";
import {
  FONT_FAMILY_OPTIONS,
  applyHighContrast,
  getInitialFontFamilyKey,
  getScaledCustomThemeValues,
} from "./filters/filterAppearance";

// Shared frozen empty array used as a stable fallback for per-card selection
// values. A fresh `[]` fallback would give each memoized card a new prop
// identity every render, defeating React.memo on HorizontalBarFilter.
const EMPTY_SELECTION = Object.freeze([]);
const CANCER_CLASS = "CANCER";
// The Cancer card's names are long and can start with their source, so they get more room than the bars.
const CANCER_LABEL_COLUMN_MAX_SHARE = 0.72;
const EXAMPLE_CARD_ID = "example-card";

const PATIENT_GRID_DEFAULT_PAGE_SIZE = 10;
const PATIENT_GRID_MAXIMIZED_PAGE_SIZE = 40;
const INLINE_PATIENT_IDS_THRESHOLD = 20;
// "Available" counts (how many patients a row would bring in if it were also selected) share the
// included-count maps and the request pipeline; this prefix keeps their keys apart.
const AVAILABLE_COUNT_KEY_PREFIX = "available::";
// Large enough to hold every row of the page (about 12,000 on the 4906 corpus), so a rerun with the
// same filters is answered from the cache instead of the network.
const ROW_COUNT_CACHE_MAX_ENTRIES = 40000;
// While a row-count pass streams in, results are applied in a few updates: the first at once, then
// with growing gaps up to this long.
const STREAMED_COUNTS_FLUSH_STEP_MS = 300;
const STREAMED_COUNTS_FLUSH_MAX_MS = 1200;
const getStreamedCountsFlushGapMs = (flushCount) =>
  flushCount <= 0 ? 0 : Math.min(STREAMED_COUNTS_FLUSH_MAX_MS, STREAMED_COUNTS_FLUSH_STEP_MS * flushCount);
const clientFilterIndexIds = new WeakMap();
let nextClientFilterIndexId = 1;
function getClientFilterIndexId(index) {
  if (!index || typeof index !== "object") {
    return 0;
  }
  if (!clientFilterIndexIds.has(index)) {
    clientFilterIndexIds.set(index, nextClientFilterIndexId++);
  }
  return clientFilterIndexIds.get(index);
}
// Below this cohort size, load the per-instance patient-id breakdown once and
// compute row numerators / dot patient ids in the browser via set intersection
// (see clientFilterMath) instead of asking the server for every row on each
// selection. Above it, the per-instance patient-id payload gets large, so we
// keep the server-side included-counts batch.
const CLIENT_FILTER_MATH_MAX_PATIENTS = 300;
const OPEN_DYSLEXIC_FONT_LINK_ID = "open-dyslexic-font-link";
const OPEN_DYSLEXIC_FONT_LINK_HREF = "https://fonts.cdnfonts.com/css/opendyslexic";
const SHOULD_LOG_FILTERS_PERF = process.env.NODE_ENV !== "production";
const DOCUMENT_COUNT_EXCLUDE_PROPERTIES = [
  "name",
  "type",
  "date",
  "episode",
  "text",
  "mentions",
  "mentionRelations",
  "sections",
];

function hasPositiveDocumentCount(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue > 0;
}

async function hydrateMissingPatientDocumentCounts(rows = []) {
  const rowsNeedingCounts = rows.filter(
    (row) => row?.patientId && !hasPositiveDocumentCount(row?.docCount)
  );

  if (rowsNeedingCounts.length === 0) {
    return rows;
  }

  const countEntries = await Promise.all(
    rowsNeedingCounts.map(async (row) => {
      const documentsPayload = await fetchPatientDocuments(row.patientId, {
        excludeProperties: DOCUMENT_COUNT_EXCLUDE_PROPERTIES,
      }).catch(() => null);
      const resolvedCount = resolveDocumentCountFromPayload(documentsPayload);
      return [row.patientId, resolvedCount];
    })
  );
  const countsByPatientId = new Map(
    countEntries.filter(([, documentCount]) => hasPositiveDocumentCount(documentCount))
  );

  if (countsByPatientId.size === 0) {
    return rows;
  }

  return rows.map((row) => {
    const resolvedCount = countsByPatientId.get(row.patientId);
    return hasPositiveDocumentCount(resolvedCount) ? { ...row, docCount: resolvedCount } : row;
  });
}

function toRowCountCacheKey(rowRequestFilters = [], includePatientIds = false) {
  return `${includePatientIds ? "withPatientIds" : "withoutPatientIds"}|${JSON.stringify(rowRequestFilters)}`;
}

// Per-lane height estimate for the outer section Masonry's first paint. See
// toMasonryDefaultHeight for why this matters.
// More than a card can grow in one step (see the section columns' height).
const SECTION_COLUMN_HEADROOM_PX = 1200;
const MASONRY_SECTION_LANE_DEFAULT_HEIGHT_PX = 420;

// First-paint sizing for MUI Masonry's SSR fast path. Passing
// defaultColumns + defaultHeight + defaultSpacing makes Masonry emit a CSS-only
// multi-column layout on the very first paint. Without them, Masonry renders
// `display:flex; flex-flow:column wrap` with NO container height until its
// ResizeObserver measures children (deferred behind a requestAnimationFrame, so
// after first paint). With no height to wrap against, every card collapses into
// one vertical column, then snaps into the grid a frame later — the "filters
// flash as a vertical line, then render normally" bug. defaultHeight only needs
// to approximate one column's height; Masonry replaces it with the measured
// height on mount, so steady-state layout is unchanged.
function toMasonryDefaultHeight(estimatedColumnHeightPx, fallbackPx = 240) {
  const numeric = Math.round(Number(estimatedColumnHeightPx) || 0);
  return numeric > 0 ? numeric : fallbackPx;
}

function FiltersViewContent() {
  countRender("body");
  useDocumentTitle("Patient Cohort Explorer");
  const {
    themeKey,
    fontScale,
    highContrast,
    reducedMotion,
    filterPanelDensityMode,
    isCompactDensity,
    isCompactPlusDensity,
    stackGapPx,
    slackDistributionMode,
    showBarBehindDots,
    barLengthMode,
    toggleBarLengthMode,
    defaultSortMode,
    changeDefaultSortMode,
    cancerSource,
    changeCancerSource,
    isExampleCardOpen,
    toggleExampleCard,
    isDrawerExpanded: isPatientGridDockExpanded,
    setIsDrawerExpanded: setIsPatientGridDockExpanded,
    changeTheme,
    changeFontScale,
    toggleHighContrast,
    toggleReducedMotion,
    toggleShowBarBehindDots,
    changeFilterPanelDensityMode,
    changeStackGapPx,
    changeSlackDistributionMode,
  } = useFilterPagePreferences();
  const [fontFamilyKey] = useState(getInitialFontFamilyKey);
  const {
    isThemeBuilderOpen,
    openThemeBuilder,
    themeBuilderThemeKey,
    themeBuilderSearchQuery,
    setThemeBuilderSearchQuery,
    activeThemeColorOverrides,
    themeBuilderColorEntries,
    filteredThemeBuilderColorEntries,
    themeBuilderThemeOverrides,
    hasThemeBuilderOverrides,
    hasAnyThemeColorOverrides,
    handleThemeBuilderClose,
    handleThemeBuilderThemeChange,
    handleThemeBuilderEntryChange,
    handleThemeBuilderThemeReset,
    handleThemeBuilderResetAll,
    handleThemeBuilderApplyTheme,
  } = useThemeBuilderState({ themeKey, changeTheme });
  const selectedBaseTheme = useMemo(() => getThemeByKey(themeKey), [themeKey]);
  const activeThemeColorEntries = useMemo(() => collectThemeColorEntries(selectedBaseTheme), [selectedBaseTheme]);
  const activeThemeColorPatch = useMemo(
    () => buildThemeColorOverridePatch(activeThemeColorEntries, activeThemeColorOverrides),
    [activeThemeColorEntries, activeThemeColorOverrides]
  );
  const activeTheme = useMemo(() => {
    let theme = selectedBaseTheme;

    if (Object.keys(activeThemeColorPatch).length > 0) {
      theme = createTheme(theme, activeThemeColorPatch);
    }

    const selectedFontFamily = FONT_FAMILY_OPTIONS.find((option) => option.key === fontFamilyKey);

    if (selectedFontFamily?.stack) {
      theme = createTheme(theme, {
        typography: {
          fontFamily: selectedFontFamily.stack,
        },
      });
    }

    if (highContrast) {
      theme = applyHighContrast(theme);
    }

    if (fontScale !== 1) {
      theme = createTheme(theme, {
        custom: getScaledCustomThemeValues(theme.custom || {}, fontScale),
      });
    }

    return theme;
  }, [activeThemeColorPatch, fontFamilyKey, fontScale, highContrast, selectedBaseTheme]);
  useRenderCause("body", {
    activeTheme,
    selectedBaseTheme,
    activeThemeColorPatch,
    activeThemeColorEntries,
    activeThemeColorOverrides,
    fontFamilyKey,
    fontScale,
    highContrast,
  });
  const isSmUp = useMediaQuery(activeTheme.breakpoints.up("sm"), { noSsr: true });
  const isMdUp = useMediaQuery(activeTheme.breakpoints.up("md"), { noSsr: true });
  const isLgUp = useMediaQuery(activeTheme.breakpoints.up("lg"), { noSsr: true });
  const isXlUp = useMediaQuery(activeTheme.breakpoints.up("xl"), { noSsr: true });
  const resolvedSectionColumnCap = useMemo(
    () =>
      resolveResponsiveColumnCap(FILTER_SECTION_COLUMN_CAP_BY_BREAKPOINT, {
        isSmUp,
        isMdUp,
        isLgUp,
        isXlUp,
      }),
    [isLgUp, isMdUp, isSmUp, isXlUp]
  );
  // Measured width of the filter area, used to keep section lanes and filter
  // cards from subdividing into columns too narrow to read.
  const [filterAreaWidth, setFilterAreaWidth] = useState(0);
  const filterAreaResizeObserverRef = useRef(null);
  // The filter-area DOM node, kept so the reveal-when-settled effect below can
  // watch it for layout activity (the nested Masonry grids re-pack post-paint).
  const filterAreaNodeRef = useRef(null);
  const registerFilterArea = useCallback((node) => {
    filterAreaNodeRef.current = node || null;
    if (filterAreaResizeObserverRef.current) {
      filterAreaResizeObserverRef.current.disconnect();
      filterAreaResizeObserverRef.current = null;
    }
    if (node && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => {
        const nextWidth = Math.round(entries[0]?.contentRect?.width || 0);
        if (nextWidth > 0) {
          setFilterAreaWidth(nextWidth);
        }
      });
      observer.observe(node);
      filterAreaResizeObserverRef.current = observer;
    }
  }, []);

  const resolvedFilterSectionLayoutColumns = useMemo(
    () =>
      capColumnsByWidth(
        resolveResponsiveColumnCap(
          isCompactDensity ? FILTER_SECTION_LAYOUT_COLUMNS.compact : FILTER_SECTION_LAYOUT_COLUMNS.standard,
          {
            isSmUp,
            isMdUp,
            isLgUp,
            isXlUp,
          }
        ),
        filterAreaWidth,
        FILTER_SECTION_LANE_MIN_WIDTH_PX
      ),
    [filterAreaWidth, isCompactDensity, isLgUp, isMdUp, isSmUp, isXlUp]
  );
  const custom = useMemo(() => activeTheme.custom || {}, [activeTheme.custom]);
  const initialLoadStartRef = useRef(
    typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now()
  );
  const pageLoadSpanRef = useRef(null);
  if (!pageLoadSpanRef.current) {
    pageLoadSpanRef.current = startSpan("page_load:FiltersView", "page_load", {
      route: "/filters",
    });
  }
  const hasLoggedInitialLoadRef = useRef(false);

  const handleThemeChange = useCallback(
    (event) => {
      const nextKey = String(event?.target?.value || "");
      if (nextKey === THEME_EDITOR_MENU_VALUE) {
        openThemeBuilder(themeKey);
        return;
      }
      changeTheme(nextKey);
    },
    [themeKey, changeTheme, openThemeBuilder]
  );

  const handleFontScaleChange = changeFontScale;
  const handleHighContrastToggle = toggleHighContrast;
  const handleReducedMotionToggle = toggleReducedMotion;
  const handleShowBarBehindDotsToggle = toggleShowBarBehindDots;
  const handleFilterPanelDensityModeChange = useCallback(
    (event) => {
      changeFilterPanelDensityMode(
        String(event?.target?.value || "")
          .trim()
          .toLowerCase()
      );
    },
    [changeFilterPanelDensityMode]
  );
  const handleStackGapChange = useCallback(
    (event) => {
      changeStackGapPx(Number(event?.target?.value));
    },
    [changeStackGapPx]
  );
  const handleSlackModeChange = useCallback(
    (event) => {
      changeSlackDistributionMode(String(event?.target?.value || ""));
    },
    [changeSlackDistributionMode]
  );
  const getOmopSummaryForFilters = useCallback(() => getOmopSummary({ includePatientIds: false }), []);
  const getAttributesSummaryForFilters = useCallback(() => getAttributesSummary({ includePatientIds: false }), []);
  const getConceptsSummaryForFilters = useCallback(() => getConceptsSummary({ includePatientIds: false }), []);
  // The Close button goes away with the card, so the focus moves to the button that brings it back.
  const closeExampleCard = useCallback(() => {
    toggleExampleCard();
    document.getElementById(`${EXAMPLE_CARD_ID}-toggle`)?.focus();
  }, [toggleExampleCard]);

  const loadedData = {
    omopData: useBatchDataLoader(getOmopSummaryForFilters, "OMOP"),
    attributeData: useBatchDataLoader(getAttributesSummaryForFilters, "Attributes"),
    conceptData: useBatchDataLoader(getConceptsSummaryForFilters, "Concepts"),
  };
  const { omopData, attributeData, conceptData, mergedSourcesByCardKey, mergePlan } = useMergedFilterCards(loadedData);
  const {
    countBySources: notDocumentedCounts,
    isPending: isNotDocumentedPending,
    hasFailed: hasNotDocumentedFailed,
  } = useNotDocumentedCounts(loadedData, mergePlan);
  // Dataset-wide total patient count, resolved once as the distinct union of
  // patient IDs across every OMOP class. The bar summaries are intentionally
  // loaded without patient IDs (for speed), so this is a dedicated one-shot
  // fetch. Every patient carries OMOP demographics (gender, age at diagnosis),
  // so the OMOP union covers the full corpus. `null` until resolved.
  const [totalPatientCount, setTotalPatientCount] = useState(null);
  const [selectedOmopValuesByClass, setSelectedOmopValuesByClass] = useState({});
  const [selectedAttributeValuesByClass, setSelectedAttributeValuesByClass] = useState({});
  const [selectedConceptValuesByClass, setSelectedConceptValuesByClass] = useState({});
  const [expandedParentsByClass, setExpandedParentsByClass] = useState({});
  // Only the cards sorted on their own, in the Filter Details dialog. Every other card uses
  // defaultSortMode, set in the toolbar.
  const [omopSortModeByClass, setOmopSortModeByClass] = useState({});
  const [attributeSortModeByClass, setAttributeSortModeByClass] = useState({});
  const [conceptSortModeByClass, setConceptSortModeByClass] = useState({});
  const [activeFilterModal, setActiveFilterModal] = useState(null);
  const [activeFilterSearchQuery, setActiveFilterSearchQuery] = useState("");
  const ageAtDxSelectionMode = AGE_SELECTION_MODE.DECILE;
  const [countResult, setCountResult] = useState(null);
  const [includedCountByRowKey, setIncludedCountByRowKey] = useState({});
  const [includedPatientIdsByRowKey, setIncludedPatientIdsByRowKey] = useState({});
  const [isInitialIncludedCountsReady, setIsInitialIncludedCountsReady] = useState(false);
  // Set once the row-count pass has had its chance to start (see the effect after it).
  const [hasKickedOffInitialCounts, setHasKickedOffInitialCounts] = useState(false);
  const includedPatientIdsByRowKeyRef = useRef({});
  const hasCompletedInitialIncludedCountsLoadRef = useRef(false);
  // Per-instance patient-id index for client-side numerator/dot computation,
  // or null when the cohort is too large (server batch is used instead). Built
  // by the effect below once the total patient count is known.
  const [clientFilterIndex, setClientFilterIndex] = useState(null);
  const [countError, setCountError] = useState("");
  const [isCountLoading, setIsCountLoading] = useState(false);
  const [currentPatientGridPage, setCurrentPatientGridPage] = useState(0);
  const [openPatientIds, setOpenPatientIds] = useState([]);
  const [activeDrawerTab, setActiveDrawerTab] = useState(0);
  const [patientGridPageCache, setPatientGridPageCache] = useState(() => new Map());
  const patientGridPageCacheRef = useRef(new Map());
  const [isPatientGridPageLoading, setIsPatientGridPageLoading] = useState(false);
  const [patientGridPageError, setPatientGridPageError] = useState("");
  const [patientGridPageRetryToken, setPatientGridPageRetryToken] = useState(0);
  const [isPatientGridDockMaximized, setIsPatientGridDockMaximized] = useState(false);
  const [cardNaturalHeightByKey, setCardNaturalHeightByKey] = useState({});
  // Unbounded natural content height per card — the chart's actual desired
  // height before the per-card height cap is applied. Used by the compact-plus
  // slack stretch to cap how far a card grows, so it never expands past its
  // own content (the cause of the "stretched card with whitespace below the
  // last row" bug). Stays in sync with cardNaturalHeightByKey: written in the
  // same useLayoutEffect, frozen by the same data-card-height-override guard.
  const [cardDesiredHeightByKey, setCardDesiredHeightByKey] = useState({});
  // Height of the strip that names a long card's selected values. The card grows by it.
  const [cardSelectedStripHeightByKey, setCardSelectedStripHeightByKey] = useState({});
  // Per-card row geometry (row height, first-row offset, card chrome), measured
  // from the DOM so scrolling cards can be sized to end on a whole row at any
  // font scale.
  const [cardRowMetricsByKey, setCardRowMetricsByKey] = useState({});
  // Reveal gate: the filter sections mount (so they can be measured) but stay
  // visually hidden until the layout stops moving. This keeps the user on
  // "Loading filters…" through the burst of post-mount work — height
  // measurement, column-width settle, chart-width settle, and the nested
  // Masonry grids re-packing — and reveals one finished grid instead of empty
  // bars and overlapping cards that shuffle into place. The flip is driven by
  // the resize-quiet detector below (markFirstLayoutSettled).
  const [hasSettledFirstLayout, setHasSettledFirstLayout] = useState(false);
  const hasSettledFirstLayoutRef = useRef(false);
  const outerMasonryRef = useRef(null);
  const [balancedOuterLayout, setBalancedOuterLayout] = useState({
    columnById: {},
    height: 0,
  });
  const cardMeasureRefs = useRef({});
  const patientSummaryCacheRef = useRef(new Map());
  const rowCountResultCacheRef = useRef(new Map());
  // The row-count pass now running or last finished: its id, a signature of what it counts, and how
  // to cancel it. See the row-count effect.
  const countPassRef = useRef({ id: 0, signature: null, cancel: null });
  useEffect(
    () => () => {
      // Forget the pass as well as cancelling it, so a remount (React StrictMode does one in
      // development) starts a fresh pass instead of skipping it as a duplicate.
      countPassRef.current.cancel?.();
      countPassRef.current = { id: countPassRef.current.id + 1, signature: null, cancel: null };
    },
    []
  );
  const markInitialIncludedCountsReady = useCallback(() => {
    if (hasCompletedInitialIncludedCountsLoadRef.current) {
      return;
    }

    hasCompletedInitialIncludedCountsLoadRef.current = true;
    setIsInitialIncludedCountsReady(true);
  }, []);

  const markFirstLayoutSettled = useCallback(() => {
    if (hasSettledFirstLayoutRef.current) {
      return;
    }

    hasSettledFirstLayoutRef.current = true;
    setHasSettledFirstLayout(true);
  }, []);

  useEffect(() => {
    if (fontFamilyKey !== "open-dyslexic" || typeof document === "undefined") {
      return;
    }

    if (!document.getElementById(OPEN_DYSLEXIC_FONT_LINK_ID)) {
      const linkElement = document.createElement("link");
      linkElement.id = OPEN_DYSLEXIC_FONT_LINK_ID;
      linkElement.rel = "stylesheet";
      linkElement.href = OPEN_DYSLEXIC_FONT_LINK_HREF;
      document.head.appendChild(linkElement);
    }
  }, [fontFamilyKey]);

  useEffect(() => {
    includedPatientIdsByRowKeyRef.current = includedPatientIdsByRowKey;
  }, [includedPatientIdsByRowKey]);

  useEffect(() => {
    if (!isPatientGridDockMaximized || typeof document === "undefined") {
      return undefined;
    }

    const panelId = `drawer-tabpanel-${activeDrawerTab}`;
    let frameId = null;

    const scrollPanelToTop = () => {
      const panelElement = document.getElementById(panelId);
      if (!panelElement) {
        return;
      }
      panelElement.scrollTop = 0;
    };

    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      frameId = window.requestAnimationFrame(scrollPanelToTop);
    } else {
      scrollPanelToTop();
    }

    return () => {
      if (frameId !== null && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [activeDrawerTab, isPatientGridDockMaximized]);

  useEffect(() => {
    if (hasLoggedInitialLoadRef.current) {
      return;
    }

    if (omopData.isLoading || attributeData.isLoading) {
      return;
    }

    hasLoggedInitialLoadRef.current = true;
    const loadEndTime =
      typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
    if (pageLoadSpanRef.current) {
      endSpan(pageLoadSpanRef.current, "ok", {
        totalMs: Math.round(loadEndTime - initialLoadStartRef.current),
        omopClasses: omopData.classes.length,
        attributeClasses: attributeData.classes.length,
      });
      pageLoadSpanRef.current = null;
    }

    if (SHOULD_LOG_FILTERS_PERF) {
      logMilestone("Filters ready", Math.round(loadEndTime - initialLoadStartRef.current), {
        omopClasses: omopData.classes.length,
        attributeClasses: attributeData.classes.length,
        omopError: omopData.errorMessage || undefined,
        attributeError: attributeData.errorMessage || undefined,
      });
    }
  }, [
    attributeData.classes.length,
    attributeData.errorMessage,
    attributeData.isLoading,
    omopData.classes.length,
    omopData.errorMessage,
    omopData.isLoading,
  ]);

  const omopFilterSets = useMemo(
    () => resolveFilterSetsWithExtras(omopData.classes, "omop").filter((filterSet) => filterSet.display !== false),
    [omopData.classes]
  );
  const attributeConceptFilterSets = useMemo(
    () =>
      resolveFilterSetsForAttributesAndConcepts({
        attributes: attributeData.classes,
        concepts: conceptData.classes,
      }),
    [attributeData.classes, conceptData.classes]
  );
  const omopFilterSetById = useMemo(
    () => new Map(omopFilterSets.map((filterSet) => [filterSet.id, filterSet])),
    [omopFilterSets]
  );
  const cohortOverviewInlineAttributeFilterSets = useMemo(() => {
    return attributeConceptFilterSets.filter((filterSet) => String(filterSet?.row || "").trim() === "cohort-overview");
  }, [attributeConceptFilterSets]);
  const attributeConceptFilterSetsOutsideCohortOverview = useMemo(
    () => attributeConceptFilterSets.filter((filterSet) => String(filterSet?.row || "").trim() !== "cohort-overview"),
    [attributeConceptFilterSets]
  );
  const shouldInjectCohortOverviewAttributes = useMemo(
    () => Boolean(omopFilterSetById.get("cancer-type")) && cohortOverviewInlineAttributeFilterSets.length > 0,
    [cohortOverviewInlineAttributeFilterSets.length, omopFilterSetById]
  );
  const filterSectionsForDisplay = useMemo(() => {
    const nextSections = omopFilterSets.map((filterSet) => ({
      id: filterSet.id,
      kind: "omop",
      filterSet,
    }));

    const sectionIdsInCohortOverview = new Set(
      cohortOverviewInlineAttributeFilterSets.map((filterSet) => filterSet.id)
    );
    const attributeSections = shouldInjectCohortOverviewAttributes
      ? attributeConceptFilterSetsOutsideCohortOverview
      : attributeConceptFilterSets;

    attributeSections.forEach((filterSet) => {
      if (shouldInjectCohortOverviewAttributes && sectionIdsInCohortOverview.has(filterSet.id)) {
        return;
      }
      nextSections.push({
        id: filterSet.id,
        kind: "attributes",
        filterSet,
      });
    });

    return nextSections.sort((leftSection, rightSection) => {
      const priorityDelta = getFilterSetPriorityIndex(leftSection.id) - getFilterSetPriorityIndex(rightSection.id);
      if (priorityDelta !== 0) {
        return priorityDelta;
      }
      return String(leftSection.id || "").localeCompare(String(rightSection.id || ""));
    });
  }, [
    attributeConceptFilterSets,
    attributeConceptFilterSetsOutsideCohortOverview,
    cohortOverviewInlineAttributeFilterSets,
    omopFilterSets,
    shouldInjectCohortOverviewAttributes,
  ]);

  // Collapsible sections. The user's choices are saved per browser. A collapsed section draws no cards
  // and asks for no row counts.
  const [collapseOverrides, setCollapseOverrides] = useState(() => readCollapseOverrides());
  const collapseOverridesRef = useRef(collapseOverrides);
  const collapsibleSections = useMemo(
    () => buildCollapsibleSections([...omopFilterSets, ...attributeConceptFilterSets]),
    [attributeConceptFilterSets, omopFilterSets]
  );
  const collapsedSectionIds = useMemo(
    () => resolveCollapsedSectionIds(collapsibleSections, collapseOverrides),
    [collapseOverrides, collapsibleSections]
  );
  const hiddenCardKeys = useMemo(
    () => getHiddenCardKeys(collapsibleSections, collapsedSectionIds),
    [collapsedSectionIds, collapsibleSections]
  );
  // The column of each section at the user's last fold or unfold, for one layout (column count and
  // density). Sections keep these columns instead of being balanced again, so nothing else on the
  // page jumps; they are saved with the fold choices, so a refresh restores the same arrangement.
  const outerLayoutKey = `${resolvedFilterSectionLayoutColumns}:${
    isCompactPlusDensity ? "compact-plus" : isCompactDensity ? "compact" : "standard"
  }`;
  const pinnedSectionColumnsRef = useRef(null);
  if (pinnedSectionColumnsRef.current === null) {
    pinnedSectionColumnsRef.current = readSectionColumns();
  }
  const currentSectionColumnsRef = useRef(null);
  currentSectionColumnsRef.current = { layoutKey: outerLayoutKey, columnById: balancedOuterLayout.columnById };
  const pinSectionColumns = useCallback(() => {
    const hasColumns = Object.keys(currentSectionColumnsRef.current.columnById).length > 0;
    if (hasColumns) {
      pinnedSectionColumnsRef.current = currentSectionColumnsRef.current;
    }
    return hasColumns;
  }, []);
  const handleSectionToggle = useCallback((sectionId, isCollapsedNow) => {
    if (pinSectionColumns()) {
      writeSectionColumns(currentSectionColumnsRef.current);
    }
    const nextOverrides = { ...collapseOverridesRef.current, [sectionId]: !isCollapsedNow };
    collapseOverridesRef.current = nextOverrides;
    writeCollapseOverrides(nextOverrides);
    setCollapseOverrides(nextOverrides);
  }, [pinSectionColumns]);
  const orderedOmopClasses = useMemo(
    () => omopFilterSets.flatMap((filterSet) => filterSet.filters.map((filter) => filter.key)),
    [omopFilterSets]
  );
  const orderedAttributeFilterClasses = useMemo(
    () =>
      attributeConceptFilterSets.flatMap((filterSet) =>
        filterSet.filters.filter((f) => f.type === "attributes").map((f) => f.key)
      ),
    [attributeConceptFilterSets]
  );
  const orderedConceptClasses = useMemo(
    () =>
      attributeConceptFilterSets.flatMap((filterSet) =>
        filterSet.filters.filter((f) => f.type === "concepts").map((f) => f.key)
      ),
    [attributeConceptFilterSets]
  );
  const isCancerCardMerged = Boolean(mergedSourcesByCardKey[getFilterClassKey("omop", CANCER_CLASS)]);
  // With one source chosen, the selected values of the other stay listed, so the rows depend on them.
  const selectedCancerValues = selectedOmopValuesByClass[CANCER_CLASS];
  const keptCancerValues =
    isCancerCardMerged && cancerSource !== CANCER_SOURCE.BOTH && selectedCancerValues
      ? selectedCancerValues
      : EMPTY_SELECTION;
  // The same for its "Not documented" rows, one for each choice of source. As text, so that selecting
  // any other value leaves the rows as they are.
  const selectedCancerNotDocumented = (selectedCancerValues || EMPTY_SELECTION).filter(isNotDocumentedValue).join("|");
  // A card's rows with its "Not documented" row, if it has one.
  const addNotDocumentedRow = useCallback(
    (rows, type, className, cancer) =>
      withNotDocumentedRow(
        rows,
        mergedSourcesByCardKey[getFilterClassKey(type, className)] || [{ type, className }],
        notDocumentedCounts,
        cancer
      ),
    [mergedSourcesByCardKey, notDocumentedCounts]
  );
  const chartDataByClass = useMemo(() => {
    const next = {};
    orderedOmopClasses.forEach((className) => {
      const rows = toChartData(omopData.summaryByClass[className], "omop", className);
      if (isCancerCardMerged && className === CANCER_CLASS) {
        next[className] = addNotDocumentedRow(
          selectCancerSourceRows(rows, cancerSource, keptCancerValues),
          "omop",
          className,
          { source: cancerSource, selectedValues: selectedCancerNotDocumented.split("|") }
        );
      } else if (normalizeClassName(className) === AGE_AT_DX_CLASS) {
        // Its row is added to the age groups, below.
        next[className] = rows;
      } else {
        next[className] = addNotDocumentedRow(rows, "omop", className);
      }
    });
    return next;
  }, [
    addNotDocumentedRow,
    cancerSource,
    isCancerCardMerged,
    keptCancerValues,
    orderedOmopClasses,
    omopData.summaryByClass,
    selectedCancerNotDocumented,
  ]);
  const cancerSourceControl = useMemo(
    () => (isCancerCardMerged ? <CancerSourceToggle value={cancerSource} onChange={changeCancerSource} /> : null),
    [cancerSource, changeCancerSource, isCancerCardMerged]
  );
  const attributeChartDataByClass = useMemo(() => {
    const next = {};
    orderedAttributeFilterClasses.forEach((className) => {
      next[className] = toChartData(attributeData.summaryByClass[className], "attributes", className);
    });
    return next;
  }, [orderedAttributeFilterClasses, attributeData.summaryByClass]);
  const rollupAttributeClasses = useMemo(
    () => orderedAttributeFilterClasses.filter((className) => isAttributeRollupClass(className)),
    [orderedAttributeFilterClasses]
  );
  const rollupParentTotalsByClass = useRollupParentTotals(attributeChartDataByClass, rollupAttributeClasses);
  const rolledUpChartDataByClass = useMemo(() => {
    const next = {};

    orderedAttributeFilterClasses.forEach((className) => {
      const classData = attributeChartDataByClass[className] || [];
      next[className] = isAttributeRollupClass(className)
        ? buildRolledUpChartData(classData, className, rollupParentTotalsByClass[className])
        : classData;
    });

    return next;
  }, [attributeChartDataByClass, orderedAttributeFilterClasses, rollupParentTotalsByClass]);
  const rollupInstanceMapByClass = useMemo(() => {
    const next = {};

    orderedAttributeFilterClasses.forEach((className) => {
      const classData = attributeChartDataByClass[className] || [];
      next[className] = isAttributeRollupClass(className) ? buildRollupInstanceMap(classData, className) : {};
    });

    return next;
  }, [attributeChartDataByClass, orderedAttributeFilterClasses]);
  const attributeDisplayChartDataByClass = useMemo(() => {
    const next = {};

    orderedAttributeFilterClasses.forEach((className) => {
      const classData = attributeChartDataByClass[className] || [];

      if (!isAttributeRollupClass(className)) {
        next[className] = addNotDocumentedRow(classData, "attributes", className);
        return;
      }

      const rolledRows = rolledUpChartDataByClass[className] || [];
      const expandedParentSet = new Set(expandedParentsByClass[className] || []);
      const displayRows = [];

      rolledRows.forEach((row) => {
        const rowLabel = String(row?.label || "").trim();
        const rowIsExpandable = Boolean(row?._expandable);
        const rowIsExpanded = rowIsExpandable && expandedParentSet.has(rowLabel);

        displayRows.push({
          ...row,
          _isExpandedParent: rowIsExpanded,
        });

        if (!rowIsExpanded || !isExpandable(classData, className, rowLabel)) {
          return;
        }

        const childRows = buildChildChartData(classData, className, rowLabel);
        displayRows.push(...childRows);
      });

      next[className] = addNotDocumentedRow(displayRows, "attributes", className);
    });

    return next;
  }, [
    addNotDocumentedRow,
    attributeChartDataByClass,
    expandedParentsByClass,
    orderedAttributeFilterClasses,
    rolledUpChartDataByClass,
  ]);
  const conceptChartDataByClass = useMemo(() => {
    const next = {};
    orderedConceptClasses.forEach((className) => {
      next[className] = toChartData(conceptData.summaryByClass[className], "concepts", className);
    });
    return next;
  }, [orderedConceptClasses, conceptData.summaryByClass]);
  const conceptDisplayChartDataByClass = useMemo(() => {
    const next = {};
    orderedConceptClasses.forEach((className) => {
      next[className] = addNotDocumentedRow(conceptChartDataByClass[className] || [], "concepts", className);
    });
    return next;
  }, [addNotDocumentedRow, conceptChartDataByClass, orderedConceptClasses]);
  const ageAtDxClassName = useMemo(
    () => orderedOmopClasses.find((className) => normalizeClassName(className) === AGE_AT_DX_CLASS) || "",
    [orderedOmopClasses]
  );
  const ageAtDxRawChartData = useMemo(() => {
    if (!ageAtDxClassName) {
      return [];
    }
    return chartDataByClass[ageAtDxClassName] || [];
  }, [ageAtDxClassName, chartDataByClass]);
  const ageAtDxDecileChartData = useMemo(
    () => addNotDocumentedRow(buildAgeDecileChartData(ageAtDxRawChartData), "omop", ageAtDxClassName),
    [addNotDocumentedRow, ageAtDxClassName, ageAtDxRawChartData]
  );
  const ageDecileInstanceMap = useMemo(() => buildAgeDecileInstanceMap(ageAtDxRawChartData), [ageAtDxRawChartData]);
  const chartClassRows = useMemo(() => {
    const rows = [];

    orderedOmopClasses.forEach((className) => {
      const isAgeAtDxClass = normalizeClassName(className) === AGE_AT_DX_CLASS;
      const data =
        isAgeAtDxClass && ageAtDxSelectionMode === AGE_SELECTION_MODE.DECILE
          ? ageAtDxDecileChartData
          : chartDataByClass[className] || [];

      rows.push({
        type: "omop",
        className,
        data,
      });
    });

    orderedAttributeFilterClasses.forEach((className) => {
      rows.push({
        type: "attributes",
        className,
        data: attributeDisplayChartDataByClass[className] || [],
      });
    });

    orderedConceptClasses.forEach((className) => {
      rows.push({
        type: "concepts",
        className,
        data: conceptDisplayChartDataByClass[className] || [],
      });
    });

    return rows;
  }, [
    ageAtDxDecileChartData,
    ageAtDxSelectionMode,
    attributeDisplayChartDataByClass,
    chartDataByClass,
    conceptDisplayChartDataByClass,
    orderedAttributeFilterClasses,
    orderedConceptClasses,
    orderedOmopClasses,
  ]);
  // Counts are only asked for cards that are drawn.
  const visibleChartClassRows = useMemo(
    () =>
      hiddenCardKeys.size === 0
        ? chartClassRows
        : chartClassRows.filter(({ type, className }) => !hiddenCardKeys.has(`${type}:${className}`)),
    [chartClassRows, hiddenCardKeys]
  );
  // Each card's filter with every one of its values selected: the patients who have any of them.
  const cardsWithAllValues = useMemo(
    () =>
      visibleChartClassRows.flatMap(({ type, className, data }) => {
        const [filter] = resolveRequestFilters({
          filters: [
            {
              type,
              class: className,
              // An expanded group's values are covered by the group itself, and "Not documented" is no value.
              instances: data.filter((row) => !row?._isChild && !row?.isNotDocumented).map((row) => row.label),
            },
          ],
          ageAtDxSelectionMode,
          ageDecileInstanceMap,
          rollupInstanceMapByClass,
          mergedSourcesByCardKey,
        });
        return filter ? [{ cardKey: getCardKey(type, className), filter }] : [];
      }),
    [ageAtDxSelectionMode, ageDecileInstanceMap, mergedSourcesByCardKey, visibleChartClassRows, rollupInstanceMapByClass]
  );
  // Asked for once the counts the user is waiting for are in.
  const patientsWithValueByCard = usePatientsWithValueByCard(cardsWithAllValues, isInitialIncludedCountsReady);
  const isLoading = omopData.isLoading;
  const isAttributeLoading = attributeData.isLoading;
  // Also while the "Not documented" counts are on their way, so no card grows by a row after it is shown.
  const isConceptLoading = conceptData.isLoading || isNotDocumentedPending;
  const rootError = omopData.errorMessage;
  const attributeRootError = attributeData.errorMessage;
  const conceptRootError = conceptData.errorMessage;
  const hasDataErrors = !!(rootError || attributeRootError || conceptRootError);
  // Sections can mount (so they can be measured) once all three batch loaders
  // have completed. This does NOT mean they are shown yet — see the reveal gate
  // below.
  const allBaseDataLoaded = !isLoading && !isAttributeLoading && !isConceptLoading;
  // The sections also wait for the row-count pass to be kicked off (hasKickedOffInitialCounts), which
  // takes one extra, cheap render. Mounting ~50 cards costs over a second of main-thread time; with the
  // count requests already in flight, the network round trips overlap that work instead of starting
  // behind it.
  const canRenderFilterSections = !hasDataErrors && allBaseDataLoaded && hasKickedOffInitialCounts;
  // Reveal gate. Sections are mounted-but-hidden the whole time the indicator is
  // up, so unlike the original "show as soon as base data loads" approach this
  // never produces a blank flash. We hold the reveal until BOTH:
  //   1. the layout has stopped moving (hasSettledFirstLayout) — hides the
  //      post-mount churn (chart widths, card-height overrides, Masonry packing);
  //   2. the first per-row count / patient-id pass is done
  //      (isInitialIncludedCountsReady) — so the patient dots are already in
  //      place at reveal instead of popping in afterward.
  // A safety timeout (see the effect below) flips (2) on its own if that pass
  // hangs, so a slow/failed network can never strand the grid on "Loading…".
  const hasRevealedFilterSections =
    canRenderFilterSections && hasSettledFirstLayout && isInitialIncludedCountsReady;
  const shouldShowFilterLoadingState = !hasDataErrors && !hasRevealedFilterSections;
  const activeFilters = useMemo(
    () =>
      buildActiveFilters({
        selectedOmopValuesByClass,
        omopClasses: orderedOmopClasses,
        selectedAttributeValuesByClass,
        attributeClasses: orderedAttributeFilterClasses,
        selectedConceptValuesByClass,
        conceptClasses: orderedConceptClasses,
      }),
    [
      orderedAttributeFilterClasses,
      orderedConceptClasses,
      orderedOmopClasses,
      selectedAttributeValuesByClass,
      selectedConceptValuesByClass,
      selectedOmopValuesByClass,
    ]
  );
  const requestFilters = useMemo(
    () =>
      resolveRequestFilters({
        filters: activeFilters,
        ageAtDxSelectionMode,
        ageDecileInstanceMap,
        rollupInstanceMapByClass,
        mergedSourcesByCardKey,
      }),
    [activeFilters, ageAtDxSelectionMode, ageDecileInstanceMap, mergedSourcesByCardKey, rollupInstanceMapByClass]
  );
  const hasSelections = activeFilters.length > 0;
  const getPatientSummary = useCallback(async (patientId) => {
    const normalizedPatientId = String(patientId || "").trim();
    if (!normalizedPatientId) {
      return null;
    }

    const cache = patientSummaryCacheRef.current;
    if (cache.has(normalizedPatientId)) {
      return cache.get(normalizedPatientId);
    }

    const summaryPromise = (async () => {
      const summaryPayload = await fetchDeepPheFilterSummary([normalizedPatientId]).catch(() => []);
      const summary = buildPatientSummaryFromFilterSummary(summaryPayload, normalizedPatientId);
      if (summary.docCount > 0) {
        return summary;
      }

      const documentsPayload = await fetchPatientDocuments(normalizedPatientId, {
        excludeProperties: DOCUMENT_COUNT_EXCLUDE_PROPERTIES,
      }).catch(() => null);
      const resolvedDocCount = resolveDocumentCountFromPayload(documentsPayload);
      if (resolvedDocCount > 0) {
        return { ...summary, docCount: resolvedDocCount };
      }

      return summary;
    })();

    cache.set(normalizedPatientId, summaryPromise);
    return summaryPromise;
  }, []);

  useEffect(() => {
    let isActive = true;

    if (isLoading || isAttributeLoading || isConceptLoading) {
      return () => {
        isActive = false;
      };
    }

    const staticCountsByRowKey = {};
    const staticPatientIdsByRowKey = {};
    const countRequests = [];

    visibleChartClassRows.forEach(({ type, className, data }) => {
      const classData = Array.isArray(data) ? data : [];
      const filtersExcludingClass = activeFilters.filter((filter) => !isSameFilterClass(filter, type, className));
      const cardFilter = activeFilters.find((filter) => isSameFilterClass(filter, type, className));
      const cardHasSelection = Boolean(cardFilter);
      const cardSelectedInstances = new Set(normalizeFilterInstances(cardFilter?.instances));

      classData.forEach((row, rowIndex) => {
        const rowLabel = String(row?.label || "").trim();
        const rowTotalCount = Number(row?.value);
        if (!rowLabel || !Number.isFinite(rowTotalCount)) {
          return;
        }

        const rowKey = getFilterRowKey(type, className, rowLabel);
        const fallbackCount = Math.max(0, Math.round(rowTotalCount));
        const rowPatientIds = normalizeInstanceValues(row?.patientIds);
        const cachedRowPatientIds = normalizeInstanceValues(includedPatientIdsByRowKeyRef.current?.[rowKey]);
        const effectiveRowPatientIds = rowPatientIds.length > 0 ? rowPatientIds : cachedRowPatientIds;
        const shouldRequestPatientIdsForDots =
          fallbackCount > 0 &&
          fallbackCount <= INLINE_PATIENT_IDS_THRESHOLD &&
          effectiveRowPatientIds.length < fallbackCount;

        if (effectiveRowPatientIds.length > 0) {
          staticPatientIdsByRowKey[rowKey] = effectiveRowPatientIds;
        }

        // With any selection, every row's numerator is the number of selected patients (all active
        // filters, this row's own card included) who have the value.
        const shouldQueueCountRequest = hasSelections || shouldRequestPatientIdsForDots;

        if (!shouldQueueCountRequest) {
          staticCountsByRowKey[rowKey] = fallbackCount;
          return;
        }

        const rowInstances = getRowInstancesForClass({
          type,
          className,
          rowLabel,
          ageAtDxSelectionMode,
          ageDecileInstanceMap,
          rollupInstanceMapByClass,
        });
        const rowFilter = toFilterItem(type, className, rowInstances);
        if (!rowFilter) {
          staticCountsByRowKey[rowKey] = 0;
          return;
        }

        // "Available": what the row would bring in if it were also selected. Only unselected rows on
        // a card that has a selection need it. With no other card selected it is the row's total.
        const isRowSelected =
          cardHasSelection &&
          rowFilter.instances.length > 0 &&
          rowFilter.instances.every((instance) => cardSelectedInstances.has(instance));
        if (hasSelections && cardHasSelection && !isRowSelected) {
          if (filtersExcludingClass.length === 0) {
            staticCountsByRowKey[`${AVAILABLE_COUNT_KEY_PREFIX}${rowKey}`] = fallbackCount;
          } else {
            const availableRequestFilters = resolveRequestFilters({
              filters: [...filtersExcludingClass, rowFilter],
              ageAtDxSelectionMode,
              ageDecileInstanceMap,
              rollupInstanceMapByClass,
              mergedSourcesByCardKey,
            });
            if (availableRequestFilters.length > 0) {
              countRequests.push({
                kind: "available",
                rowKey: `${AVAILABLE_COUNT_KEY_PREFIX}${rowKey}`,
                cardKey: `${type}:${className}`,
                rowIndex,
                rowRequestFilters: availableRequestFilters,
                fallbackCount,
                includePatientIds: false,
              });
            }
          }
        }

        const rowRequestFilters = resolveRequestFilters({
          filters: hasSelections ? [...activeFilters, rowFilter] : [rowFilter],
          ageAtDxSelectionMode,
          ageDecileInstanceMap,
          rollupInstanceMapByClass,
          mergedSourcesByCardKey,
        });

        if (rowRequestFilters.length === 0) {
          return;
        }

        countRequests.push({
          kind: "included",
          rowKey,
          cardKey: `${type}:${className}`,
          rowIndex,
          rowRequestFilters,
          fallbackCount,
          includePatientIds: shouldRequestPatientIdsForDots,
        });
      });
    });

    // This effect reruns whenever a dependency gets a new identity. Right after the data loads that
    // happens with identical content (selection and expanded-row state initialize), which used to
    // refetch all ~12,000 rows a second time. When the rows to count match the pass already running
    // or finished, keep that pass. Otherwise cancel it and start a new one.
    const passSignature = JSON.stringify([
      getClientFilterIndexId(clientFilterIndex),
      countRequests,
      staticCountsByRowKey,
      staticPatientIdsByRowKey,
    ]);
    if (passSignature === countPassRef.current.signature) {
      return undefined;
    }
    countPassRef.current.cancel?.();
    countPassRef.current = {
      id: countPassRef.current.id + 1,
      signature: passSignature,
      cancel: () => {
        isActive = false;
      },
    };

    setIncludedCountByRowKey((previousCountsByRowKey) => {
      const nextCountsByRowKey = { ...staticCountsByRowKey };

      countRequests.forEach(({ rowKey }) => {
        const previousCount = Number(previousCountsByRowKey?.[rowKey]);
        if (Number.isFinite(previousCount)) {
          nextCountsByRowKey[rowKey] = Math.max(0, Math.round(previousCount));
        }
      });

      return nextCountsByRowKey;
    });
    setIncludedPatientIdsByRowKey((previousPatientIdsByRowKey) => {
      const nextPatientIdsByRowKey = { ...staticPatientIdsByRowKey };

      countRequests.forEach(({ rowKey, includePatientIds }) => {
        if (!includePatientIds) {
          return;
        }

        const previousPatientIds = normalizeInstanceValues(previousPatientIdsByRowKey?.[rowKey]);
        if (previousPatientIds.length > 0) {
          nextPatientIdsByRowKey[rowKey] = previousPatientIds;
        }
      });

      return nextPatientIdsByRowKey;
    });

    if (countRequests.length > 0 && SHOULD_LOG_FILTERS_PERF) {
      logMilestone("Row counts queued", null, { requests: countRequests.length });
    }

    if (countRequests.length === 0) {
      markInitialIncludedCountsReady();
      return undefined;
    }

    // Client-side fast path: when the patient-id index is available, resolve
    // every queued row by set intersection in the browser — no network. The
    // requests were built with the exact same resolveRequestFilters output the
    // server would receive, so the counts match. If any request references a
    // class the index doesn't cover, computeFilterPatientSet returns null and
    // we abandon the fast path entirely, falling through to the server batch.
    if (clientFilterIndex) {
      const clientCountsStartTime =
        typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
      const nextCountsByRowKey = { ...staticCountsByRowKey };
      const nextPatientIdsByRowKey = { ...staticPatientIdsByRowKey };
      let resolvedEntirelyClientSide = true;

      for (const request of countRequests) {
        const patientSet = computeFilterPatientSet(request.rowRequestFilters, clientFilterIndex);
        if (patientSet === null) {
          resolvedEntirelyClientSide = false;
          break;
        }
        nextCountsByRowKey[request.rowKey] = patientSet.size;
        if (
          request.includePatientIds &&
          patientSet.size > 0 &&
          patientSet.size <= INLINE_PATIENT_IDS_THRESHOLD
        ) {
          nextPatientIdsByRowKey[request.rowKey] = [...patientSet];
        }
      }

      if (resolvedEntirelyClientSide) {
        setIncludedCountByRowKey(nextCountsByRowKey);
        setIncludedPatientIdsByRowKey(nextPatientIdsByRowKey);
        markInitialIncludedCountsReady();
        if (SHOULD_LOG_FILTERS_PERF) {
          logMilestone(
            "Row counts ready (client)",
            Math.round(
              ((typeof performance !== "undefined" && typeof performance.now === "function"
                ? performance.now()
                : Date.now()) -
                clientCountsStartTime) *
                100
            ) / 100,
            { requests: countRequests.length }
          );
        }
        return () => {
          isActive = false;
        };
      }
    }

    const loadIncludedCounts = async () => {
      const includedCountsStartTime =
        typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
      const nextCountsByRowKey = { ...staticCountsByRowKey };
      const nextPatientIdsByRowKey = { ...staticPatientIdsByRowKey };

      // Separate cached rows from those that need a network request.
      const cachedResults = [];
      const uncachedRequests = [];
      for (const request of countRequests) {
        const { rowRequestFilters, includePatientIds } = request;
        const cacheKey = toRowCountCacheKey(rowRequestFilters, includePatientIds);
        const cached = rowCountResultCacheRef.current.get(cacheKey);
        if (cached) {
          cachedResults.push({ request, payload: cached });
        } else {
          uncachedRequests.push({ request, cacheKey });
        }
      }

      // Ask for what the user can see first: the top rows of the cards on screen, then the rest of
      // those cards, then every other card. The answers are applied as they arrive, so the numbers the
      // user is looking at show up after the first round trip instead of after the last one. The
      // order only changes when each row is asked; every row is still asked once.
      orderCountRequestsForDisplay(uncachedRequests, getOnScreenCardKeys(cardMeasureRefs.current));

      // Apply cached results immediately.
      const cachedCountsByRowKey = {};
      const cachedPatientIdsByRowKey = {};
      for (const { request, payload } of cachedResults) {
        const { rowKey, includePatientIds } = request;
        const resolvedCount = payload.count;
        nextCountsByRowKey[rowKey] = Number.isFinite(resolvedCount)
          ? Math.max(0, Math.round(resolvedCount))
          : undefined;
        cachedCountsByRowKey[rowKey] = nextCountsByRowKey[rowKey];
        if (includePatientIds) {
          const resolvedPatientIds = normalizeInstanceValues(payload.patientIds);
          if (resolvedPatientIds.length > 0) {
            nextPatientIdsByRowKey[rowKey] = resolvedPatientIds;
            cachedPatientIdsByRowKey[rowKey] = resolvedPatientIds;
          }
        }
      }
      // When the rest has to come over the network (a section was just opened, or a filter changed
      // and only some rows were asked before), the rows the cache answers show their numbers now.
      if (uncachedRequests.length > 0 && cachedResults.length > 0 && isActive) {
        setIncludedCountByRowKey((previousCounts) => ({ ...previousCounts, ...cachedCountsByRowKey }));
        if (Object.keys(cachedPatientIdsByRowKey).length > 0) {
          setIncludedPatientIdsByRowKey((previousIds) => ({ ...previousIds, ...cachedPatientIdsByRowKey }));
        }
      }

      // Fetch uncached rows: attempt batch endpoint first, fall back to
      // a concurrency-limited pool of individual requests if batch fails.
      if (uncachedRequests.length > 0) {
        let batchFailed = false;
        let batchResults = null;

        // Records one batch result: caches it and writes the row's count and dots.
        const applyBatchResult = (index, result) => {
          const { request, cacheKey } = uncachedRequests[index];
          const { rowKey, includePatientIds } = request;
          try {
            const normalizedCountPayload = normalizeCountResponse(result);
            if (rowCountResultCacheRef.current.size >= ROW_COUNT_CACHE_MAX_ENTRIES) {
              rowCountResultCacheRef.current.clear();
            }
            rowCountResultCacheRef.current.set(cacheKey, normalizedCountPayload);
            const resolvedCount = normalizedCountPayload.count;
            nextCountsByRowKey[rowKey] = Number.isFinite(resolvedCount)
              ? Math.max(0, Math.round(resolvedCount))
              : undefined;
            if (includePatientIds) {
              const resolvedPatientIds = normalizeInstanceValues(normalizedCountPayload.patientIds);
              if (resolvedPatientIds.length > 0) {
                nextPatientIdsByRowKey[rowKey] = resolvedPatientIds;
              }
            }
          } catch {
            nextCountsByRowKey[rowKey] = undefined;
          }
        };

        // Results are applied as the chunks arrive, not all at the end, so the user sees numbers
        // sooner. The first pass runs while the grid is still hidden behind "Loading filters…"; a
        // later pass (the user changed a filter) updates rows in place. Either way the end state is
        // written in full below, so it does not depend on what was streamed. Every handler checks that
        // this pass is still the current one: a newer pass must never be overwritten by an older one.
        const passId = countPassRef.current.id;
        const isCurrentPass = () => isActive && countPassRef.current.id === passId;
        const streamedResultIndexes = new Set();
        let streamedCounts = {};
        let streamedPatientIds = {};
        let streamFlushTimerId = null;
        let lastStreamFlushAt = 0;
        let streamFlushCount = 0;
        const flushStreamedResults = () => {
          streamFlushTimerId = null;
          lastStreamFlushAt = Date.now();
          streamFlushCount += 1;
          if (!isCurrentPass()) {
            return;
          }
          const countsToApply = streamedCounts;
          const patientIdsToApply = streamedPatientIds;
          streamedCounts = {};
          streamedPatientIds = {};
          setIncludedCountByRowKey((previousCounts) => ({ ...previousCounts, ...countsToApply }));
          if (Object.keys(patientIdsToApply).length > 0) {
            setIncludedPatientIdsByRowKey((previousIds) => ({ ...previousIds, ...patientIdsToApply }));
          }
        };
        const handleBatchChunk = (start, chunkResults) => {
          if (!isCurrentPass()) {
            // A newer pass replaced this one (a section was opened, or the filters changed) while
            // this chunk was in flight. Do not show it, but keep the answers: the new pass asks for
            // many of the same rows and finds them in the cache instead of asking again.
            chunkResults.forEach((result, offset) => {
              try {
                const { cacheKey } = uncachedRequests[start + offset];
                if (rowCountResultCacheRef.current.size >= ROW_COUNT_CACHE_MAX_ENTRIES) {
                  rowCountResultCacheRef.current.clear();
                }
                rowCountResultCacheRef.current.set(cacheKey, normalizeCountResponse(result));
              } catch {
                // An unreadable answer is simply asked for again.
              }
            });
            return;
          }
          chunkResults.forEach((result, offset) => {
            const index = start + offset;
            applyBatchResult(index, result);
            streamedResultIndexes.add(index);
            const { rowKey } = uncachedRequests[index].request;
            streamedCounts[rowKey] = nextCountsByRowKey[rowKey];
            if (nextPatientIdsByRowKey[rowKey]) {
              streamedPatientIds[rowKey] = nextPatientIdsByRowKey[rowKey];
            }
          });
          // Each update costs a pass over the page, and a busy page also delays the next request. The
          // first chunk goes out at once (the cards on screen are asked for first); the gaps after it
          // grow, so a long pass costs a handful of updates instead of dozens.
          if (streamFlushTimerId === null) {
            const gap = getStreamedCountsFlushGapMs(streamFlushCount);
            const wait = Math.max(0, lastStreamFlushAt + gap - Date.now());
            streamFlushTimerId = setTimeout(flushStreamedResults, wait);
          }
        };

        try {
          const batchQueries = uncachedRequests.map(({ request }) => ({
            filters: request.rowRequestFilters,
            includePatientIds: request.includePatientIds,
          }));
          batchResults = await fetchDeepPheFilterCountBatch(batchQueries, {
            shouldContinue: () => isActive,
            onChunk: handleBatchChunk,
          });
        } catch {
          batchFailed = true;
        }
        if (streamFlushTimerId !== null) {
          clearTimeout(streamFlushTimerId);
          streamFlushTimerId = null;
        }

        // A newer pass replaced this one (the filters changed): drop it rather than falling back to
        // thousands of individual requests whose results would be thrown away.
        if (!isActive) {
          return;
        }

        if (!batchFailed && Array.isArray(batchResults)) {
          // Process batch results positionally (those already applied as chunks arrived are done).
          batchResults.forEach((result, index) => {
            if (!streamedResultIndexes.has(index)) {
              applyBatchResult(index, result);
            }
          });
        } else {
          // Batch unavailable — fall back to concurrency-limited individual requests.
          const CONCURRENCY = 8;
          let index = 0;
          const runNext = async () => {
            while (index < uncachedRequests.length) {
              const current = uncachedRequests[index++];
              const { request, cacheKey } = current;
              const { rowKey, rowRequestFilters, includePatientIds } = request;
              try {
                const normalizedCountPayload = normalizeCountResponse(
                  await fetchDeepPheFilterCount({ filters: rowRequestFilters, includePatientIds })
                );
                if (rowCountResultCacheRef.current.size >= ROW_COUNT_CACHE_MAX_ENTRIES) {
                  rowCountResultCacheRef.current.clear();
                }
                rowCountResultCacheRef.current.set(cacheKey, normalizedCountPayload);
                const resolvedCount = normalizedCountPayload.count;
                nextCountsByRowKey[rowKey] = Number.isFinite(resolvedCount)
                  ? Math.max(0, Math.round(resolvedCount))
                  : undefined;
                if (includePatientIds) {
                  const resolvedPatientIds = normalizeInstanceValues(normalizedCountPayload.patientIds);
                  if (resolvedPatientIds.length > 0) {
                    nextPatientIdsByRowKey[rowKey] = resolvedPatientIds;
                  }
                }
              } catch {
                nextCountsByRowKey[rowKey] = undefined;
              }
            }
          };
          await Promise.all(Array.from({ length: Math.min(CONCURRENCY, uncachedRequests.length) }, runNext));
        }
      }

      if (isActive) {
        setIncludedCountByRowKey(nextCountsByRowKey);
        setIncludedPatientIdsByRowKey((previousPatientIdsByRowKey) => {
          const mergedPatientIdsByRowKey = { ...nextPatientIdsByRowKey };

          countRequests.forEach(({ rowKey, includePatientIds }) => {
            if (!includePatientIds) {
              return;
            }

            const resolvedPatientIds = normalizeInstanceValues(mergedPatientIdsByRowKey[rowKey]);
            if (resolvedPatientIds.length > 0) {
              return;
            }

            const previousPatientIds = normalizeInstanceValues(previousPatientIdsByRowKey?.[rowKey]);
            if (previousPatientIds.length > 0) {
              mergedPatientIdsByRowKey[rowKey] = previousPatientIds;
            }
          });

          return mergedPatientIdsByRowKey;
        });
        markInitialIncludedCountsReady();
        if (SHOULD_LOG_FILTERS_PERF) {
          logMilestone(
            "Row counts ready",
            Math.round(
              ((typeof performance !== "undefined" && typeof performance.now === "function"
                ? performance.now()
                : Date.now()) -
                includedCountsStartTime) *
                100
            ) / 100,
            { requests: countRequests.length }
          );
        }
      }
    };

    loadIncludedCounts();

    return undefined;
  }, [
    activeFilters,
    ageAtDxSelectionMode,
    ageDecileInstanceMap,
    clientFilterIndex,
    hasSelections,
    isAttributeLoading,
    isConceptLoading,
    isLoading,
    markInitialIncludedCountsReady,
    mergedSourcesByCardKey,
    rollupInstanceMapByClass,
    visibleChartClassRows,
  ]);

  // Declared after the row-count effect so it runs after it, in the same flush: by now that effect has
  // built and sent the first count requests.
  useEffect(() => {
    if (!isLoading && !isAttributeLoading && !isConceptLoading) {
      setHasKickedOffInitialCounts(true);
    }
  }, [isAttributeLoading, isConceptLoading, isLoading]);

  useEffect(() => {
    setSelectedOmopValuesByClass((previousSelections) => syncSelectionByClass(previousSelections, orderedOmopClasses));
  }, [orderedOmopClasses]);
  useEffect(() => {
    setSelectedAttributeValuesByClass((previousSelections) =>
      syncSelectionByClass(previousSelections, orderedAttributeFilterClasses)
    );
  }, [orderedAttributeFilterClasses]);
  useEffect(() => {
    setExpandedParentsByClass((previousState) =>
      syncExpandedParentsByClass(previousState, orderedAttributeFilterClasses, rolledUpChartDataByClass)
    );
  }, [orderedAttributeFilterClasses, rolledUpChartDataByClass]);
  useEffect(() => {
    setSelectedConceptValuesByClass((previousSelections) =>
      syncSelectionByClass(previousSelections, orderedConceptClasses)
    );
  }, [orderedConceptClasses]);

  const getCardMeasureKey = (type, className) => `${type}:${className}`;
  // Stable per-key ref callbacks. Returning a fresh closure on every render
  // makes React detach (ref(null)) and re-attach the ref each render for every
  // card, churning cardMeasureRefs and re-running the measurement effect. The
  // ref deps (cardMeasureRefs) are stable, so caching by key is safe.
  const cardMeasureRefHandlers = useRef(new Map());
  // A card's text wraps differently at another width, which changes its height without any of the
  // page's state changing. So a new width measures the cards again; otherwise a card that was
  // narrow for a moment, e.g. while the window is resized, keeps the height it needed then.
  const [cardWidthRevision, setCardWidthRevision] = useState(0);
  const cardWidthByKeyRef = useRef(new Map());
  const cardWidthObserverRef = useRef(null);
  const cardWidthFrameRef = useRef(null);
  const getCardWidthObserver = useCallback(() => {
    if (
      !cardWidthObserverRef.current &&
      typeof ResizeObserver !== "undefined" &&
      typeof requestAnimationFrame === "function"
    ) {
      cardWidthObserverRef.current = new ResizeObserver(() => {
        if (cardWidthFrameRef.current !== null) {
          return;
        }
        cardWidthFrameRef.current = requestAnimationFrame(() => {
          cardWidthFrameRef.current = null;
          let hasNewWidth = false;
          Object.entries(cardMeasureRefs.current).forEach(([key, node]) => {
            const width = node.offsetWidth;
            if (width > 0 && cardWidthByKeyRef.current.get(key) !== width) {
              cardWidthByKeyRef.current.set(key, width);
              hasNewWidth = true;
            }
          });
          if (hasNewWidth) {
            setCardWidthRevision((revision) => revision + 1);
          }
        });
      });
    }
    return cardWidthObserverRef.current;
  }, []);
  useEffect(
    () => () => {
      cardWidthObserverRef.current?.disconnect();
      cardWidthObserverRef.current = null;
      if (cardWidthFrameRef.current !== null) {
        cancelAnimationFrame(cardWidthFrameRef.current);
        cardWidthFrameRef.current = null;
      }
    },
    []
  );
  const setCardMeasureRef = useCallback((type, className) => {
    const key = getCardMeasureKey(type, className);
    const cache = cardMeasureRefHandlers.current;
    if (!cache.has(key)) {
      cache.set(key, (node) => {
        const previousNode = cardMeasureRefs.current[key];
        if (previousNode && previousNode !== node) {
          cardWidthObserverRef.current?.unobserve(previousNode);
        }
        if (node) {
          cardMeasureRefs.current[key] = node;
          getCardWidthObserver()?.observe(node);
          return;
        }
        delete cardMeasureRefs.current[key];
      });
    }
    return cache.get(key);
  }, [getCardWidthObserver]);

  // Returns a referentially stable style/sx object: when a card re-renders with
  // an identical style payload (same geometry, theme, density) the previously
  // returned object reference is reused. This keeps the cardOuterStyle / cardSx
  // / contentAreaSx props of the memoized FilterSectionCard stable so the card
  // wrapper itself can bail out of re-rendering, not just the chart inside it.
  const stableStyleCache = useRef(new Map());
  const stabilizeStyle = useCallback((key, style) => {
    const cache = stableStyleCache.current;
    const signature = JSON.stringify(style);
    const existing = cache.get(key);
    if (existing && existing.signature === signature) {
      return existing.style;
    }
    cache.set(key, { signature, style });
    return style;
  }, []);

  // Safety net for the measurement effect below: it re-runs on its own output,
  // so a card whose height flips between two readings could loop forever.
  const measurementGuard = useMeasurementConvergenceGuard("filters card measurement");

  useLayoutEffect(() => {
    const entries = Object.entries(cardMeasureRefs.current);
    if (entries.length === 0 || measurementGuard.isCapped()) {
      return undefined;
    }

    const nextHeights = {};
    const nextDesiredHeights = {};
    const nextRowMetrics = {};
    const nextStripHeights = {};
    entries.forEach(([key, node]) => {
      // Capture the chart's true natural content height before any cap is
      // applied. The SVG's height attribute is intrinsic — it's computed by
      // HorizontalBarFilter from row count × row height + padding, independent
      // of container size. So we ALWAYS recompute desired here, even when the
      // card has data-card-height-override set. (Freezing desired risks
      // propagating a stale-and-inflated initial measurement forever.)
      // The per-card-column natural height freeze below stays — that one IS
      // container-sensitive and needs the freeze to avoid oscillation.
      const contentNode = node?.querySelector?.(".filter-card-content");
      const contentScrollHeight = Number(contentNode?.scrollHeight);
      const chartViewportNode = node?.querySelector?.(".horizontal-bar-filter-chart-viewport");
      // The strip of selected values comes and goes with the selection, so it is not chrome either.
      const selectedStripHeight =
        Number(node?.querySelector?.(".horizontal-bar-filter-selected-strip")?.offsetHeight) || 0;
      nextStripHeights[key] = selectedStripHeight;
      const chartViewportClientHeight =
        Number(chartViewportNode?.clientHeight) + selectedStripHeight;
      const chartSvgNode = node?.querySelector?.(".horizontal-bar-filter-svg");
      // The natural sizes, not the drawn ones: a card that fills free space draws its rows a little
      // taller or shorter, and sizing it from those would change its size again.
      const chartSvgHeight =
        Number(chartSvgNode?.getAttribute?.("data-natural-height") || chartSvgNode?.getAttribute?.("height")) +
        selectedStripHeight;
      const naturalRowHeight = Number(chartSvgNode?.getAttribute?.("data-natural-row-height")) || 0;
      const computedStyles = typeof window !== "undefined" ? window.getComputedStyle(node) : null;
      const chartHeightCapValue = String(
        computedStyles?.getPropertyValue?.("--filter-card-chart-height-cap") || ""
      ).trim();
      const chartHeightCapPx = Number.parseFloat(chartHeightCapValue);
      const targetViewportHeight =
        Number.isFinite(chartSvgHeight) && chartSvgHeight > 0
          ? Number.isFinite(chartHeightCapPx) && chartHeightCapPx > 0
            ? Math.min(chartSvgHeight, chartHeightCapPx + selectedStripHeight)
            : chartSvgHeight
          : 0;
      const chartHiddenOverflowHeight =
        Number.isFinite(targetViewportHeight) &&
        targetViewportHeight > 0 &&
        Number.isFinite(chartViewportClientHeight) &&
        chartViewportClientHeight > 0
          ? Math.max(0, targetViewportHeight - chartViewportClientHeight)
          : 0;
      // scrollHeight excludes the card's borders; add them for a border-box height.
      const cardBorderHeight =
        Number(node?.offsetHeight) > 0 && Number(node?.clientHeight) > 0
          ? Math.max(0, Number(node.offsetHeight) - Number(node.clientHeight))
          : 0;
      const adjustedContentHeight =
        Number.isFinite(contentScrollHeight) && contentScrollHeight > 0
          ? contentScrollHeight + chartHiddenOverflowHeight + cardBorderHeight
          : 0;
      // Desired height for the slack-stretch ceiling: use the chart SVG's true
      // intrinsic height (numRows * rowHeight + padding, as the chart itself
      // computes it) plus the card chrome (button + body padding above the
      // chart). This is the authoritative source — the SVG height attribute is
      // set by HorizontalBarFilter from its own data, unaffected by the card's
      // outer cap. We deliberately do NOT use chartHeightCapPx here, because
      // when desired > cap, that's exactly the case where we want to stretch.
      // Falls back to adjustedContentHeight when SVG metrics aren't available.
      // Border-box: the card's 1px borders count, so use offsetHeight (what the
      // layout and the applied heights are in), not clientHeight.
      const cardOffsetHeight = Number(node?.offsetHeight) || 0;
      // A card held at a minimum height can be taller than its content for a pass, e.g. when a
      // selection is cleared. That blank space is not chrome: counted as such it would raise the
      // card's height cap, which would leave more of it, and so on.
      const cardBlankHeight =
        Number(contentNode?.offsetHeight) > 0
          ? Math.max(0, Number(node.clientHeight) - Number(contentNode.offsetHeight))
          : 0;
      const cardChromeHeight =
        cardOffsetHeight > 0 && chartViewportClientHeight > 0
          ? Math.max(0, cardOffsetHeight - cardBlankHeight - chartViewportClientHeight)
          : 0;
      const desiredHeight =
        Number.isFinite(chartSvgHeight) && chartSvgHeight > 0
          ? chartSvgHeight + cardChromeHeight
          : adjustedContentHeight;
      if (desiredHeight > 0) {
        nextDesiredHeights[key] = desiredHeight;
      }
      // Row geometry for whole-row snapping.
      const firstRowNode = chartSvgNode?.querySelector?.(".horizontal-bar-filter-row");
      const firstRowRect = firstRowNode?.getBoundingClientRect?.();
      const firstRowOffset = Number(chartSvgNode?.getAttribute?.("data-first-row-offset")) || 0;
      // Measured only while the card is at its natural size: a stretched card
      // lays its content area out a little differently, so its chrome reads
      // slightly off. The natural-size reading is kept once taken.
      const isStretched = Boolean(node?.hasAttribute?.("data-card-height-override"));
      if (
        !isStretched &&
        firstRowRect &&
        firstRowRect.height > 0 &&
        cardChromeHeight > 0
      ) {
        nextRowMetrics[key] = {
          rowHeight: naturalRowHeight || Math.round(firstRowRect.height * 100) / 100,
          firstRowOffset,
          chromeHeight: cardChromeHeight,
        };
      }

      // Natural-height freeze: when the card has an explicit override, its
      // DOM-measured outer height reflects the forced size, not the natural
      // content size. Reusing it as the layout's "current effective height"
      // would oscillate (stretch sets size → measure reports stretched →
      // layout treats stretched as natural → recomputes differently → loop).
      // So preserve the previously stored natural height. Desired stays fresh.
      if (node?.hasAttribute?.("data-card-height-override")) {
        // Its rendered height is the stretched one, so derive the natural height
        // instead: what the card would be unstretched is its own cap, or its
        // whole content if that is shorter. (An old reading of it goes stale
        // when the cap changes, e.g. once row metrics arrive and it is snapped
        // to whole rows, and the planner then overestimates the card.)
        const naturalCap = Number(node?.getAttribute?.("data-card-natural-cap"));
        if (Number.isFinite(naturalCap) && naturalCap > 0) {
          nextHeights[key] = desiredHeight > 0 ? Math.min(naturalCap, desiredHeight) : naturalCap;
          return;
        }
        const previousHeight = Number(cardNaturalHeightByKey[key]);
        if (Number.isFinite(previousHeight) && previousHeight > 0) {
          nextHeights[key] = previousHeight;
        }
        return;
      }

      const cardHeightCap = Number(node?.getAttribute?.("data-card-height-cap"));
      const boundedContentHeight =
        Number.isFinite(adjustedContentHeight) && adjustedContentHeight > 0
          ? Number.isFinite(cardHeightCap) && cardHeightCap > 0
            ? Math.min(adjustedContentHeight, cardHeightCap)
            : adjustedContentHeight
          : 0;
      if (boundedContentHeight > 0) {
        nextHeights[key] = boundedContentHeight;
        return;
      }

      const rect = node?.getBoundingClientRect?.();
      const height = Number(rect?.height);
      if (Number.isFinite(height) && height > 0) {
        nextHeights[key] = height;
      }
    });

    // Convergence guard. Natural heights that swing A -> B -> A are settled on
    // the larger value (the planner then reserves too much room rather than
    // clipping a card). If the passes still keep changing state, stop
    // committing until a frame has passed.
    const stableHeights = measurementGuard.filterOscillating(nextHeights, cardNaturalHeightByKey);
    const hasNewHeights = Object.keys(stableHeights).length > 0;
    const hasNewDesired = Object.keys(nextDesiredHeights).some((key) => {
      const previousValue = Number(cardDesiredHeightByKey[key]);
      return !Number.isFinite(previousValue) || Math.abs(previousValue - nextDesiredHeights[key]) > 1;
    });
    const hasNewRowMetrics = Object.keys(nextRowMetrics).some((key) => {
      const before = cardRowMetricsByKey[key];
      const after = nextRowMetrics[key];
      return !(
        before &&
        Math.abs(before.rowHeight - after.rowHeight) < 0.5 &&
        Math.abs(before.firstRowOffset - after.firstRowOffset) < 0.5 &&
        Math.abs(before.chromeHeight - after.chromeHeight) < 0.5
      );
    });
    const changedStripKeys = Object.keys(nextStripHeights).filter(
      (key) => nextStripHeights[key] !== (cardSelectedStripHeightByKey[key] || 0)
    );
    const hasNewStripHeights = changedStripKeys.length > 0;
    if (
      !measurementGuard.recordPass(hasNewHeights || hasNewDesired || hasNewRowMetrics || hasNewStripHeights, {
        ...stableHeights,
        ...nextDesiredHeights,
      })
    ) {
      return undefined;
    }

    if (hasNewStripHeights) {
      setCardSelectedStripHeightByKey((previousHeights) => ({
        ...previousHeights,
        ...Object.fromEntries(changedStripKeys.map((key) => [key, nextStripHeights[key]])),
      }));
    }

    setCardNaturalHeightByKey((previousHeights) => {
      // Merge rather than replace: a pass that could not measure a card (not
      // laid out yet, or mid-resize) must not wipe the readings already taken,
      // or the stretch has nothing to work from until a reload.
      const changedKeys = Object.keys(stableHeights).filter((key) => {
        const previousValue = Number(previousHeights[key]);
        return !Number.isFinite(previousValue) || Math.abs(previousValue - stableHeights[key]) > 1;
      });
      return changedKeys.length === 0
        ? previousHeights
        : { ...previousHeights, ...Object.fromEntries(changedKeys.map((key) => [key, stableHeights[key]])) };
    });

    setCardRowMetricsByKey((previousMetrics) => {
      // Merge rather than replace, so a card that is stretched right now keeps
      // the reading taken while it was at its natural size.
      const changedKeys = Object.keys(nextRowMetrics).filter((key) => {
        const before = previousMetrics[key];
        const after = nextRowMetrics[key];
        return !(
          before &&
          Math.abs(before.rowHeight - after.rowHeight) < 0.5 &&
          Math.abs(before.firstRowOffset - after.firstRowOffset) < 0.5 &&
          Math.abs(before.chromeHeight - after.chromeHeight) < 0.5
        );
      });
      return changedKeys.length === 0
        ? previousMetrics
        : { ...previousMetrics, ...Object.fromEntries(changedKeys.map((key) => [key, nextRowMetrics[key]])) };
    });

    setCardDesiredHeightByKey((previousDesired) => {
      // Merge rather than replace: a pass that could not measure a card (not
      // laid out yet, or mid-resize) must not wipe the readings already taken,
      // or the stretch has nothing to work from until a reload.
      const changedKeys = Object.keys(nextDesiredHeights).filter((key) => {
        const previousValue = Number(previousDesired[key]);
        return !Number.isFinite(previousValue) || Math.abs(previousValue - nextDesiredHeights[key]) > 1;
      });
      return changedKeys.length === 0
        ? previousDesired
        : { ...previousDesired, ...Object.fromEntries(changedKeys.map((key) => [key, nextDesiredHeights[key]])) };
    });

    return undefined;
    // cardDesiredHeightByKey is read only to detect change; listing it would add
    // one more self-feedback trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ageAtDxDecileChartData,
    attributeConceptFilterSets,
    attributeDisplayChartDataByClass,
    cardNaturalHeightByKey,
    // New row metrics change a card's height cap, and its natural height is read under that cap.
    cardRowMetricsByKey,
    chartDataByClass,
    conceptDisplayChartDataByClass,
    omopFilterSets,
    // The cards mount one render AFTER their data arrives (see
    // canRenderFilterSections), so without these the effect only ran while no
    // card existed and the measurement state stayed empty: no row metrics, no
    // natural heights, so nothing could stretch. Re-measure once the cards are
    // mounted, once the layout has settled, and when the column count changes.
    canRenderFilterSections,
    hasSettledFirstLayout,
    resolvedFilterSectionLayoutColumns,
    resolvedSectionColumnCap,
    // Folding or unfolding a section (e.g. a concept group) mounts or unmounts
    // cards; the new ones need measuring and the rest need re-leveling.
    collapsedSectionIds,
    // Both change the height of a card's chrome or rows: the text size, and the reason under a total.
    fontScale,
    patientsWithValueByCard,
    cardWidthRevision,
    // A selection adds the strip that names it, or changes how many lines it takes.
    cardSelectedStripHeightByKey,
    selectedAttributeValuesByClass,
    selectedConceptValuesByClass,
    selectedOmopValuesByClass,
    // Stable ref object; listed for the exhaustive-deps rule only.
    measurementGuard,
  ]);

  // MUI Masonry's default algorithm is greedy: every new section goes into the
  // column that happens to be shortest at that moment. That leaves a large
  // final imbalance for this page's mix of short and tall clinical domains.
  // Measure the finished section heights and choose the best complete
  // assignment instead. CSS order changes only visual columns; DOM and keyboard
  // order remain the configured clinical priority order.
  useEffect(() => {
    // SSR, jsdom, and older browsers cannot provide the live child-size signal
    // this enhancement needs. In those environments the sequential Masonry
    // fallback remains fully usable and avoids scheduling stray state updates.
    if (!canRenderFilterSections || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const node = outerMasonryRef.current;
    if (!node) {
      return undefined;
    }

    const spacingPx = isCompactPlusDensity ? stackGapPx : isCompactDensity ? 8 : 16;
    const canScheduleFrame =
      typeof requestAnimationFrame === "function" &&
      typeof cancelAnimationFrame === "function";
    let frameId = null;
    let observer = null;

    const measure = () => {
      frameId = null;
      const items = Array.from(node.children)
        .filter((child) => child.classList?.contains("filter-set-layout-item"))
        .map((child) => ({
          id: child.getAttribute("data-filter-set-id"),
          height: child.getBoundingClientRect().height,
          // Set only on a section the user folded: about how tall it is when open.
          unfoldedHeight: Number(child.getAttribute("data-unfolded-height")) || 0,
        }));
      const pinned = pinnedSectionColumnsRef.current;
      const nextLayout = buildSectionColumnsLayout(
        items,
        pinned.layoutKey === outerLayoutKey ? pinned.columnById : {},
        resolvedFilterSectionLayoutColumns,
        spacingPx
      );
      setBalancedOuterLayout((previous) => {
        const previousEntries = Object.entries(previous.columnById);
        const nextEntries = Object.entries(nextLayout.columnById);
        const sameColumns =
          previousEntries.length === nextEntries.length &&
          nextEntries.every(([id, column]) => previous.columnById[id] === column);
        return sameColumns && Math.abs(previous.height - nextLayout.height) <= 1
          ? previous
          : nextLayout;
      });
    };

    const scheduleMeasure = () => {
      if (!canScheduleFrame) {
        measure();
        return;
      }
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
      frameId = requestAnimationFrame(measure);
    };

    observer = new ResizeObserver(scheduleMeasure);
    Array.from(node.children).forEach((child) => {
      if (child.classList?.contains("filter-set-layout-item")) {
        observer.observe(child);
      }
    });
    scheduleMeasure();

    return () => {
      if (frameId !== null && canScheduleFrame) {
        cancelAnimationFrame(frameId);
      }
      observer?.disconnect();
    };
  }, [
    canRenderFilterSections,
    filterSectionsForDisplay,
    isCompactDensity,
    isCompactPlusDensity,
    outerLayoutKey,
    resolvedFilterSectionLayoutColumns,
    stackGapPx,
  ]);

  // Reveal the filter grid only once its layout has stopped moving. The three
  // nested MUI Masonry grids (section lanes + the cards inside each section)
  // each measure their children with a POST-paint ResizeObserver and then
  // re-pack them, and our own per-card height overrides feed back into that
  // measurement. Those passes land across several frames AFTER the cards first
  // mount, so flipping the reveal on a single synchronous measurement un-hides
  // the grid mid-shuffle — the overlapping-cards flash. Instead we watch the
  // filter area for resize activity and reveal only after it has been quiet for
  // two consecutive animation frames, with a safety timeout so the grid is
  // never stranded hidden.
  useEffect(() => {
    if (!canRenderFilterSections || hasSettledFirstLayoutRef.current) {
      return undefined;
    }

    const node = filterAreaNodeRef.current;
    const canObserve =
      node &&
      typeof ResizeObserver !== "undefined" &&
      typeof requestAnimationFrame === "function" &&
      typeof cancelAnimationFrame === "function";

    if (!canObserve) {
      // No way to detect settling (SSR/jsdom/old browser) — reveal immediately
      // rather than hang on the loading indicator.
      markFirstLayoutSettled();
      return undefined;
    }

    let isActive = true;
    let quietFrameId = null;
    let safetyTimerId = null;
    let observer = null;

    const cleanup = () => {
      isActive = false;
      if (quietFrameId !== null) {
        cancelAnimationFrame(quietFrameId);
        quietFrameId = null;
      }
      if (safetyTimerId !== null) {
        clearTimeout(safetyTimerId);
        safetyTimerId = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    };

    const reveal = () => {
      if (!isActive) {
        return;
      }
      cleanup();
      markFirstLayoutSettled();
    };

    // A fresh resize cancels the pending two-frame countdown and restarts it,
    // so this bridges the single-frame gaps between Masonry's successive
    // layout passes and reveals only once the cascade has gone quiet.
    const scheduleQuiet = () => {
      if (quietFrameId !== null) {
        cancelAnimationFrame(quietFrameId);
      }
      quietFrameId = requestAnimationFrame(() => {
        quietFrameId = requestAnimationFrame(() => {
          quietFrameId = null;
          reveal();
        });
      });
    };

    observer = new ResizeObserver(scheduleQuiet);
    observer.observe(node);
    scheduleQuiet();
    safetyTimerId = setTimeout(reveal, 800);

    return cleanup;
  }, [canRenderFilterSections, markFirstLayoutSettled]);

  // Safety net for the dots half of the reveal gate. The reveal waits for the
  // first per-row count / patient-id pass (markInitialIncludedCountsReady),
  // which normally fires even on request failures. But a genuinely hung network
  // could otherwise strand the grid on "Loading filters…" forever, so if that
  // pass hasn't reported ready a few seconds after base data loads, mark it
  // ready anyway and let the dots fill in whenever they arrive.
  useEffect(() => {
    if (!canRenderFilterSections || hasCompletedInitialIncludedCountsLoadRef.current) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      markInitialIncludedCountsReady();
    }, 6000);

    return () => clearTimeout(timerId);
  }, [canRenderFilterSections, markInitialIncludedCountsReady]);

  useEffect(() => {
    let isActive = true;

    if (!hasSelections) {
      setCountResult(null);
      setCountError("");
      setIsCountLoading(false);
      setCurrentPatientGridPage(0);
      patientGridPageCacheRef.current = new Map();
      setPatientGridPageCache(new Map());
      setPatientGridPageError("");
      setIsPatientGridPageLoading(false);
      return () => {
        isActive = false;
      };
    }

    // Keep the current cohort and patient grid visible while the new count
    // loads — do NOT clear countResult / the page cache up front. The
    // result-driven effects below reset the page + cache only when the resolved
    // patient set actually changes (patientIdsForResultKey), so re-selecting a
    // filter value that returns the same patients no longer blanks/reloads the
    // table. On count failure the catch block clears the cohort.
    setIsCountLoading(true);
    setCountError("");

    const loadCount = async () => {
      const filterSpan = startSpan("filter_query", "filter_query", {
        filterCount: requestFilters?.length ?? 0,
        includePatientIds: true,
      });

      // Client-side fast path: resolve the cohort count AND the drawer's patient
      // IDs from the in-browser index, skipping the server round-trip the drawer
      // would otherwise wait on. This is the same set-intersection math used for
      // the row numerators (and the patient dots), so it stays consistent with
      // them. Falls through to the server when the index can't cover a selected
      // class (computeFilterPatientSet returns null).
      if (clientFilterIndex) {
        const cohortPatientSet = computeFilterPatientSet(requestFilters, clientFilterIndex);
        if (cohortPatientSet !== null) {
          // Per-filter individual counts, aligned to requestFilters exactly as
          // the server returns them, so the zero-result hint keeps working.
          const itemCounts = requestFilters.map((filter) => {
            const filterSet = computeFilterPatientSet([filter], clientFilterIndex);
            return filterSet ? filterSet.size : null;
          });
          const clientResult = {
            count: cohortPatientSet.size,
            patientIds: [...cohortPatientSet],
            timing: { totalMs: 0, itemCounts },
          };
          if (!isActive) {
            endSpan(filterSpan, "cancelled", { resultCount: clientResult.count });
            return;
          }
          endSpan(filterSpan, "ok", { resultCount: clientResult.count, totalMs: 0 });
          if (SHOULD_LOG_FILTERS_PERF) {
            logMilestone("Filter query (client)", 0, { count: clientResult.count });
          }
          setCountResult(clientResult);
          setIsCountLoading(false);
          return;
        }
      }

      try {
        // Resolve the count and the patient IDs in a single round-trip. The
        // patient drawer always needs the IDs, and the previous two-step pass
        // (count, then a second request for IDs) doubled the latency to a
        // populated drawer on every selection without ever showing the count
        // earlier — setCountResult only fired after both requests resolved.
        const nextResult = normalizeCountResponse(
          await fetchDeepPheFilterCount({
            filters: requestFilters,
            includePatientIds: true,
          })
        );

        const successMeta = {
          resultCount: nextResult.count,
          queryMs: nextResult.timing?.queryMs,
          bitmapMs: nextResult.timing?.bitmapMs,
          resolveMs: nextResult.timing?.resolveMs,
          totalMs: nextResult.timing?.totalMs,
        };

        if (!isActive) {
          endSpan(filterSpan, "cancelled", successMeta);
          return;
        }
        endSpan(filterSpan, "ok", successMeta);
        if (SHOULD_LOG_FILTERS_PERF) {
          logMilestone("Filter query", successMeta.totalMs, { count: successMeta.resultCount });
        }
        setCountResult(nextResult);
      } catch (error) {
        if (!isActive) {
          endSpan(filterSpan, "cancelled", { errorMessage: error?.message || "" });
          return;
        }
        endSpan(filterSpan, "error", { errorMessage: error?.message || "" });
        setCountResult(null);
        setCountError(error?.message || "Failed to fetch filter count.");
      } finally {
        if (isActive) {
          setIsCountLoading(false);
        }
      }
    };

    loadCount();

    return () => {
      isActive = false;
    };
  }, [clientFilterIndex, hasSelections, requestFilters]);

  useEffect(() => {
    let isActive = true;

    const collectPatientIds = (rawValue, into) => {
      if (Array.isArray(rawValue)) {
        rawValue.forEach((id) => {
          const trimmed = String(id ?? "").trim();
          if (trimmed) {
            into.add(trimmed);
          }
        });
        return;
      }
      if (typeof rawValue === "string") {
        rawValue
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
          .forEach((id) => into.add(id));
        return;
      }
      if (rawValue !== undefined && rawValue !== null && rawValue !== "") {
        const trimmed = String(rawValue).trim();
        if (trimmed) {
          into.add(trimmed);
        }
      }
    };

    const loadTotalPatientCount = async () => {
      try {
        const summary = await getOmopSummary({ includePatientIds: true });
        if (!isActive) {
          return;
        }
        const instancesByClass = summary?.instancesByClass || {};
        const distinctPatientIds = new Set();
        Object.values(instancesByClass).forEach((rows) => {
          (Array.isArray(rows) ? rows : []).forEach((row) => {
            collectPatientIds(
              row?.patientIds ?? row?.patient_ids ?? row?.patientId ?? row?.patient_id,
              distinctPatientIds
            );
          });
        });
        setTotalPatientCount(distinctPatientIds.size);
      } catch (error) {
        if (isActive) {
          // Leave the total unresolved rather than showing a wrong number.
          setTotalPatientCount(null);
        }
      }
    };

    loadTotalPatientCount();

    return () => {
      isActive = false;
    };
  }, []);

  // Build the client-side patient-id index for small cohorts. With it, row
  // numerators and dot patient ids are computed in the browser via set
  // intersection (see the included-counts effect) instead of a per-selection
  // round-trip to the server for every row. Any failure leaves the index null,
  // which transparently falls back to the server batch.
  useEffect(() => {
    if (
      totalPatientCount === null ||
      totalPatientCount <= 0 ||
      totalPatientCount > CLIENT_FILTER_MATH_MAX_PATIENTS
    ) {
      setClientFilterIndex(null);
      return undefined;
    }

    let isActive = true;

    const toSummaryByClass = (summary, getBarValueField = () => undefined) => {
      const classes = Array.isArray(summary?.classes) ? summary.classes : [];
      const instancesByClass = summary?.instancesByClass || {};
      const summaryByClass = {};
      classes.forEach((className) => {
        const classKey = String(className);
        summaryByClass[classKey] = summarizeInstances(
          classKey,
          instancesByClass[classKey] || [],
          getBarValueField(classKey)
        );
      });
      return summaryByClass;
    };

    const buildIndex = async () => {
      const indexStartTime =
        typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
      try {
        const [omopSummary, attributeSummary, conceptSummary] = await Promise.all([
          getOmopSummary({ includePatientIds: true }),
          getAttributesSummary({ includePatientIds: true }),
          getConceptsSummary({ includePatientIds: true }),
        ]);
        if (!isActive) {
          return;
        }
        const index = buildPatientIdIndex([
          { type: "omop", summaryByClass: toSummaryByClass(omopSummary) },
          { type: "attributes", summaryByClass: toSummaryByClass(attributeSummary, getAttributeBarValueField) },
          { type: "concepts", summaryByClass: toSummaryByClass(conceptSummary) },
        ]);
        if (!isActive) {
          return;
        }
        setClientFilterIndex(index);
        if (SHOULD_LOG_FILTERS_PERF) {
          logMilestone(
            "Client filter index built",
            Math.round(
              ((typeof performance !== "undefined" && typeof performance.now === "function"
                ? performance.now()
                : Date.now()) -
                indexStartTime) *
                100
            ) / 100,
            { classes: index.size, patients: totalPatientCount }
          );
        }
      } catch (error) {
        if (isActive) {
          // Leave the index null so the server-side batch remains in charge.
          setClientFilterIndex(null);
        }
      }
    };

    buildIndex();

    return () => {
      isActive = false;
    };
  }, [totalPatientCount]);

  const cohortSize = Number(countResult?.count || 0);
  const patientGridPageSize = isPatientGridDockMaximized
    ? PATIENT_GRID_MAXIMIZED_PAGE_SIZE
    : PATIENT_GRID_DEFAULT_PAGE_SIZE;
  const stablePatientIdsRef = useRef([]);
  const patientIdsForResult = useMemo(() => {
    const next = normalizePatientIds(countResult?.patientIds);
    const prev = stablePatientIdsRef.current;
    // normalizePatientIds returns a sorted, de-duped list, so an identical
    // selected-patient set yields an equal array. Keep the previous reference in
    // that case so downstream memos/effects (and the patient grid) don't churn
    // when a new filter value doesn't actually change the cohort.
    if (prev.length === next.length && prev.every((id, index) => id === next[index])) {
      return prev;
    }
    stablePatientIdsRef.current = next;
    return next;
  }, [countResult?.patientIds]);
  const patientIdsForResultKey = useMemo(() => patientIdsForResult.join(","), [patientIdsForResult]);
  const totalPatientGridPages = useMemo(
    () => Math.ceil(patientIdsForResult.length / patientGridPageSize),
    [patientGridPageSize, patientIdsForResult.length]
  );
  const currentPatientGridPageIds = useMemo(() => {
    if (cohortSize <= 0) {
      return [];
    }

    const startIndex = currentPatientGridPage * patientGridPageSize;
    const endIndex = Math.min(startIndex + patientGridPageSize, patientIdsForResult.length);

    return patientIdsForResult.slice(startIndex, endIndex);
  }, [cohortSize, currentPatientGridPage, patientGridPageSize, patientIdsForResult]);
  const patientGridRows = useMemo(
    () => patientGridPageCache.get(currentPatientGridPage) || [],
    [currentPatientGridPage, patientGridPageCache]
  );
  const shouldShowPatientDetailGrid = Boolean(countResult);
  const isPatientGridDockVisible = Boolean(
    // Open patient document views (e.g. opened by clicking a patient dot) keep the
    // drawer visible even when no filters are selected.
    openPatientIds.length > 0 ||
      (hasSelections &&
        (isCountLoading || Boolean(countResult) || Boolean(countError) || patientGridPageCache.size > 0))
  );
  const patientGridDrawerPanelId = "patient-grid-drawer-panel";
  // True from the moment filters change until the count for THOSE filters
  // resolves. A previous countResult (for different filters) may still be held
  // in state during that window, so it must not be shown as the current result.
  const isCohortCountPending = hasSelections && isCountLoading;
  const patientGridDrawerStatusText = isCohortCountPending
    ? "Counting matched patients…"
    : isPatientGridPageLoading
    ? "Updating matched patients…"
    : cohortSize > 0
    ? `Page ${(currentPatientGridPage + 1).toLocaleString()} of ${Math.max(
        1,
        totalPatientGridPages
      ).toLocaleString()} · ${cohortSize.toLocaleString()} matched patient${cohortSize === 1 ? "" : "s"}.`
    : "No patients matched these criteria.";
  const patientGridDrawerEmptyStateHint =
    !isCohortCountPending && countResult?.count === 0
      ? getZeroResultHint(activeFilters, countResult?.timing?.itemCounts)
      : "";
  const patientGridDrawerFilterSummaryText = useMemo(() => {
    if (activeFilters.length === 0) {
      return "";
    }

    return activeFilters
      .map((filter) => {
        const classLabel = getFilterDisplayName(filter.type, filter.class);
        const selectedValues = formatSelectionText(
          filter.instances.map((value) => toDisplayInstanceValue(filter.type, filter.class, value))
        );
        return `${classLabel} (${selectedValues})`;
      })
      .join(", ");
  }, [activeFilters]);
  const patientGridDrawerBottomPadding = isPatientGridDockVisible
    ? {
        xs: isPatientGridDockMaximized ? "calc(100vh - 96px)" : isPatientGridDockExpanded ? "68vh" : "64px",
        md: isPatientGridDockMaximized
          ? "calc(100vh - 124px)"
          : isPatientGridDockExpanded
          ? "min(78vh, 820px)"
          : "72px",
      }
    : 0;
  // Drive the table's loading from the patient-set page fetch only, not the
  // count request: isPatientGridPageLoading is keyed on the sorted cohort
  // (patientIdsForResultKey), so the grid reloads only when the selected-patient
  // set actually changes — not on every filter count that returns the same set.
  const patientGridDrawerTableLoading = isPatientGridPageLoading || isCohortCountPending;

  // Page numbers mean different rows at 10 and at 40 per page. When only the page size changes
  // (maximizing or restoring the drawer), land on the page that holds the first row you were
  // reading instead of going back to page 1. A different patient set starts at page 1.
  const patientGridPagingRef = useRef({ size: patientGridPageSize, key: patientIdsForResultKey, page: 0 });
  patientGridPagingRef.current.page = currentPatientGridPage;
  useEffect(() => {
    const previous = patientGridPagingRef.current;
    const isSizeOnlyChange =
      previous.key === patientIdsForResultKey && previous.size !== patientGridPageSize && previous.size > 0;
    const nextPage = isSizeOnlyChange ? Math.floor((previous.page * previous.size) / patientGridPageSize) : 0;
    patientGridPagingRef.current = { size: patientGridPageSize, key: patientIdsForResultKey, page: nextPage };
    setCurrentPatientGridPage(nextPage);
    patientGridPageCacheRef.current = new Map();
    setPatientGridPageCache(new Map());
    setPatientGridPageError("");
    setIsPatientGridPageLoading(false);
  }, [patientGridPageSize, patientIdsForResultKey, shouldShowPatientDetailGrid]);

  useEffect(() => {
    if (totalPatientGridPages <= 0) {
      return;
    }

    if (currentPatientGridPage >= totalPatientGridPages) {
      // Compare with the latest page, not this render's: the effect above may have just moved it.
      setCurrentPatientGridPage((previousPage) =>
        previousPage >= totalPatientGridPages ? Math.max(0, totalPatientGridPages - 1) : previousPage
      );
    }
  }, [currentPatientGridPage, totalPatientGridPages]);

  useEffect(() => {
    let isActive = true;

    if (!shouldShowPatientDetailGrid || cohortSize <= 0) {
      setIsPatientGridPageLoading(false);
      setPatientGridPageError("");
      return () => {
        isActive = false;
      };
    }

    if (currentPatientGridPageIds.length === 0) {
      setIsPatientGridPageLoading(false);
      setPatientGridPageError("Failed to load patient details.");
      return () => {
        isActive = false;
      };
    }

    if (patientGridPageCacheRef.current.has(currentPatientGridPage)) {
      setIsPatientGridPageLoading(false);
      setPatientGridPageError("");
      return () => {
        isActive = false;
      };
    }

    setIsPatientGridPageLoading(true);
    setPatientGridPageError("");

    const loadPatientPage = async () => {
      const pageLoadStartTime =
        typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
      try {
        const fetchStartTime =
          typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
        const summaryPayload = await fetchDeepPheFilterSummary(currentPatientGridPageIds);
        const fetchMs =
          Math.round(
            ((typeof performance !== "undefined" && typeof performance.now === "function"
              ? performance.now()
              : Date.now()) -
              fetchStartTime) *
              100
          ) / 100;
        const summaryRowsRaw = Array.isArray(summaryPayload)
          ? summaryPayload
          : Array.isArray(summaryPayload?.data)
          ? summaryPayload.data
          : Array.isArray(summaryPayload?.summaries)
          ? summaryPayload.summaries
          : [];
        const transformedPageRows = summaryRowsRaw
          .map(transformSummaryToGridRow)
          .filter((row) => row.patientId)
          .sort((leftRow, rightRow) =>
            String(leftRow.patientId).localeCompare(String(rightRow.patientId), undefined, {
              numeric: true,
              sensitivity: "base",
            })
          );
        const pageRows = await hydrateMissingPatientDocumentCounts(transformedPageRows);

        if (!isActive) {
          return;
        }

        patientGridPageCacheRef.current.set(currentPatientGridPage, pageRows);
        setPatientGridPageCache((previousCache) => {
          const nextCache = new Map(previousCache);
          nextCache.set(currentPatientGridPage, pageRows);
          return nextCache;
        });
        if (SHOULD_LOG_FILTERS_PERF) {
          logMilestone(
            "Patient grid page loaded",
            Math.round(
              ((typeof performance !== "undefined" && typeof performance.now === "function"
                ? performance.now()
                : Date.now()) -
                pageLoadStartTime) *
                100
            ) / 100,
            {
              page: currentPatientGridPage + 1,
              patients: pageRows.length,
              fetchMs,
            }
          );
        }
      } catch (error) {
        if (!isActive) {
          return;
        }

        setPatientGridPageError(error?.message || "Failed to load patient details.");
      } finally {
        if (isActive) {
          setIsPatientGridPageLoading(false);
        }
      }
    };

    loadPatientPage();

    return () => {
      isActive = false;
    };
  }, [
    cohortSize,
    currentPatientGridPage,
    currentPatientGridPageIds,
    patientGridPageRetryToken,
    shouldShowPatientDetailGrid,
  ]);

  const handleRetryPatientSummary = useCallback(() => {
    patientGridPageCacheRef.current.delete(currentPatientGridPage);
    setPatientGridPageCache((previousCache) => {
      const nextCache = new Map(previousCache);
      nextCache.delete(currentPatientGridPage);
      return nextCache;
    });
    setPatientGridPageRetryToken((previous) => previous + 1);
  }, [currentPatientGridPage]);

  const MAX_OPEN_PATIENT_TABS = 5;

  const handleOpenPatientTab = useCallback(
    (patientId) => {
      const normalizedId = String(patientId || "").trim();
      if (!normalizedId) return;

      setOpenPatientIds((previous) => {
        const existingIndex = previous.indexOf(normalizedId);
        if (existingIndex !== -1) {
          setActiveDrawerTab(existingIndex + 1);
          return previous;
        }

        const next = [...previous, normalizedId].slice(-MAX_OPEN_PATIENT_TABS);
        setActiveDrawerTab(next.length);
        return next;
      });

      setIsPatientGridDockExpanded(true);
    },
    [MAX_OPEN_PATIENT_TABS, setIsPatientGridDockExpanded]
  );

  const handleClosePatientTab = useCallback((patientId, event) => {
    event.stopPropagation();
    setOpenPatientIds((previous) => {
      const index = previous.indexOf(patientId);
      if (index === -1) {
        return previous;
      }
      const next = previous.filter((id) => id !== patientId);

      setActiveDrawerTab((previousTab) => {
        const closingTabIndex = index + 1;
        if (previousTab === closingTabIndex) {
          return Math.max(0, closingTabIndex - 1);
        }
        if (previousTab > closingTabIndex) {
          return previousTab - 1;
        }
        return previousTab;
      });

      return next;
    });
  }, []);

  // The included counts reach the cards through a deferred copy once the page is up. A filter click
  // then commits at once (the row highlights, the count requests start in the effect that follows),
  // and the heavy work of redrawing ~65 cards with new numbers happens in a render React can yield
  // from, so arriving answers and clicks are not stuck behind it. Before the first reveal the live
  // values are used, so the grid still appears with its dots already in.
  const deferredIncludedCountByRowKey = useDeferredValue(includedCountByRowKey);
  const deferredIncludedPatientIdsByRowKey = useDeferredValue(includedPatientIdsByRowKey);
  const deferredHasSelections = useDeferredValue(hasSelections);
  const [canDeferIncludedCounts, setCanDeferIncludedCounts] = useState(false);
  // Switch only when the copies have caught up. Before that they still hold the empty maps the page
  // started with, and the dots would vanish until the next deferred render.
  const areDeferredCountsCurrent =
    deferredIncludedCountByRowKey === includedCountByRowKey &&
    deferredIncludedPatientIdsByRowKey === includedPatientIdsByRowKey &&
    deferredHasSelections === hasSelections;
  useEffect(() => {
    if (isInitialIncludedCountsReady && areDeferredCountsCurrent) {
      setCanDeferIncludedCounts(true);
    }
  }, [areDeferredCountsCurrent, isInitialIncludedCountsReady]);
  const rowsHasSelections = canDeferIncludedCounts ? deferredHasSelections : hasSelections;
  const rowsIncludedCountByRowKey = canDeferIncludedCounts ? deferredIncludedCountByRowKey : includedCountByRowKey;
  const rowsIncludedPatientIdsByRowKey = canDeferIncludedCounts
    ? deferredIncludedPatientIdsByRowKey
    : includedPatientIdsByRowKey;

  // The "available" counts ride in the same maps as the included counts under a prefixed key (see
  // AVAILABLE_COUNT_KEY_PREFIX). Split them out here so rows get their own lookup.
  const availableCountByRowKey = useMemo(() => {
    const next = {};
    Object.keys(rowsIncludedCountByRowKey).forEach((key) => {
      if (key.startsWith(AVAILABLE_COUNT_KEY_PREFIX)) {
        next[key.slice(AVAILABLE_COUNT_KEY_PREFIX.length)] = rowsIncludedCountByRowKey[key];
      }
    });
    return next;
  }, [rowsIncludedCountByRowKey]);

  // One builder for all three filter types. It keeps row and class-array identity between updates, so
  // a count update only re-renders the cards whose rows actually changed (see includedRows.js).
  const includedRowsBuilderRef = useRef(null);
  if (includedRowsBuilderRef.current === null) {
    includedRowsBuilderRef.current = createIncludedRowsBuilder();
  }
  const omopChartDataWithIncludedByClass = useMemo(() => {
    const next = {};

    orderedOmopClasses.forEach((className) => {
      const isAgeAtDxClass = normalizeClassName(className) === AGE_AT_DX_CLASS;
      const classData =
        isAgeAtDxClass && ageAtDxSelectionMode === AGE_SELECTION_MODE.DECILE
          ? ageAtDxDecileChartData
          : chartDataByClass[className] || [];

      // The included/total fraction in the count label is only meaningful once a filter narrows the
      // cohort. Before any selection, includedValue stays undefined so the row shows its plain count.
      // (Included-count requests still run at startup to resolve patient dots; they are just not
      // surfaced as a numerator/denominator yet.)
      next[className] = includedRowsBuilderRef.current.build({
        type: "omop",
        className,
        classData,
        hasSelections: rowsHasSelections,
        includedCountByRowKey: rowsIncludedCountByRowKey,
        availableCountByRowKey,
        includedPatientIdsByRowKey: rowsIncludedPatientIdsByRowKey,
      });
    });

    return next;
  }, [
    ageAtDxDecileChartData,
    ageAtDxSelectionMode,
    chartDataByClass,
    rowsHasSelections,
    rowsIncludedCountByRowKey,
    availableCountByRowKey,
    rowsIncludedPatientIdsByRowKey,
    orderedOmopClasses,
  ]);
  const attributeChartDataWithIncludedByClass = useMemo(() => {
    const next = {};

    orderedAttributeFilterClasses.forEach((className) => {
      next[className] = includedRowsBuilderRef.current.build({
        type: "attributes",
        className,
        classData: attributeDisplayChartDataByClass[className] || [],
        hasSelections: rowsHasSelections,
        includedCountByRowKey: rowsIncludedCountByRowKey,
        availableCountByRowKey,
        includedPatientIdsByRowKey: rowsIncludedPatientIdsByRowKey,
      });
    });

    return next;
  }, [
    attributeDisplayChartDataByClass,
    rowsHasSelections,
    rowsIncludedCountByRowKey,
    availableCountByRowKey,
    rowsIncludedPatientIdsByRowKey,
    orderedAttributeFilterClasses,
  ]);
  const conceptChartDataWithIncludedByClass = useMemo(() => {
    const next = {};

    orderedConceptClasses.forEach((className) => {
      next[className] = includedRowsBuilderRef.current.build({
        type: "concepts",
        className,
        classData: conceptDisplayChartDataByClass[className] || [],
        hasSelections: rowsHasSelections,
        includedCountByRowKey: rowsIncludedCountByRowKey,
        availableCountByRowKey,
        includedPatientIdsByRowKey: rowsIncludedPatientIdsByRowKey,
      });
    });

    return next;
  }, [
    conceptDisplayChartDataByClass,
    rowsHasSelections,
    rowsIncludedCountByRowKey,
    availableCountByRowKey,
    rowsIncludedPatientIdsByRowKey,
    orderedConceptClasses,
  ]);
  // Compact density rewrites labels (and sort orders) into new arrays. Keep the last result per class
  // so an unchanged class hands its card the same array and the card can skip rendering.
  const densityCache = useMemo(() => ({ isCompactDensity, rows: new Map(), sortOrders: new Map() }), [isCompactDensity]);
  const getChartDataForDensity = useCallback(
    (rows, filterType, className) => {
      if (!densityCache.isCompactDensity) {
        return withCompactFilterLabels(rows, filterType, className, false);
      }
      const cacheKey = `${filterType}:${className}`;
      const cached = densityCache.rows.get(cacheKey);
      if (cached && cached.source === rows) {
        return cached.result;
      }
      const result = withCompactFilterLabels(rows, filterType, className, true);
      densityCache.rows.set(cacheKey, { source: rows, result });
      return result;
    },
    [densityCache]
  );
  const getCustomSortOrderForDensity = useCallback(
    (filterType, className) => {
      const configuredOrder = getFilterCustomSortOrder(filterType, className);
      if (!densityCache.isCompactDensity) {
        return withCompactCustomSortOrder(configuredOrder, filterType, className, false);
      }
      const cacheKey = `${filterType}:${className}`;
      const cached = densityCache.sortOrders.get(cacheKey);
      if (cached && cached.source === configuredOrder) {
        return cached.result;
      }
      const result = withCompactCustomSortOrder(configuredOrder, filterType, className, true);
      densityCache.sortOrders.set(cacheKey, { source: configuredOrder, result });
      return result;
    },
    [densityCache]
  );
  // Selection-change handlers are cached per (setter, className) so each filter
  // card receives a stable callback identity across renders. State setters from
  // useState are themselves stable, so the cached closures never go stale. This
  // is what lets the memoized FilterSectionCard / HorizontalBarFilter skip
  // re-rendering when only an unrelated part of FiltersView state changes.
  const selectionChangeHandlers = useRef(new Map());
  const handleSelectionChange = useCallback((setter, className) => {
    let byClass = selectionChangeHandlers.current.get(setter);
    if (!byClass) {
      byClass = new Map();
      selectionChangeHandlers.current.set(setter, byClass);
    }
    if (!byClass.has(className)) {
      byClass.set(className, (nextValues) => {
        const normalizedValues = Array.isArray(nextValues)
          ? [...new Set(nextValues.map((value) => String(value || "").trim()).filter(Boolean))]
          : [];
        // The card may grow for its selected values; the sections keep their columns meanwhile.
        pinSectionColumns();
        setter((previousSelections) => ({
          ...previousSelections,
          [className]: normalizedValues,
        }));
      });
    }
    return byClass.get(className);
  }, [pinSectionColumns]);
  const attributeExpansionHandlers = useRef(new Map());
  const handleAttributeParentExpansionChange = useCallback((className) => {
    const cache = attributeExpansionHandlers.current;
    if (!cache.has(className)) {
      cache.set(className, (rowLabel, nextExpanded, row) => {
        if (!isAttributeRollupClass(className)) {
          return;
        }

        const parentKey = String(row?.label || rowLabel || "").trim();
        const isRowExpandable = Boolean(row?._expandable || row?.isExpandable);
        if (!parentKey || !isRowExpandable) {
          return;
        }

        setExpandedParentsByClass((previousState) => {
          const existingParents = new Set(previousState?.[className] || []);
          if (nextExpanded) {
            existingParents.add(parentKey);
          } else {
            existingParents.delete(parentKey);
          }

          return {
            ...previousState,
            [className]: [...existingParents],
          };
        });
      });
    }
    return cache.get(className);
  }, []);
  const setFilterSortMode = useCallback((filterType, className, nextSortMode) => {
    const normalizedType = String(filterType || "").toLowerCase();
    const normalizedSortMode = normalizeChartSortMode(nextSortMode);

    const setter =
      normalizedType === "attributes"
        ? setAttributeSortModeByClass
        : normalizedType === "concepts"
        ? setConceptSortModeByClass
        : setOmopSortModeByClass;

    setter((previousModes) => {
      if (previousModes?.[className] === normalizedSortMode) {
        return previousModes;
      }
      return {
        ...previousModes,
        [className]: normalizedSortMode,
      };
    });
  }, []);
  const handleOpenFilterModal = useCallback((filterType, className, classDisplayName) => {
    const normalizedType = String(filterType || "omop").toLowerCase();
    setActiveFilterModal({
      type: normalizedType === "attributes" ? "attributes" : normalizedType === "concepts" ? "concepts" : "omop",
      className,
      classDisplayName: String(classDisplayName || className || "").trim() || String(className || ""),
    });
    setActiveFilterSearchQuery("");
  }, []);
  const handleCloseFilterModal = useCallback(() => {
    setActiveFilterModal(null);
    setActiveFilterSearchQuery("");
  }, []);
  const activeFilterDetail = useMemo(() => {
    if (!activeFilterModal?.className) {
      return null;
    }

    const { type, className, classDisplayName } = activeFilterModal;
    const rawType = String(type || "").toLowerCase();
    const normalizedType = rawType === "attributes" ? "attributes" : rawType === "concepts" ? "concepts" : "omop";
    const chartData =
      normalizedType === "attributes"
        ? attributeChartDataWithIncludedByClass[className] || attributeDisplayChartDataByClass[className] || []
        : normalizedType === "concepts"
        ? conceptChartDataWithIncludedByClass[className] || conceptDisplayChartDataByClass[className] || []
        : omopChartDataWithIncludedByClass[className] || chartDataByClass[className] || [];
    const selectedValues =
      normalizedType === "attributes"
        ? selectedAttributeValuesByClass[className] || []
        : normalizedType === "concepts"
        ? selectedConceptValuesByClass[className] || []
        : selectedOmopValuesByClass[className] || [];
    const sortModeByClass =
      normalizedType === "attributes"
        ? attributeSortModeByClass
        : normalizedType === "concepts"
        ? conceptSortModeByClass
        : omopSortModeByClass;
    const classError =
      normalizedType === "attributes"
        ? attributeData.errorsByClass[className] || ""
        : normalizedType === "concepts"
        ? conceptData.errorsByClass[className] || ""
        : omopData.errorsByClass[className] || "";
    const sortMode = sortModeByClass[className] || defaultSortMode;

    return {
      type: normalizedType,
      className,
      classDisplayName,
      chartData: getChartDataForDensity(Array.isArray(chartData) ? chartData : [], normalizedType, className),
      selectedValues,
      classError,
      sortMode,
    };
  }, [
    activeFilterModal,
    attributeChartDataWithIncludedByClass,
    attributeData.errorsByClass,
    attributeDisplayChartDataByClass,
    attributeSortModeByClass,
    chartDataByClass,
    conceptChartDataWithIncludedByClass,
    conceptData.errorsByClass,
    conceptDisplayChartDataByClass,
    conceptSortModeByClass,
    defaultSortMode,
    getChartDataForDensity,
    omopChartDataWithIncludedByClass,
    omopData.errorsByClass,
    omopSortModeByClass,
    selectedAttributeValuesByClass,
    selectedConceptValuesByClass,
    selectedOmopValuesByClass,
  ]);
  const activeFilterSortDimension = useMemo(
    () => getSortDimensionFromMode(activeFilterDetail?.sortMode),
    [activeFilterDetail?.sortMode]
  );
  const activeFilterSortDirection = useMemo(
    () => getSortDirectionFromMode(activeFilterDetail?.sortMode),
    [activeFilterDetail?.sortMode]
  );
  const filteredModalChartData = useMemo(
    () => filterRowsByQuery(activeFilterDetail?.chartData, activeFilterSearchQuery),
    [activeFilterDetail?.chartData, activeFilterSearchQuery]
  );
  const handleModalSortDimensionChange = useCallback(
    (event) => {
      if (!activeFilterDetail) {
        return;
      }

      const requestedDimension = String(event?.target?.value || "")
        .trim()
        .toLowerCase();
      const nextDimension =
        requestedDimension === FILTER_SORT_DIMENSION.LABEL ? FILTER_SORT_DIMENSION.LABEL : FILTER_SORT_DIMENSION.COUNT;
      const nextSortMode = toSortMode(nextDimension, activeFilterSortDirection);
      setFilterSortMode(activeFilterDetail.type, activeFilterDetail.className, nextSortMode);
    },
    [activeFilterDetail, activeFilterSortDirection, setFilterSortMode]
  );
  const handleModalSortDirectionToggle = useCallback(() => {
    if (!activeFilterDetail) {
      return;
    }

    const nextDirection =
      activeFilterSortDirection === FILTER_SORT_DIRECTION.ASC ? FILTER_SORT_DIRECTION.DESC : FILTER_SORT_DIRECTION.ASC;
    const nextSortMode = toSortMode(activeFilterSortDimension, nextDirection);
    setFilterSortMode(activeFilterDetail.type, activeFilterDetail.className, nextSortMode);
  }, [activeFilterDetail, activeFilterSortDimension, activeFilterSortDirection, setFilterSortMode]);
  const clearCardSortModes = useCallback(() => {
    setOmopSortModeByClass({});
    setAttributeSortModeByClass({});
    setConceptSortModeByClass({});
  }, []);
  // The toolbar sorts every card, including any that was sorted on its own.
  const handleDefaultSortModeChange = useCallback(
    (nextSortMode) => {
      changeDefaultSortMode(nextSortMode);
      clearCardSortModes();
    },
    [changeDefaultSortMode, clearCardSortModes]
  );
  const handleResetAllFilters = useCallback(() => {
    setSelectedOmopValuesByClass(syncSelectionByClass({}, orderedOmopClasses));
    setSelectedAttributeValuesByClass(syncSelectionByClass({}, orderedAttributeFilterClasses));
    setSelectedConceptValuesByClass(syncSelectionByClass({}, orderedConceptClasses));
    setExpandedParentsByClass(syncExpandedParentsByClass({}, orderedAttributeFilterClasses, rolledUpChartDataByClass));

    clearCardSortModes();

    setActiveFilterModal(null);
    setActiveFilterSearchQuery("");
  }, [
    clearCardSortModes,
    orderedAttributeFilterClasses,
    orderedConceptClasses,
    orderedOmopClasses,
    rolledUpChartDataByClass,
  ]);
  const hasExpandedParentFilters = useMemo(
    () =>
      Object.values(expandedParentsByClass).some(
        (parentValues) => Array.isArray(parentValues) && parentValues.length > 0
      ),
    [expandedParentsByClass]
  );
  const hasNonDefaultSortMode = [omopSortModeByClass, attributeSortModeByClass, conceptSortModeByClass].some(
    (sortModeByClass) => Object.values(sortModeByClass).some((sortMode) => sortMode !== defaultSortMode)
  );
  const canResetAllFilters =
    hasSelections ||
    hasExpandedParentFilters ||
    hasNonDefaultSortMode ||
    Boolean(activeFilterModal) ||
    Boolean(String(activeFilterSearchQuery || "").trim());
  const FILTER_PANEL_SPACING_PX = isCompactPlusDensity ? stackGapPx : isCompactDensity ? 8 : 16;
  const FILTER_PANEL_SPACING_UNITS = FILTER_PANEL_SPACING_PX / 8;
  // Keep first-paint estimates aligned with HorizontalBarFilter's real row and
  // chrome dimensions. The previous 36px/120px estimate made short cards look
  // scrollable before measurement and fed false height pressure into packing.
  const ROW_HEIGHT_ESTIMATE = isCompactDensity ? 24 : 30;
  // The card's button, the list's padding and border, and the total under it (one line, plus one
  // that says why it is not the number of patients).
  const CARD_OVERHEAD_ESTIMATE = isCompactDensity ? 64 : 84;
  const FILTER_CARD_VISIBLE_ROW_TARGET = isCompactDensity ? 8 : 7;
  const FILTER_CARD_HEIGHT_TOLERANCE_PX = 8;
  // Short and medium cards remain content-sized. Long cards show a useful
  // density-specific number of complete rows, then scroll inside the chart.
  // Compact+ deliberately keeps its roomier exploration cap.
  const FILTER_CARD_MAX_HEIGHT_PX = isCompactPlusDensity
    ? 300
    : CARD_OVERHEAD_ESTIMATE +
      FILTER_CARD_VISIBLE_ROW_TARGET * ROW_HEIGHT_ESTIMATE +
      FILTER_CARD_HEIGHT_TOLERANCE_PX;
  // The same limit for one card, from its measured chrome and rows: text that is larger or wraps
  // makes the card taller instead of taking rows away from it.
  const getCardMaxHeightPx = (rowMetrics) =>
    rowMetrics
      ? Math.max(
          FILTER_CARD_MAX_HEIGHT_PX,
          Math.ceil(
            rowMetrics.chromeHeight +
              2 * rowMetrics.firstRowOffset +
              FILTER_CARD_VISIBLE_ROW_TARGET * rowMetrics.rowHeight
          ) + FILTER_CARD_HEIGHT_TOLERANCE_PX
        )
      : FILTER_CARD_MAX_HEIGHT_PX;
  const FILTER_SECTION_HEIGHT_CAP_PX = 700;
  const FILTER_CARD_CHART_HEIGHT_OFFSET_PX = 150;
  const CARD_CHART_HEIGHT_CAP_PX = 340;
  const CARD_BOTTOM_MARGIN = isCompactDensity ? 12 : 24;
  // A filter card with enough charted values claims its own dedicated column
  // before LPT packs the rest — the point where a value list reads as its own
  // browseable lane rather than a card to stack under a sibling. The minimum is
  // tunable per density (OVERSIZED_MIN_ROWS_BY_DENSITY in layoutConfig) since
  // taller standard rows reach that length sooner. The count uses the chart's
  // data-array length (currently charted values), not the vocabulary size.
  const OVERSIZED_ROW_THRESHOLD = getOversizedRowThreshold(filterPanelDensityMode);
  const resolveSectionHeightCapPx = (sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX) => {
    const numericHeightCap = Number(sectionHeightCap);
    if (!Number.isFinite(numericHeightCap) || numericHeightCap <= 0) {
      return FILTER_SECTION_HEIGHT_CAP_PX;
    }
    return Math.max(1, Math.round(numericHeightCap));
  };
  const resolveCardChartHeightCapPx = (sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX) => {
    const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
    const naturalChartCapPx = Math.max(220, resolvedSectionHeightCapPx - FILTER_CARD_CHART_HEIGHT_OFFSET_PX);
    return Math.min(naturalChartCapPx, CARD_CHART_HEIGHT_CAP_PX);
  };
  const toSectionHeightPx = (sectionHeight, sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX) => {
    const numericSectionHeight = Number(sectionHeight);
    if (!Number.isFinite(numericSectionHeight) || numericSectionHeight <= 0) {
      return "auto";
    }
    const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
    return `${Math.min(Math.round(numericSectionHeight), resolvedSectionHeightCapPx)}px`;
  };
  const getFilterSetSx = (sectionHeight, sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX) => {
    const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
    const resolvedCardChartHeightCapPx = resolveCardChartHeightCapPx(resolvedSectionHeightCapPx);
    return {
      "--filter-section-height": toSectionHeightPx(sectionHeight, resolvedSectionHeightCapPx),
      "--filter-section-height-cap": `${resolvedSectionHeightCapPx}px`,
      "--filter-card-chart-height-cap": `${resolvedCardChartHeightCapPx}px`,
      "& > .filter-section-grid": { maxHeight: "none" },
    };
  };
  const getCardContentAreaSx = (sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX, { fillHeight = false, growthPx = 0 } = {}) => {
    const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
    return stabilizeStyle(`content:${resolvedSectionHeightCapPx}:${fillHeight}:${growthPx}`, {
      display: "flex",
      flexDirection: "column",
      gap: 0,
      minHeight: 0,
      // fillHeight: when the outer Paper has an explicit height set (compact-plus
      // slack stretch), "100%" resolves to that height so the flex column can
      // grow and the chart viewport fills the card. Otherwise "auto" so the card
      // collapses to its natural content height.
      height: fillHeight ? "100%" : "auto",
      // The cap is the card's outer height, so its 1px borders come off, or the line at the
      // bottom of the card would be cut.
      maxHeight: "calc(var(--filter-section-height-cap) - 2px)",
      overflowY: "hidden",
      overflowX: "hidden",
      pr: 0,
      "& .filter-card-body": {
        display: "flex",
        flexDirection: "column",
        gap: 0,
        flex: 1,
        minHeight: 0,
      },
      "& .filter-card-chart": {
        flex: 1,
        minHeight: 0,
        // When fillHeight is set (compact-plus slack stretch active), the
        // Paper's own height already bounds the card to stretchedCardHeightCapPx,
        // and .filter-card-content fills it via height:100%. The 44vh/chart-cap
        // ceiling is redundant in that case and would leave dead white space
        // below the chart. Drop it so the chart can grow to fill the column.
        ...(fillHeight
          ? {}
          : {
              maxHeight: `calc(min(44vh, ${resolveCardChartHeightCapPx(
                resolvedSectionHeightCapPx
              )}px) + ${growthPx}px)`,
            }),
        overflowY: "hidden",
        overflowX: "hidden",
      },
      "& .filter-card-chart .horizontal-bar-filter-chart-region": {
        minHeight: 0,
      },
      "& .filter-card-chart .horizontal-bar-filter-chart-viewport": {
        maxHeight: "100%",
        overflowY: "auto",
        overflowX: "hidden",
      },
    });
  };
  // How many of the wanted card columns fit in a section without a card going below its minimum width.
  const capCardColumnsByWidth = (columnCount) => {
    // Each section lane gets roughly an equal slice of the filter area. MUI
    // Masonry then subtracts one full spacing value from EVERY child column
    // (`width: calc(100% / columns - spacing)`), while the outer Masonry and
    // the lane rule/padding consume more of that slice. Account for all three
    // costs before deciding that another card column fits. The previous
    // filterAreaWidth / laneCount estimate switched to two 209px cards at the
    // 1024px breakpoint even though our declared minimum is 240px.
    const approxLaneContentWidth =
      filterAreaWidth > 0
        ? Math.max(
            0,
            filterAreaWidth / Math.max(1, resolvedFilterSectionLayoutColumns) -
              FILTER_PANEL_SPACING_PX -
              (isCompactDensity ? 10 : 14)
          )
        : 0;
    const minimumMasonryColumnFootprint =
      FILTER_CARD_MIN_WIDTH_PX + FILTER_PANEL_SPACING_PX;
    return capColumnsByWidth(
      columnCount,
      approxLaneContentWidth,
      minimumMasonryColumnFootprint
    );
  };
  const buildSectionLayout = (type, filters, classChartDataByClass, options = {}) => {
    const { maxColumns: maxColumnsOverride, planMasonryColumns = true } = options;
    const sectionHeightCap = resolveSectionHeightCapPx();
    const classNames = filters.map((filter) => filter.key);
    const filterByClassName = Object.fromEntries(filters.map((filter) => [filter.key, filter]));
    const getLayoutMeasureType = (className) =>
      String(filterByClassName[className]?.type || type || "attributes").toLowerCase();
    const numericMaxColumnsOverride = Number(maxColumnsOverride);
    const resolvedLayoutColumnCap =
      Number.isFinite(numericMaxColumnsOverride) && numericMaxColumnsOverride > 0
        ? Math.max(1, Math.floor(numericMaxColumnsOverride))
        : resolvedSectionColumnCap;
    // Detect oversized cards early so we can bump maxColumns: each oversized
    // card wants its own column, so allow up to filter-count columns when at
    // least one qualifies (otherwise the LPT's reservedColumnCount stays
    // bounded by the breakpoint cap and oversized cards have to share).
    const earlyRowCountByClass = Object.fromEntries(
      classNames.map((className) => {
        const classChartData = classChartDataByClass[className];
        return [className, Array.isArray(classChartData) ? classChartData.length : 0];
      })
    );
    const sectionHasOversizedCards = classNames.some(
      (className) => (Number(earlyRowCountByClass[className]) || 0) > OVERSIZED_ROW_THRESHOLD
    );
    // On a phone-sized or 400%-zoomed window there is no room for a column per long card: the
    // cards would be too narrow to show their counts (WCAG 1.4.10).
    const resolvedSectionMaxColumns = !isSmUp
      ? resolvedLayoutColumnCap
      : sectionHasOversizedCards
      ? // Only as many columns as fit: a card narrower than the minimum cuts its counts off.
        Math.max(resolvedLayoutColumnCap, capCardColumnsByWidth(classNames.length))
      : !isCompactPlusDensity
        ? Math.max(1, classNames.length)
        : resolvedLayoutColumnCap;
    const measuredCardHeightByClass = Object.fromEntries(
      classNames.map((className) => {
        const measureKey = getCardMeasureKey(getLayoutMeasureType(className), className);
        const naturalHeight = cardNaturalHeightByKey[measureKey];
        // A long card grows by the strip that names its selected values. Columns are planned as if
        // it had not, so that selecting a value never moves a card to another column.
        const stripHeight = cardSelectedStripHeightByKey[measureKey] || 0;
        return [className, naturalHeight > stripHeight ? naturalHeight - stripHeight : naturalHeight];
      })
    );
    const rowCountByClass = Object.fromEntries(
      classNames.map((className) => {
        const classChartData = classChartDataByClass[className];
        return [className, Array.isArray(classChartData) ? classChartData.length : 0];
      })
    );
    // Per-card uncapped natural content height observed in the DOM. When the
    // measurement isn't available yet (first render), this is omitted and the
    // layout falls back to the row-count estimate. Once measured, it's the
    // authoritative ceiling on slack stretch — a card never grows past it.
    const desiredCardHeightByClass = Object.fromEntries(
      classNames.map((className) => [
        className,
        Math.max(
          0,
          (cardDesiredHeightByKey[getCardMeasureKey(getLayoutMeasureType(className), className)] || 0) -
            (cardSelectedStripHeightByKey[getCardMeasureKey(getLayoutMeasureType(className), className)] || 0)
        ),
      ])
    );

    const sectionLayout = buildFilterSectionLayout({
      classNames,
      rowCountByClass,
      measuredCardHeightByClass,
      desiredCardHeightByClass,
      // Use the same gap for layout math and rendering. A larger invisible
      // "natural" gap used to distort section-height estimates in standard
      // density even though Masonry rendered only FILTER_PANEL_SPACING_PX.
      naturalGapPx: FILTER_PANEL_SPACING_PX,
      maxColumns: resolvedSectionMaxColumns,
      categoryMaxHeight: sectionHeightCap,
      cardBottomMargin: CARD_BOTTOM_MARGIN,
      rowHeightEstimate: ROW_HEIGHT_ESTIMATE,
      cardOverheadEstimate: CARD_OVERHEAD_ESTIMATE,
      stackableCardMaxHeight: FILTER_CARD_MAX_HEIGHT_PX,
      allowNonContiguousPacking: isCompactPlusDensity,
      slackDistributionMode,
      // Attribute sections render in a Masonry. In Standard density, tell the
      // planner how many columns it will use so a long card can grow into free
      // space in its own column (see packColumnsInOrder). The default
      // per-card layout hands every card to the Masonry individually, which is
      // exactly why the planner otherwise never sees the real columns.
      masonryColumnCount:
        planMasonryColumns && !isCompactPlusDensity ? resolvedLayoutColumnCap : 0,
      // Measured row heights, so free space is handed out in whole rows.
      rowQuantumByClass: Object.fromEntries(
        classNames.map((className) => [
          className,
          cardRowMetricsByKey[getCardMeasureKey(getLayoutMeasureType(className), className)]?.rowHeight || 0,
        ])
      ),
      // Cards with 25+ rows claim their own column in any density.
      // A 25+ row list is "a browseable lane" regardless of density mode — the
      // ergonomic argument doesn't depend on whether layout uses LPT or DP.
      // (filterLayout.js forces the LPT path when oversized cards exist so the
      // dedicated-column reservation can fire even in non-compact-plus modes.)
      oversizedRowThreshold: OVERSIZED_ROW_THRESHOLD,
    });
    const { scrollableCardStretchByClass } = sectionLayout;
    // If any card in this section is "oversized" (more rows than threshold),
    // honour the LPT-produced columnGroups (which dedicate columns to those
    // cards) instead of the per-card-column fallback that throws columnGroups
    // away. Renderers consume `useColumnWrappers` to switch from individual
    // cards in Masonry to column-wrapper Boxes (the compact-plus rendering
    // shape) — that's the only way Masonry will respect our column reservation.
    const hasOversizedCards = classNames.some(
      (className) => (Number(rowCountByClass[className]) || 0) > OVERSIZED_ROW_THRESHOLD
    );
    // A section whose real columns were planned renders those columns as
    // wrappers, one per Masonry column, so the plan is what appears on screen.
    const useColumnWrappers =
      isCompactPlusDensity || hasOversizedCards || Boolean(sectionLayout.plansMasonryColumns);

    if (useColumnWrappers) {
      return {
        ...sectionLayout,
        sectionHeightCap,
        useColumnWrappers,
        // In compact-plus, supply stretch targets for scrollable cards so they
        // fill column slack up to the section cap. cardMarginBottomByClass is
        // cleared because Masonry handles column spacing via flex gap.
        // The measurement hook skips re-measuring cards that carry
        // data-card-height-override, so natural heights are preserved and the
        // layout converges within 2 passes.
        // Standard density stretches too (whenever the section renders in
        // column wrappers): a long card next to free space in its own column
        // grows into it, up to its natural content height, instead of
        // scrolling with empty room beneath a sibling. Compact+ additionally
        // clears the per-card margins because it spaces columns with flex gap.
        cardHeightOverrideByClass: scrollableCardStretchByClass,
        ...(isCompactPlusDensity ? { cardMarginBottomByClass: {} } : {}),
      };
    }

    const perCardColumnGroups = classNames.map((className) => [className]);
    const perCardMarginBottomByClass = Object.fromEntries(classNames.map((className) => [className, 0]));
    const maxPerCardHeight = classNames.reduce((maxHeight, className) => {
      const resolvedCardHeight = Number(sectionLayout.resolvedCardHeightByClass?.[className]) || 0;
      return Math.max(maxHeight, resolvedCardHeight);
    }, 0);
    const perCardSectionHeight = classNames.length
      ? Math.min(sectionHeightCap, maxPerCardHeight + CARD_BOTTOM_MARGIN)
      : 0;

    return {
      ...sectionLayout,
      columnGroups: perCardColumnGroups,
      cardHeightOverrideByClass: {},
      cardMarginBottomByClass: perCardMarginBottomByClass,
      sectionHeight: perCardSectionHeight,
      sectionHeightCap,
      useColumnWrappers: false,
    };
  };
  const getFilterGridSx = (sectionHeightCap = FILTER_SECTION_HEIGHT_CAP_PX) => ({
    "--filter-section-height": toSectionHeightPx(0, sectionHeightCap),
    "--filter-section-height-cap": `${resolveSectionHeightCapPx(sectionHeightCap)}px`,
    "--filter-card-chart-height-cap": `${resolveCardChartHeightCapPx(sectionHeightCap)}px`,
    m: 0,
    // MUI Masonry ends one and a half gaps below its last card: that card's own margin plus a gap
    // it adds. Taking both back ends the grid at the card, so whatever follows sets its own gap.
    mb: `-${FILTER_PANEL_SPACING_PX * 1.5}px`,
    width: "auto",
    maxWidth: "none",
    alignContent: "flex-start",
    "& > .filter-section-column": {
      display: "block",
      minWidth: 0,
      breakInside: "avoid",
      pageBreakInside: "avoid",
      WebkitColumnBreakInside: "avoid",
      boxSizing: "border-box",
    },
  });
  const getFilterGridColumnCount = (filterCount, filterSetId = "") => {
    const normalizedFilterCount = Math.max(1, Number(filterCount) || 1);
    const sectionColumnCaps = getFilterSetCardColumnsByBreakpoint(filterSetId, normalizedFilterCount, {
      isSmUp,
      isMdUp,
      isLgUp,
      isXlUp,
    });
    const breakpointCap =
      !isCompactPlusDensity
        ? sectionColumnCaps
        : Math.min(sectionColumnCaps, Math.max(1, Number(resolvedSectionColumnCap) || 1));
    return capCardColumnsByWidth(breakpointCap);
  };
  const getFilterSectionColumnSx = (span = null) => {
    void span;
    return {
      minWidth: 0,
    };
  };
  const getCardSx = (cardIndex = 0) => {
    void cardIndex;
    const base = {
      width: "100%",
      display: "inline-block",
      verticalAlign: "top",
      breakInside: "avoid",
      mb: 0,
      position: "relative",
      overflow: "hidden",
      boxSizing: "border-box",
      transition: "background-color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, opacity 0.2s ease",
    };
    if (custom.cardBeforePseudo === "vapor-glass") {
      base["&::before"] = {
        content: '""',
        position: "absolute",
        top: 0,
        left: 16,
        right: 16,
        height: "1px",
        background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent)",
        borderRadius: "16px 16px 0 0",
        pointerEvents: "none",
      };
    }
    // cardIndex is intentionally ignored; the style depends only on the theme,
    // so a single cache key yields one shared stable reference across all cards.
    return stabilizeStyle("cardsx", base);
  };
  const getFilterSetLaneSx = (kind = "attributes") => {
    const laneColor =
      kind === "omop"
        ? activeTheme.palette.primary.main
        : activeTheme.palette.secondary?.main || activeTheme.palette.primary.main;
    const laneTintOpacity = activeTheme.palette.mode === "dark" ? 0.05 : 0.025;
    const laneRuleOpacity = activeTheme.palette.mode === "dark" ? 0.62 : 0.44;

    return {
      minWidth: 0,
      position: "relative",
      pl: isCompactDensity ? 0.75 : 1,
      pr: isCompactDensity ? 0.25 : 0.5,
      py: isCompactDensity ? 0.25 : 0.5,
      borderLeft: "2px solid",
      borderLeftColor: alpha(laneColor, laneRuleOpacity),
      background: `linear-gradient(90deg, ${alpha(laneColor, laneTintOpacity)} 0, ${alpha(laneColor, 0)} 40px)`,
      breakInside: "avoid",
      pageBreakInside: "avoid",
      WebkitColumnBreakInside: "avoid",
      boxSizing: "border-box",
      "& .filter-set > .filter-set-header": {
        minHeight: isCompactDensity ? 18 : 22,
        mb: isCompactDensity ? 0.25 : 0.5,
      },
      "& .filter-set-header > h2": {
        lineHeight: 1.15,
        mb: 0,
        color: "text.secondary",
      },
      "& .filter-card-open-button": {
        borderColor: alpha(laneColor, activeTheme.palette.mode === "dark" ? 0.38 : 0.28),
      },
    };
  };
  const fontScaleIndex = findClosestFontScaleIndex(fontScale);
  const canDecreaseFontScale = fontScaleIndex > 0;
  const canIncreaseFontScale = fontScaleIndex < FONT_SCALE_OPTIONS.length - 1;
  const fontScalePercentLabel = `${Math.round(fontScale * 100)}%`;
  const getToggleButtonSx = (isActive) => (theme) => ({
    height: 32,
    width: 32,
    border: "1px solid",
    borderColor: isActive ? theme.palette.primary.main : theme.palette.divider,
    borderRadius: 1,
    color: isActive ? theme.palette.primary.main : custom.iconDefault || theme.palette.text.secondary,
    backgroundColor: isActive ? alpha(theme.palette.primary.main, 0.15) : theme.palette.background.paper,
    "&:hover": {
      backgroundColor: isActive
        ? alpha(theme.palette.primary.main, 0.24)
        : custom.iconHoverBg || theme.palette.action.hover,
    },
  });
  const getSelectedValueCount = (filter) => {
    const filterType = String(filter.type || "").toLowerCase();
    const selectedByClass =
      filterType === "concepts"
        ? selectedConceptValuesByClass
        : filterType === "omop"
          ? selectedOmopValuesByClass
          : selectedAttributeValuesByClass;
    return selectedByClass[filter.key]?.length || 0;
  };
  const getSectionContentId = (sectionId) => `filter-section-content-${sectionId}`;
  const countSelectedValues = (filters) => filters.reduce((sum, filter) => sum + getSelectedValueCount(filter), 0);
  const renderSectionHeader = (filterSet, allFilters) => (
    <FilterSectionHeader
      sectionId={filterSet.id}
      label={filterSet.label}
      contentId={getSectionContentId(filterSet.id)}
      isCollapsed={collapsedSectionIds.has(filterSet.id)}
      onToggle={handleSectionToggle}
      cardCount={allFilters.length}
      selectedCount={countSelectedValues(allFilters)}
    />
  );
  // Helper: render the inner attribute cards (the children of the
  // .filter-section-grid Box) for a given attribute filter-set. Used both by
  // renderAttributeFilterSet (which wraps these in a Box with its own
  // header) and by the omop renderer when injecting cohort-overview attribute
  // filters inline into a sibling omop section's grid.
  // The rows an attribute or concept filter card charts.
  const getAttributeFilterChartData = (filter) => {
    const className = filter.key;
    if (String(filter.type || "attributes").toLowerCase() === "concepts") {
      const classData = conceptDisplayChartDataByClass[className] || [];
      return conceptChartDataWithIncludedByClass[className] || classData;
    }
    const classData = attributeDisplayChartDataByClass[className] || [];
    return attributeChartDataWithIncludedByClass[className] || classData;
  };
  const renderAttributeFilterCards = (filterSet, keyPrefix, options = {}) => {
    const {
      sectionHeightCap: overrideSectionHeightCap,
      planMasonryColumns = true,
      // Sizing from a section-wide plan (see renderOmopFilterSet), which covers
      // these cards together with the section's other cards. When given, this
      // set's own layout is ignored and its cards come back one per class, in
      // order, for the caller to place in the planned columns.
      layoutOverride = null,
    } = options;
    const renderedFilters = filterSet.filters;
    const classChartDataByClass = {};
    renderedFilters.forEach((filter) => {
      classChartDataByClass[filter.key] = getAttributeFilterChartData(filter);
    });
    const layoutColumnCap = getFilterGridColumnCount(renderedFilters.length, filterSet.id);
    const ownLayout = buildSectionLayout("attributes", renderedFilters, classChartDataByClass, {
      maxColumns: layoutColumnCap,
      planMasonryColumns: layoutOverride ? false : planMasonryColumns,
    });
    const columnGroups = ownLayout.columnGroups;
    const measuredCardHeightByClass =
      layoutOverride?.measuredCardHeightByClass ?? ownLayout.measuredCardHeightByClass;
    const cardHeightOverrideByClass =
      layoutOverride?.cardHeightOverrideByClass ?? ownLayout.cardHeightOverrideByClass;
    const cardMarginBottomByClass =
      layoutOverride?.cardMarginBottomByClass ?? ownLayout.cardMarginBottomByClass;
    const computedSectionHeightCap = ownLayout.sectionHeightCap;
    // Two separate questions: does this call return planned column wrappers
    // (never, when the caller places the cards), and may a long card grow into
    // free space (yes whenever its columns were planned, by this set or by the
    // section-wide plan that supplied the override).
    const useColumnWrappers = layoutOverride ? false : ownLayout.useColumnWrappers;
    const stretchIntoSlack = layoutOverride
      ? Boolean(layoutOverride.stretchIntoSlack)
      : ownLayout.useColumnWrappers;
    const sectionHeightCap = overrideSectionHeightCap ?? computedSectionHeightCap;
    const filterByClassName = Object.fromEntries(renderedFilters.map((filter) => [filter.key, filter]));
    const orderedClassNames = renderedFilters.map((filter) => filter.key);

    const renderAttributeCard = (className, classIndex) => {
      const filter = filterByClassName[className];
      if (!filter) {
        return null;
      }
      const filterType = String(filter.type || "attributes").toLowerCase();
      const isConcept = filterType === "concepts";
      const classError = isConcept
        ? conceptData.errorsByClass[className] || ""
        : attributeData.errorsByClass[className] || "";
      const classChartData = classChartDataByClass[className] || [];
      const classDisplayName = filter.displayName || getFilterDisplayName(filterType, className);
      const selectedValuesForClass = isConcept
        ? selectedConceptValuesByClass[className] || EMPTY_SELECTION
        : selectedAttributeValuesByClass[className] || EMPTY_SELECTION;
      const onSelectionChangeForClass = handleSelectionChange(
        isConcept ? setSelectedConceptValuesByClass : setSelectedAttributeValuesByClass,
        className
      );
      const sortMode = isConcept
        ? conceptSortModeByClass[className] || defaultSortMode
        : attributeSortModeByClass[className] || defaultSortMode;
      const customSortOrder = getCustomSortOrderForDensity(filterType, className);
      const classChartDataForRender = getChartDataForDensity(classChartData, filterType, className);
      const selectedCount = selectedValuesForClass.length;
      const cardHeightOverride = cardHeightOverrideByClass[className];
      const measuredCardHeight = Number(measuredCardHeightByClass[className]) || 0;
      const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
      const configuredCardHeightCapPx = getFilterMaxHeightPx("attributes", className);
      const rowMetrics = cardRowMetricsByKey[getCardMeasureKey(filterType, className)];
      const selectedStripHeightPx = cardSelectedStripHeightByKey[getCardMeasureKey(filterType, className)] || 0;
      const unselectedCardHeightCapPx = Math.min(
        getCardMaxHeightPx(rowMetrics),
        configuredCardHeightCapPx == null
          ? resolvedSectionHeightCapPx
          : Math.min(resolvedSectionHeightCapPx, configuredCardHeightCapPx)
      );
      const rawCardHeightOverride =
        Number(cardHeightOverride) > 0 ? Number(cardHeightOverride) + selectedStripHeightPx : 0;
      const cardMarginBottom = Math.max(0, Number(cardMarginBottomByClass[className]) || 0);
      const rowCount = classChartData.length;
      const estimatedCardHeight = estimateCardHeight(
        rowCount,
        ROW_HEIGHT_ESTIMATE,
        CARD_OVERHEAD_ESTIMATE
      );
      const desiredCardHeight = Math.max(
        0,
        Number(
          cardDesiredHeightByKey[
            getCardMeasureKey(filterType, className)
          ]
        ) || estimatedCardHeight
      );
      // Long cards end on a whole row, so the last visible row is never cut in
      // half and "there is more below" is obvious. Metrics are measured from
      // the DOM, so this holds at any font scale; until they exist the sizes
      // are left as computed.
      // The strip that names the selected values is added on top, so the list keeps its rows.
      const baseCardHeightCapPx = unselectedCardHeightCapPx + selectedStripHeightPx;
      const resolvedCardHeightCapPx =
        desiredCardHeight > baseCardHeightCapPx + 0.5
          ? Math.min(
              baseCardHeightCapPx,
              snapCardHeightToWholeRows(unselectedCardHeightCapPx, rowMetrics) + selectedStripHeightPx
            )
          : baseCardHeightCapPx;
      // A stretched card showing all of its rows is left alone; otherwise it
      // stops at the last whole row that fits in the room it was given.
      const shouldStretchScrollableCard =
        stretchIntoSlack &&
        desiredCardHeight > resolvedCardHeightCapPx + 0.5;
      // A card stretched into free space fills it exactly, so its bottom lines
      // up with the tallest column; the planner already bounds it by the card's
      // own content. Its rows are drawn a little taller or shorter to end on a
      // whole one (see computeListRowLayout). Unstretched cards are sized to
      // whole rows instead.
      const requestedCardHeightOverride =
        rawCardHeightOverride > 0 && shouldStretchScrollableCard
          ? Math.max(resolvedCardHeightCapPx, rawCardHeightOverride)
          : rawCardHeightOverride > 0 && rawCardHeightOverride < desiredCardHeight - 1
          ? Math.max(
              resolvedCardHeightCapPx,
              snapCardHeightToWholeRows(rawCardHeightOverride - selectedStripHeightPx, rowMetrics) +
                selectedStripHeightPx
            )
          : rawCardHeightOverride;
      // Stretched cards grow to natural desired height — see renderOmopFilterCard
      // for the equivalent reasoning. Pre-measurement (measuredCardHeight === 0)
      // we still gate via the measured>0 ternary below to avoid oscillation.
      // Math.min(resolvedSectionHeightCapPx, ...) wrapper deliberately removed:
      // oversized cards are permitted to exceed the section cap up to their
      // full natural content height (requestedCardHeightOverride is already
      // capped at the chart's intrinsic size by distributeSlack).
      const stretchedCardHeightCapPx = shouldStretchScrollableCard
        ? Math.max(resolvedCardHeightCapPx, measuredCardHeight > 0 ? requestedCardHeightOverride : 0)
        : resolvedCardHeightCapPx;
      const boundedCardHeightOverride = Math.min(stretchedCardHeightCapPx, requestedCardHeightOverride);
      const canApplyCardHeightOverride = boundedCardHeightOverride > 0 && measuredCardHeight > 0;
      const shouldApplyCardHeightOverride =
        canApplyCardHeightOverride && (!stretchIntoSlack || shouldStretchScrollableCard);
      const packedSpan = resolvePackedGridSpan({
        displayName: classDisplayName,
        rowCount,
      });
      const cardOuterStyle = stabilizeStyle(`outer:${filterType}:${className}`, {
        "--filter-section-height-cap": `${stretchedCardHeightCapPx}px`,
        "--filter-card-chart-height-cap": `${resolveCardChartHeightCapPx(stretchedCardHeightCapPx)}px`,
        maxHeight: `${stretchedCardHeightCapPx}px`,
        ...(shouldStretchScrollableCard
          ? { minHeight: `${Math.round(stretchedCardHeightCapPx)}px` }
          : shouldApplyCardHeightOverride
          ? { minHeight: `${Math.round(boundedCardHeightOverride)}px` }
          : {}),
        // Explicit height (not just min/max) is required so that children using
        // height:100% can resolve against a definite size and fill the card.
        ...(shouldApplyCardHeightOverride
          ? { height: `${Math.round(boundedCardHeightOverride)}px` }
          : {}),
      });

      return (
        <Box
          key={`${keyPrefix}:${filterSet.id}:${className}`}
          className="filter-section-column"
          sx={getFilterSectionColumnSx(packedSpan)}
        >
          <FilterSectionCard
            classNameKey={className}
            classDisplayName={classDisplayName}
            sectionLabel={filterSet.label}
            classError={classError}
            sortMode={sortMode}
            density={isCompactDensity ? "compact" : "standard"}
            data={classChartDataForRender}
            selectedValues={selectedValuesForClass}
            selectedCount={selectedCount}
            onSelectionChange={onSelectionChangeForClass}
            onRowToggleExpand={isConcept ? undefined : handleAttributeParentExpansionChange(className)}
            fontScale={fontScale}
            customSortOrder={customSortOrder}
            inlinePatientIdsThreshold={INLINE_PATIENT_IDS_THRESHOLD}
            showBarBehindDots={showBarBehindDots}
            barLengthMode={barLengthMode}
            barLengthTotal={totalPatientCount}
            patientCount={totalPatientCount}
            patientsWithValue={patientsWithValueByCard[getCardKey(filterType, className)]}
            getPatientSummary={getPatientSummary}
            onOpenPatientDocumentView={handleOpenPatientTab}
            onOpenFilterModal={handleOpenFilterModal}
            filterType={filterType}
            combinesSources={Boolean(mergedSourcesByCardKey[getFilterClassKey(filterType, className)])}
            measureRef={setCardMeasureRef(filterType, className)}
            cardOuterStyle={cardOuterStyle}
            cardMarginBottom={cardMarginBottom}
            cardHeightCapPx={stretchedCardHeightCapPx}
            cardNaturalCapPx={resolvedCardHeightCapPx}
            cardHeightOverride={shouldApplyCardHeightOverride ? Math.round(boundedCardHeightOverride) : undefined}
            cardSx={getCardSx(classIndex)}
            contentAreaSx={getCardContentAreaSx(sectionHeightCap, {
              fillHeight: shouldApplyCardHeightOverride,
              growthPx: selectedStripHeightPx,
            })}
            isCompactDensity={isCompactDensity}
          />
        </Box>
      );
    };

    const renderedCardsByClassName = new Map(
      orderedClassNames.map((className, classIndex) => [className, renderAttributeCard(className, classIndex)])
    );

    if (useColumnWrappers) {
      return columnGroups.map((group, groupIndex) => (
        <Box
          key={`${keyPrefix}:${filterSet.id}:compact-plus-column-${groupIndex}`}
          className="filter-section-column filter-section-column-group"
          data-compact-plus-column="true"
          sx={{
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            // Explicit marginBottom on every child except the last works more
            // reliably than flex `gap` here because Paper carries
            // display:inline-block (see getCardSx). Flex `gap` between
            // inline-block flex items renders inconsistently across browsers,
            // which is what was making gaps "not always show up." A direct
            // margin sidesteps that. Wrapper Boxes (for attribute cards) and
            // bare Papers (for OMOP cards) are both covered by `& > *`.
            "& > *:not(:last-child)": {
              marginBottom: `${FILTER_PANEL_SPACING_PX}px`,
            },
          }}
        >
          {group.map((className) => renderedCardsByClassName.get(className))}
        </Box>
      ));
    }

    return orderedClassNames.map((className) => renderedCardsByClassName.get(className));
  };

  // About how tall a section the user folded is when open, so that balancing the columns does not
  // treat it as a bare heading and stack every folded section in one column. Undefined for an open
  // section, and for one that is folded by default (its usual height is the heading).
  const estimateUnfoldedSectionHeight = (setId, filters) => {
    const section = collapsibleSections.find(({ id }) => id === setId);
    if (!section || section.defaultCollapsed || !collapsedSectionIds.has(setId)) {
      return undefined;
    }
    const cardHeights = filters.map((filter) => {
      const chartData =
        String(filter.type || "").toLowerCase() === "omop"
          ? chartDataByClass[filter.key]
          : getAttributeFilterChartData(filter);
      return (
        Math.min(
          FILTER_CARD_MAX_HEIGHT_PX,
          estimateCardHeight(chartData?.length || 0, ROW_HEIGHT_ESTIMATE, CARD_OVERHEAD_ESTIMATE)
        ) + FILTER_PANEL_SPACING_PX
      );
    });
    const totalHeight = cardHeights.reduce((sum, height) => sum + height, 0);
    const columnCount = Math.max(1, getFilterGridColumnCount(cardHeights.length, setId));
    return Math.round(Math.max(totalHeight / columnCount, ...cardHeights));
  };
  // The grid of a set's attribute and concept cards.
  const renderAttributeGrid = (filterSet, keyPrefix, contentId) => {
    const { filters } = filterSet;
    const classChartDataByClass = Object.fromEntries(
      filters.map((filter) => [filter.key, getAttributeFilterChartData(filter)])
    );
    const gridColumns = getFilterGridColumnCount(filters.length, filterSet.id);
    const { sectionHeight, sectionHeightCap } = buildSectionLayout(
      "attributes",
      filters,
      classChartDataByClass,
      { maxColumns: gridColumns }
    );
    return (
      <Box sx={{ ...getFilterSetSx(sectionHeight, sectionHeightCap), minWidth: 0 }}>
        <Masonry
          id={contentId}
          className="filter-section-grid"
          data-column-cap={JSON.stringify(gridColumns)}
          data-section-height-cap={sectionHeightCap}
          columns={gridColumns}
          spacing={FILTER_PANEL_SPACING_UNITS}
          defaultColumns={gridColumns}
          defaultSpacing={FILTER_PANEL_SPACING_UNITS}
          defaultHeight={toMasonryDefaultHeight(sectionHeight)}
          sx={getFilterGridSx(sectionHeightCap)}
        >
          {renderAttributeFilterCards(filterSet, keyPrefix, { sectionHeightCap })}
        </Masonry>
      </Box>
    );
  };
  const renderOmopFilterSet = (
    filterSet,
    keyPrefix = "omop",
    { inlineAttributeFilterSets = [] } = {}
  ) => {
    const sectionHeader = renderSectionHeader(filterSet, [
      ...filterSet.filters,
      ...inlineAttributeFilterSets.flatMap((set) => set.filters || []),
    ]);
    if (collapsedSectionIds.has(filterSet.id)) {
      return (
        <Box
          key={`${keyPrefix}:${filterSet.id}`}
          className="filter-set"
          data-collapsed="true"
          sx={{ minWidth: 0 }}
        >
          {sectionHeader}
        </Box>
      );
    }
    const renderedFilters = filterSet.filters;
    const classChartDataByClass = {};
    renderedFilters.forEach((filter) => {
      const className = filter.key;
      const isAgeAtDxClass = normalizeClassName(className) === AGE_AT_DX_CLASS;
      const classData =
        isAgeAtDxClass && ageAtDxSelectionMode === AGE_SELECTION_MODE.DECILE
          ? ageAtDxDecileChartData
          : chartDataByClass[className] || [];
      classChartDataByClass[className] = omopChartDataWithIncludedByClass[className] || classData;
    });
    // Attribute cards injected into this section share its Masonry with the OMOP
    // cards, so in Standard density the layout is planned over all of them
    // together: a long card can only grow into free space in its column if the
    // plan knows which cards are in that column. (Compact+ keeps planning the
    // OMOP cards alone.)
    const injectedFilters = inlineAttributeFilterSets.flatMap((set) => set.filters || []);
    const plansInjectedCards = !isCompactPlusDensity && injectedFilters.length > 0;
    const filtersForLayout = plansInjectedCards ? [...renderedFilters, ...injectedFilters] : renderedFilters;
    const chartDataForLayout = { ...classChartDataByClass };
    if (plansInjectedCards) {
      injectedFilters.forEach((filter) => {
        chartDataForLayout[filter.key] = getAttributeFilterChartData(filter);
      });
    }
    const omopLayoutColumnCap = getFilterGridColumnCount(filtersForLayout.length, filterSet.id);
    const {
      columnGroups,
      measuredCardHeightByClass,
      cardHeightOverrideByClass,
      cardMarginBottomByClass,
      sectionHeight,
      sectionHeightCap,
      useColumnWrappers,
    } = buildSectionLayout("omop", filtersForLayout, chartDataForLayout, {
      maxColumns: omopLayoutColumnCap,
    });
    const filterByClassName = Object.fromEntries(renderedFilters.map((filter) => [filter.key, filter]));
    const orderedClassNames = renderedFilters.map((filter) => filter.key);
    const injectedAttributeCardCount = inlineAttributeFilterSets.reduce(
      (sum, attributeFilterSet) => sum + (attributeFilterSet.filters?.length || 0),
      0
    );
    const omopGridItemCount = Math.max(1, renderedFilters.length);
    const compactPlusOmopGridItemCount = useColumnWrappers ? Math.max(1, columnGroups.length) : omopGridItemCount;
    // Planned columns already contain the injected cards; otherwise each is its
    // own item in the Masonry.
    const totalGridItemCount = Math.max(
      1,
      compactPlusOmopGridItemCount + (useColumnWrappers && plansInjectedCards ? 0 : injectedAttributeCardCount)
    );

    const renderOmopFilterCard = (className, classIndex, cardKeyPrefix = "") => {
      const filter = filterByClassName[className];
      if (!filter) {
        return null;
      }
      const classError = omopData.errorsByClass[className] || "";
      const classChartData = classChartDataByClass[className] || [];
      const classDisplayName = filter.displayName || getFilterDisplayName("omop", className);
      const selectedValuesForClass = selectedOmopValuesByClass[className] || EMPTY_SELECTION;
      const onSelectionChangeForClass = handleSelectionChange(setSelectedOmopValuesByClass, className);
      const sortMode = omopSortModeByClass[className] || defaultSortMode;
      const customSortOrder = getCustomSortOrderForDensity("omop", className);
      const classChartDataForRender = getChartDataForDensity(classChartData, "omop", className);
      const selectedCount = selectedValuesForClass.length;
      const cardHeightOverride = cardHeightOverrideByClass[className];
      const measuredCardHeight = Number(measuredCardHeightByClass[className]) || 0;
      const resolvedSectionHeightCapPx = resolveSectionHeightCapPx(sectionHeightCap);
      const configuredCardHeightCapPx = getFilterMaxHeightPx("omop", className);
      const rowMetrics = cardRowMetricsByKey[getCardMeasureKey("omop", className)];
      const selectedStripHeightPx = cardSelectedStripHeightByKey[getCardMeasureKey("omop", className)] || 0;
      const unselectedCardHeightCapPx = Math.min(
        getCardMaxHeightPx(rowMetrics),
        configuredCardHeightCapPx == null
          ? resolvedSectionHeightCapPx
          : Math.min(resolvedSectionHeightCapPx, configuredCardHeightCapPx)
      );
      const rawCardHeightOverride =
        Number(cardHeightOverride) > 0 ? Number(cardHeightOverride) + selectedStripHeightPx : 0;
      const cardMarginBottom = Math.max(0, Number(cardMarginBottomByClass[className]) || 0);
      const rowCount = classChartData.length;
      const estimatedCardHeight = estimateCardHeight(
        rowCount,
        ROW_HEIGHT_ESTIMATE,
        CARD_OVERHEAD_ESTIMATE
      );
      const desiredCardHeight = Math.max(
        0,
        Number(
          cardDesiredHeightByKey[getCardMeasureKey("omop", className)]
        ) || estimatedCardHeight
      );
      // Long cards end on a whole row, so the last visible row is never cut in
      // half and "there is more below" is obvious. Metrics are measured from
      // the DOM, so this holds at any font scale; until they exist the sizes
      // are left as computed.
      // The strip that names the selected values is added on top, so the list keeps its rows.
      const baseCardHeightCapPx = unselectedCardHeightCapPx + selectedStripHeightPx;
      const resolvedCardHeightCapPx =
        desiredCardHeight > baseCardHeightCapPx + 0.5
          ? Math.min(
              baseCardHeightCapPx,
              snapCardHeightToWholeRows(unselectedCardHeightCapPx, rowMetrics) + selectedStripHeightPx
            )
          : baseCardHeightCapPx;
      // A stretched card showing all of its rows is left alone; otherwise it
      // stops at the last whole row that fits in the room it was given.
      const shouldStretchScrollableCard =
        useColumnWrappers &&
        desiredCardHeight > resolvedCardHeightCapPx + 0.5;
      // A card stretched into free space fills it exactly, so its bottom lines
      // up with the tallest column; the planner already bounds it by the card's
      // own content. Its rows are drawn a little taller or shorter to end on a
      // whole one (see computeListRowLayout). Unstretched cards are sized to
      // whole rows instead.
      const requestedCardHeightOverride =
        rawCardHeightOverride > 0 && shouldStretchScrollableCard
          ? Math.max(resolvedCardHeightCapPx, rawCardHeightOverride)
          : rawCardHeightOverride > 0 && rawCardHeightOverride < desiredCardHeight - 1
          ? Math.max(
              resolvedCardHeightCapPx,
              snapCardHeightToWholeRows(rawCardHeightOverride - selectedStripHeightPx, rowMetrics) +
                selectedStripHeightPx
            )
          : rawCardHeightOverride;
      // Stretched cards grow to their natural desired height (requestedCardHeightOverride
      // is already capped at the chart's natural content height by distributeSlack).
      // Deliberately no longer bound by resolvedSectionHeightCapPx — oversized
      // cards have permission to expand the section to fit their full content
      // so users don't have to scroll inside the card to see the last few rows.
      const stretchedCardHeightCapPx = shouldStretchScrollableCard
        ? Math.max(resolvedCardHeightCapPx, measuredCardHeight > 0 ? requestedCardHeightOverride : 0)
        : resolvedCardHeightCapPx;
      const boundedCardHeightOverride = Math.min(stretchedCardHeightCapPx, requestedCardHeightOverride);
      const canApplyCardHeightOverride = boundedCardHeightOverride > 0 && measuredCardHeight > 0;
      const shouldApplyCardHeightOverride =
        canApplyCardHeightOverride && (!useColumnWrappers || shouldStretchScrollableCard);
      const cardOuterStyle = stabilizeStyle(`outer:omop:${className}`, {
        "--filter-section-height-cap": `${stretchedCardHeightCapPx}px`,
        "--filter-card-chart-height-cap": `${resolveCardChartHeightCapPx(stretchedCardHeightCapPx)}px`,
        maxHeight: `${stretchedCardHeightCapPx}px`,
        ...(shouldStretchScrollableCard
          ? { minHeight: `${Math.round(stretchedCardHeightCapPx)}px` }
          : shouldApplyCardHeightOverride
          ? { minHeight: `${Math.round(boundedCardHeightOverride)}px` }
          : {}),
        ...(shouldApplyCardHeightOverride
          ? { height: `${Math.round(boundedCardHeightOverride)}px` }
          : {}),
      });
      return (
        <FilterSectionCard
          key={`${cardKeyPrefix}${keyPrefix}:${filterSet.id}:${className}`}
          classNameKey={className}
          classDisplayName={classDisplayName}
          sectionLabel={filterSet.label}
          classError={classError}
          sortMode={sortMode}
          density={isCompactDensity ? "compact" : "standard"}
          data={classChartDataForRender}
          selectedValues={selectedValuesForClass}
          selectedCount={selectedCount}
          onSelectionChange={onSelectionChangeForClass}
          fontScale={fontScale}
          customSortOrder={customSortOrder}
          inlinePatientIdsThreshold={INLINE_PATIENT_IDS_THRESHOLD}
          showBarBehindDots={showBarBehindDots}
          barLengthMode={barLengthMode}
          barLengthTotal={totalPatientCount}
          patientCount={totalPatientCount}
          patientsWithValue={patientsWithValueByCard[getCardKey("omop", className)]}
          getPatientSummary={getPatientSummary}
          onOpenPatientDocumentView={handleOpenPatientTab}
          onOpenFilterModal={handleOpenFilterModal}
          filterType="omop"
          combinesSources={className === CANCER_CLASS && isCancerCardMerged}
          headerControl={className === CANCER_CLASS ? cancerSourceControl : null}
          labelColumnMaxShare={
            className === CANCER_CLASS && isCancerCardMerged ? CANCER_LABEL_COLUMN_MAX_SHARE : undefined
          }
          measureRef={setCardMeasureRef("omop", className)}
          cardOuterStyle={cardOuterStyle}
          cardMarginBottom={cardMarginBottom}
          cardHeightCapPx={stretchedCardHeightCapPx}
          cardNaturalCapPx={resolvedCardHeightCapPx}
          cardHeightOverride={shouldApplyCardHeightOverride ? Math.round(boundedCardHeightOverride) : undefined}
          cardSx={getCardSx(classIndex)}
          contentAreaSx={getCardContentAreaSx(sectionHeightCap, {
              fillHeight: shouldApplyCardHeightOverride,
              growthPx: selectedStripHeightPx,
            })}
          isCompactDensity={isCompactDensity}
        />
      );
    };

    // When column wrappers are active, prefer the number of column groups the
    // layout produced (one per dedicated/LPT column) over the breakpoint cap.
    // Otherwise oversized sections get squeezed into too few columns and the
    // dedicated-column rule visibly fails. We still take the max with the
    // breakpoint-derived count so sections with few items don't shrink.
    const baseOmopGridColumns = getFilterGridColumnCount(totalGridItemCount, filterSet.id);
    const omopGridColumns = useColumnWrappers
      ? Math.max(baseOmopGridColumns, columnGroups.length)
      : baseOmopGridColumns;
    const renderedOmopCardsByClassName = new Map(
      orderedClassNames.map((className, classIndex) => [className, renderOmopFilterCard(className, classIndex)])
    );
    // Injected attribute cards, sized by this section's plan and keyed by class,
    // ready to be placed in a planned column.
    const injectedCardsByClassName = new Map();
    const injectedElements = plansInjectedCards
      ? inlineAttributeFilterSets.map((attributeFilterSet) => ({
          filterSet: attributeFilterSet,
          elements: renderAttributeFilterCards(attributeFilterSet, `cohort-inline:${filterSet.id}`, {
            sectionHeightCap,
            planMasonryColumns: false,
            layoutOverride: {
              measuredCardHeightByClass,
              cardHeightOverrideByClass,
              cardMarginBottomByClass,
              stretchIntoSlack: useColumnWrappers,
            },
          }),
        }))
      : [];
    injectedElements.forEach(({ filterSet: attributeFilterSet, elements }) => {
      (attributeFilterSet.filters || []).forEach((filter, index) => {
        injectedCardsByClassName.set(filter.key, elements[index]);
      });
    });
    const compactPlusOmopColumns = useColumnWrappers
      ? columnGroups.map((group, groupIndex) => (
          <Box
            key={`${keyPrefix}:${filterSet.id}:compact-plus-column-${groupIndex}`}
            className="filter-section-column filter-section-column-group"
            data-compact-plus-column="true"
            sx={{
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              // Explicit marginBottom is more reliable than flex `gap` for
              // Paper children that carry display:inline-block.
              "& > *:not(:last-child)": {
                marginBottom: `${FILTER_PANEL_SPACING_PX}px`,
              },
            }}
          >
            {group.map(
              (className) =>
                renderedOmopCardsByClassName.get(className) ?? injectedCardsByClassName.get(className)
            )}
          </Box>
        ))
      : null;

    // A plain Box, as in renderAttributeFilterSet: the heading-to-cards gap
    // comes only from the .filter-set-header margin in getFilterSetLaneSx, so
    // every section's first row of cards lines up.
    return (
      <Box
        key={`${keyPrefix}:${filterSet.id}`}
        className="filter-set"
        data-section-height-cap={sectionHeightCap}
        sx={{
          ...getFilterSetSx(sectionHeight, sectionHeightCap),
          minWidth: 0,
        }}
      >
        {sectionHeader}
        <Masonry
          id={getSectionContentId(filterSet.id)}
          className="filter-section-grid"
          data-column-cap={JSON.stringify(omopGridColumns)}
          data-section-height-cap={sectionHeightCap}
          columns={omopGridColumns}
          spacing={FILTER_PANEL_SPACING_UNITS}
          defaultColumns={omopGridColumns}
          defaultSpacing={FILTER_PANEL_SPACING_UNITS}
          defaultHeight={toMasonryDefaultHeight(sectionHeight)}
          sx={getFilterGridSx(sectionHeightCap)}
        >
          {compactPlusOmopColumns ||
            orderedClassNames.map((className, classIndex) => {
              return (
                <Box
                  key={`${keyPrefix}:${filterSet.id}:${className}`}
                  className="filter-section-column"
                  sx={getFilterSectionColumnSx(1)}
                >
                  {renderOmopFilterCard(className, classIndex)}
                </Box>
              );
            })}
          {useColumnWrappers && plansInjectedCards
            ? null
            : plansInjectedCards
              ? injectedElements.flatMap(({ elements }) => elements)
              : inlineAttributeFilterSets.flatMap((attributeFilterSet) =>
                  renderAttributeFilterCards(attributeFilterSet, `cohort-inline:${filterSet.id}`, {
                    sectionHeightCap,
                    planMasonryColumns: false,
                  })
                )}
        </Masonry>
      </Box>
    );
  };

  const renderAttributeFilterSet = (filterSet, keyPrefix = "attributes") => {
    const sectionHeader = renderSectionHeader(filterSet, filterSet.filters);
    if (collapsedSectionIds.has(filterSet.id)) {
      return (
        <Box
          key={`${keyPrefix}:${filterSet.id}`}
          className="filter-set"
          data-collapsed="true"
          sx={{ minWidth: 0 }}
        >
          {sectionHeader}
        </Box>
      );
    }
    return (
      <Box
        key={`${keyPrefix}:${filterSet.id}`}
        className="filter-set"
        data-section-height-cap={resolveSectionHeightCapPx()}
        sx={{ minWidth: 0 }}
      >
        {sectionHeader}
        {renderAttributeGrid(filterSet, keyPrefix, getSectionContentId(filterSet.id))}
      </Box>
    );
  };

  return (
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />
      <GlobalStyles styles={DOCK_SCROLL_PADDING_STYLES} />
      <ReducedMotionStyles forced={reducedMotion} />
      <SkipLink targetId="filters-content">Skip to filters</SkipLink>
      <Box
        sx={{
          minHeight: "100vh",
          fontSize: fontScalePercentLabel,
          bgcolor: "background.default",
          background: custom.pageBgExtra
            ? `${custom.pageBgExtra}, ${activeTheme.palette.background.default}`
            : undefined,
          p: { xs: 2, md: 4 },
          transition: "background-color 0.2s ease",
        }}
      >
        <Box component="main" aria-labelledby="filters-page-title">
          <Stack spacing={2} sx={{ pb: patientGridDrawerBottomPadding, transition: "padding-bottom 0.2s ease" }}>
            <FiltersToolbar
              spacingUnits={FILTER_PANEL_SPACING_UNITS}
              totalPatientCount={totalPatientCount}
              selectedPatientCount={cohortSize}
              hasActiveFilters={hasSelections}
              isSelectedCountLoading={isCountLoading}
              fontScalePercentLabel={fontScalePercentLabel}
              canDecreaseFontScale={canDecreaseFontScale}
              canIncreaseFontScale={canIncreaseFontScale}
              onChangeFontScale={handleFontScaleChange}
              highContrast={highContrast}
              onToggleHighContrast={handleHighContrastToggle}
              reducedMotion={reducedMotion}
              onToggleReducedMotion={handleReducedMotionToggle}
              showBarBehindDots={showBarBehindDots}
              onToggleShowBarBehindDots={handleShowBarBehindDotsToggle}
              barLengthMode={barLengthMode}
              onToggleBarLengthMode={toggleBarLengthMode}
              defaultSortMode={defaultSortMode}
              onChangeDefaultSortMode={handleDefaultSortModeChange}
              isExampleCardOpen={isExampleCardOpen}
              onToggleExampleCard={toggleExampleCard}
              exampleCardId={EXAMPLE_CARD_ID}
              onResetAllFilters={handleResetAllFilters}
              canResetAllFilters={canResetAllFilters}
              filterPanelDensityMode={filterPanelDensityMode}
              onChangeFilterPanelDensityMode={handleFilterPanelDensityModeChange}
              isCompactPlusDensity={isCompactPlusDensity}
              stackGapPx={stackGapPx}
              onChangeStackGapPx={handleStackGapChange}
              slackDistributionMode={slackDistributionMode}
              onChangeSlackDistributionMode={handleSlackModeChange}
              themeKey={themeKey}
              onChangeTheme={handleThemeChange}
              getToggleButtonSx={getToggleButtonSx}
              themeEditorMenuValue={THEME_EDITOR_MENU_VALUE}
            />

            {shouldShowFilterLoadingState ? (
              <Box
                role="status"
                aria-live="polite"
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2.5,
                  width: "100%",
                  minHeight: "70vh",
                  textAlign: "center",
                }}
              >
                <CircularProgress
                  size={48}
                  thickness={4}
                  aria-hidden="true"
                />
                <Typography variant="body1" color="text.secondary" sx={{ fontWeight: 500 }}>
                  Loading filters…
                </Typography>
              </Box>
            ) : null}

            {rootError ? <Alert severity="error">{rootError}</Alert> : null}
            {attributeRootError ? <Alert severity="error">{attributeRootError}</Alert> : null}
            {conceptRootError ? <Alert severity="error">{conceptRootError}</Alert> : null}
            {hasNotDocumentedFailed ? <Alert severity="warning">{NOT_DOCUMENTED_FAILED_MESSAGE}</Alert> : null}

            {isExampleCardOpen && hasRevealedFilterSections ? (
              <ExampleCard id={EXAMPLE_CARD_ID} onClose={closeExampleCard} fontScale={fontScale} />
            ) : null}

            {/* Always-mounted width sensor: measuring the filter area while the
                loading indicator is up means the column count is already
                resolved when the sections mount, so they never reflow from a
                width-0 first paint into the measured layout. */}
            <Box
              ref={registerFilterArea}
              id="filters-content"
              tabIndex={-1}
              // The maximized drawer covers the filters, so they leave the Tab order until it
              // is back to its normal size. React 18 passes only the string form of `inert`.
              inert={isPatientGridDockVisible && isPatientGridDockMaximized ? "" : undefined}
              // flow-root keeps the columns' negative margin inside, and clip keeps their headroom
              // from making the page scroll further.
              sx={{ width: "100%", minWidth: 0, outline: "none", display: "flow-root", overflowY: "clip" }}
            >
            {canRenderFilterSections ? (
              filterSectionsForDisplay.length > 0 ? (
                <Masonry
                  ref={outerMasonryRef}
                  className="filter-set-layout-masonry"
                  columns={resolvedFilterSectionLayoutColumns}
                  spacing={FILTER_PANEL_SPACING_UNITS}
                  defaultColumns={resolvedFilterSectionLayoutColumns}
                  defaultSpacing={FILTER_PANEL_SPACING_UNITS}
                  defaultHeight={
                    Math.ceil(
                      filterSectionsForDisplay.length / Math.max(1, resolvedFilterSectionLayoutColumns)
                    ) * MASONRY_SECTION_LANE_DEFAULT_HEIGHT_PX
                  }
                  sequential
                  sx={{
                    m: 0,
                    width: "100%",
                    maxWidth: "100%",
                    // The columns wrap at this height, which is only measured again after a card has
                    // grown. The headroom keeps a growing card from pushing sections into a column
                    // off the side of the page meanwhile; the margin takes it back out of the page.
                    height: balancedOuterLayout.height
                      ? `${balancedOuterLayout.height + SECTION_COLUMN_HEADROOM_PX}px !important`
                      : undefined,
                    mb: balancedOuterLayout.height ? `-${SECTION_COLUMN_HEADROOM_PX}px` : 0,
                    alignContent: "flex-start",
                    // Mounted-but-hidden until the first measurement pass settles
                    // (see hasSettledFirstLayout). visibility (not display) keeps
                    // the cards laid out so they can be measured while hidden.
                    visibility: hasRevealedFilterSections ? "visible" : "hidden",
                    "& > .filter-set-layout-item": {
                      minWidth: 0,
                      breakInside: "avoid",
                      pageBreakInside: "avoid",
                      WebkitColumnBreakInside: "avoid",
                    },
                  }}
                >
                  {filterSectionsForDisplay.map(({ id, kind, filterSet }) => {
                    const shouldInjectInlineAttributes =
                      kind === "omop" && filterSet.id === "cancer-type" && shouldInjectCohortOverviewAttributes;
                    return (
                      <Box
                        key={`${kind}:${id}`}
                        className="filter-set-layout-item filter-domain-lane"
                        data-filter-set-id={id}
                        data-filter-set-kind={kind}
                        data-unfolded-height={estimateUnfoldedSectionHeight(id, [
                          ...filterSet.filters,
                          ...(shouldInjectInlineAttributes
                            ? cohortOverviewInlineAttributeFilterSets.flatMap((set) => set.filters || [])
                            : []),
                        ])}
                        sx={{
                          ...getFilterSetLaneSx(kind),
                          order: balancedOuterLayout.columnById[id]
                            ? `${balancedOuterLayout.columnById[id]} !important`
                            : undefined,
                        }}
                      >
                        {kind === "omop"
                          ? renderOmopFilterSet(filterSet, "omop", {
                              inlineAttributeFilterSets: shouldInjectInlineAttributes
                                ? cohortOverviewInlineAttributeFilterSets
                                : [],
                            })
                          : renderAttributeFilterSet(filterSet, "attributes")}
                      </Box>
                    );
                  })}
                </Masonry>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No filter classes returned.
                </Typography>
              )
            ) : null}
            </Box>
            <PatientDrawer
              isVisible={isPatientGridDockVisible}
              isMaximized={isPatientGridDockMaximized}
              isExpanded={isPatientGridDockExpanded}
              filterSummaryText={patientGridDrawerFilterSummaryText}
              activeDrawerTab={activeDrawerTab}
              setActiveDrawerTab={setActiveDrawerTab}
              openPatientIds={openPatientIds}
              cohortSize={cohortSize}
              isCountLoading={isCohortCountPending}
              onClosePatientTab={handleClosePatientTab}
              panelId={patientGridDrawerPanelId}
              patientGridRows={patientGridRows}
              totalPatientGridPages={totalPatientGridPages}
              currentPatientGridPage={currentPatientGridPage}
              pageSize={patientGridPageSize}
              onPageChange={setCurrentPatientGridPage}
              isTableLoading={patientGridDrawerTableLoading}
              pageError={patientGridPageError}
              onRetryPatientSummary={handleRetryPatientSummary}
              statusText={patientGridDrawerStatusText}
              emptyStateHint={patientGridDrawerEmptyStateHint}
              onOpenPatientTab={handleOpenPatientTab}
              setIsExpanded={setIsPatientGridDockExpanded}
              setIsMaximized={setIsPatientGridDockMaximized}
            />
            <ThemeBuilderDialog
              open={isThemeBuilderOpen}
              onClose={handleThemeBuilderClose}
              themeBuilderThemeKey={themeBuilderThemeKey}
              onThemeChange={handleThemeBuilderThemeChange}
              onApplyTheme={handleThemeBuilderApplyTheme}
              activeThemeKey={themeKey}
              onResetTheme={handleThemeBuilderThemeReset}
              hasOverrides={hasThemeBuilderOverrides}
              onResetAll={handleThemeBuilderResetAll}
              hasAnyOverrides={hasAnyThemeColorOverrides}
              searchQuery={themeBuilderSearchQuery}
              onSearchQueryChange={setThemeBuilderSearchQuery}
              filteredColorEntries={filteredThemeBuilderColorEntries}
              totalColorEntryCount={themeBuilderColorEntries.length}
              themeOverrides={themeBuilderThemeOverrides}
              onEntryChange={handleThemeBuilderEntryChange}
            />
            <FilterDetailModal
              open={Boolean(activeFilterDetail)}
              combinesSources={Boolean(
                activeFilterDetail &&
                  mergedSourcesByCardKey[getFilterClassKey(activeFilterDetail.type, activeFilterDetail.className)]
              )}
              headerControl={
                activeFilterDetail?.type === "omop" && activeFilterDetail.className === CANCER_CLASS
                  ? cancerSourceControl
                  : null
              }
              onClose={handleCloseFilterModal}
              activeFilterDetail={activeFilterDetail}
              searchQuery={activeFilterSearchQuery}
              onSearchQueryChange={setActiveFilterSearchQuery}
              sortDimension={activeFilterSortDimension}
              onSortDimensionChange={handleModalSortDimensionChange}
              sortDirection={activeFilterSortDirection}
              onSortDirectionToggle={handleModalSortDirectionToggle}
              chartData={filteredModalChartData}
              onSelectionChange={
                activeFilterDetail
                  ? activeFilterDetail.type === "attributes"
                    ? handleSelectionChange(setSelectedAttributeValuesByClass, activeFilterDetail.className)
                    : activeFilterDetail.type === "concepts"
                    ? handleSelectionChange(setSelectedConceptValuesByClass, activeFilterDetail.className)
                    : handleSelectionChange(setSelectedOmopValuesByClass, activeFilterDetail.className)
                  : undefined
              }
              onRowToggleExpand={
                activeFilterDetail?.type === "attributes"
                  ? handleAttributeParentExpansionChange(activeFilterDetail.className)
                  : undefined
              }
              customSortOrder={
                activeFilterDetail
                  ? getCustomSortOrderForDensity(activeFilterDetail.type, activeFilterDetail.className)
                  : EMPTY_SELECTION
              }
              fontScale={fontScale}
              getPatientSummary={getPatientSummary}
              inlinePatientIdsThreshold={INLINE_PATIENT_IDS_THRESHOLD}
              showBarBehindDots={showBarBehindDots}
              barLengthMode={barLengthMode}
              barLengthTotal={totalPatientCount}
              patientCount={totalPatientCount}
              patientsWithValue={
                activeFilterDetail
                  ? patientsWithValueByCard[getCardKey(activeFilterDetail.type, activeFilterDetail.className)]
                  : undefined
              }
            />
          </Stack>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

function FiltersView() {
  return (
    <ProfileBoundary id={ROOT_PROFILE_ID}>
      <FiltersViewContent />
    </ProfileBoundary>
  );
}

export default FiltersView;
