import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  FormControl,
  InputLabel,
  Select,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  buildDocumentOverviewRows,
  buildTimelineChartModel,
  collapseStacks,
  resolveCollapsedX,
  resolveResponsiveTickCount,
  resolveTicks,
  resolveTimelineDateDomain,
  stackPointsByLane,
} from "../../utils/patientView/timelineChartLayout";
import {
  computeOverviewStripLayout,
  describeViewportRange,
  getMinimumWindowRatio,
  viewportToDateWindow,
} from "../../utils/patientView/timelineViewport";
import { clientXToSvgX } from "../../hooks/useTimelineViewport";
import useLinkedTimelineViewport from "../../hooks/useLinkedTimelineViewport";
import useTimelineKeyFit, { KEY_GAP } from "../../hooks/useTimelineKeyFit";
import useTimelinePlotWheel, { plotGeometryFromSvg } from "../../hooks/useTimelinePlotWheel";
import usePatientViewPresentation from "../../hooks/usePatientViewPresentation";
import {
  COMPACT_TIMELINE_WIDTH,
  DOCUMENT_CHART_BORDER_WIDTH,
  TIMELINE_CONTENT_PADDING_X,
  TIMELINE_PLOT_INSET,
} from "../../constants/timelineFrame";
import { getReadableTextColor } from "../../utils/colorContrast";
import { PATIENT_VIEW_TYPE, getTimelineTypeScale } from "../../constants/patientViewTypography";
import {
  SECTION_HEADER_SX,
  TIMELINE_HEADER_TITLE_ROW_SX,
  TIMELINE_HEADER_WRAP_SX,
} from "./patientSectionChrome";
import SectionCollapseToggle from "./SectionCollapseToggle";
import DocumentStackMenu from "./timeline/DocumentStackMenu";
import EpisodeKey, { HiddenDocumentsNote } from "./timeline/EpisodeKey";
import EpisodeMarkerIcon, {
  COLLAPSED_STACK_RADIUS,
  EPISODE_MARKER_RADIUS,
  EPISODE_MARKER_REACH,
  getEpisodeCountOffset,
  getEpisodeMarkerPath,
} from "./timeline/EpisodeMarker";
import TimelineAxis from "./timeline/TimelineAxis";
import TimelineOverviewStrip from "./timeline/TimelineOverviewStrip";
import TimelineSliderLink from "./timeline/TimelineSliderLink";
import TimelineZoomControls from "./timeline/TimelineZoomControls";
import {
  describeDocumentCount,
  DOCUMENT_RING_EXPLANATIONS,
  DOCUMENT_RING_KEY_LABEL,
  SHOW_DOCUMENT_RINGS,
  RESET_SELECTION_EXPLANATION,
  RESET_SELECTION_NOTHING_SELECTED,
  STACKS_COLLAPSED_STATUS,
  STACKS_EXPANDED_STATUS,
} from "../../constants/uiExplanations";

export { resolveResponsiveTickCount };

const EPISODE_SELECT_ALL = "__all__";
const EPISODE_SELECT_HIDDEN = "__hidden__";

// Below this rendered width the left label gutter would swallow the plot, so we
// switch to a "compact" layout: report-type labels sit above each lane, fonts
// and dots grow, and fewer date ticks are drawn.
const COMPACT_WIDTH_BREAKPOINT = COMPACT_TIMELINE_WIDTH;
// Half of this shows outside the open document's marker: a gap, then the outline.
const SELECTED_OUTLINE_WIDTH = 5;
// Space between the detail axis's labels and the top of the overview strip.
const OVERVIEW_STRIP_GAP = 6;

const ZOOM_CONTROL_LABELS = {
  group: "Document timeline zoom controls",
  zoomIn: "Zoom in timeline",
  zoomOut: "Zoom out timeline",
  panEarlier: "Pan timeline earlier",
  panLater: "Pan timeline later",
  reset: "Reset timeline zoom",
};

const OVERVIEW_STRIP_LABELS = {
  group: "Document timeline date range",
  window: "Pan document timeline date range",
  start: "Start of document timeline date range",
  end: "End of document timeline date range",
};

const NO_STACK = { open: false, documents: [], position: null };

const visuallyHiddenSx = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
};

export function getTimelineSvgColors(theme) {
  // Optional per-theme tuning (theme.custom.timeline); absent keys keep the
  // palette-derived defaults.
  const tuning = theme?.custom?.timeline || {};
  const textColor = theme?.palette?.text?.secondary || "#505A5F";
  const axisColor = tuning.baseline || theme?.palette?.text?.disabled || textColor;
  const selectedMarkerColor = theme?.palette?.text?.primary || textColor;
  const relatedStrokeColor = theme?.palette?.primary?.main || textColor;
  const eventRelatedStrokeColor =
    tuning.relevantRing || (theme?.palette?.mode === "dark" ? "#F6C744" : "#8A6400");
  const episodeOverrides = tuning.episodeColors || {};
  // An episode's marker color: the theme's tone for that episode, if it sets one.
  const episodeColor = (label, fallback) => episodeOverrides[label] || fallback;
  // For the number on a collapsed stack. Pure black, because no softer dark reads on every tone.
  const episodeTextColor = (markerColor) =>
    getReadableTextColor(markerColor, { darkText: "#000000" });
  // The background's own color: a thin gap around each marker, so stacked ones stay apart and the
  // episode color fills the whole shape.
  const pointStrokeColor =
    theme?.palette?.mode === "dark"
      ? theme?.palette?.background?.default || "#0B1220"
      : theme?.palette?.background?.paper || "#FFFFFF";
  const docCountBadgeBackground = theme?.palette?.info?.main || relatedStrokeColor;
  const docCountBadgeText = getReadableTextColor(docCountBadgeBackground, {
    candidates: [theme?.palette?.info?.contrastText],
  });

  // The overview strip's colors are shared with the Event Timeline; see
  // getOverviewStripColors in timeline/TimelineOverviewStrip.jsx.
  return {
    axisColor,
    docCountBadgeBackground,
    docCountBadgeText,
    episodeColor,
    episodeTextColor,
    eventRelatedStrokeColor,
    pointStrokeColor,
    selectedMarkerColor,
    textColor,
  };
}

// Derives a content-sized viewBox from the measured width and report-type count.
// Width remains responsive, while height is the exact space needed for the
// lanes and date axis. This prevents a short timeline from being stretched into
// a large, mostly empty canvas on wide screens.
function computeChartLayout({ width }) {
  const compact = width < COMPACT_WIDTH_BREAKPOINT;

  const plotTop = compact ? 10 : 8;
  // Footer holds the detail date axis and its labels. The overview strip below
  // it grows with the report-type count, so the card adds its height.
  const tickLabelOffset = compact ? 20 : 19;
  const footerHeight = 5 + tickLabelOffset + 4;
  // Wide layouts share their plot edges with the Event Timeline so the two line
  // up (constants/timelineFrame.js). The chart's own border is inside the frame.
  const plotLeft = compact ? 16 : TIMELINE_PLOT_INSET.left - DOCUMENT_CHART_BORDER_WIDTH;
  const plotRight = compact ? 16 : TIMELINE_PLOT_INSET.right - DOCUMENT_CHART_BORDER_WIDTH;
  // Vertical distance between report-type lanes. Kept just above the selected
  // ring diameter so lanes stay tight without dots colliding across rows.
  const rowHeight = compact ? 46 : 32;
  const pointRadius = compact ? 7.5 : EPISODE_MARKER_RADIUS;
  // The widest marker, tip to tip.
  const pointExtent = 2 * EPISODE_MARKER_REACH * pointRadius;
  const stackRadius = compact ? 9.5 : COLLAPSED_STACK_RADIUS;

  const dimensions = {
    // Keep the viewBox at the rendered width so preserveAspectRatio never
    // letterboxes the timeline vertically on phone-sized containers.
    svgWidth: Math.max(compact ? 160 : COMPACT_WIDTH_BREAKPOINT, Math.round(width)),
    plotLeft,
    plotRight,
    plotTop,
    rowHeight: Math.round(rowHeight),
    footerHeight,
    // Stacked markers touch at most at their tips.
    stackSpacing: Math.round(pointExtent),
    // Two markers closer than this (the widest marker plus a small gap) stack.
    stackMinDistance: Math.ceil(pointExtent) + 1,
    collapsedStackSpacing: Math.round(2 * EPISODE_MARKER_REACH * stackRadius),
  };
  const plotWidth = dimensions.svgWidth - plotLeft - plotRight;
  const maxTickCount = compact ? 4 : 7;

  const typeScale = {
    compact,
    labelMode: compact ? "top" : "left",
    // rowLabelFont, tickFont and axisTitleFont, shared with the Event Timeline.
    ...getTimelineTypeScale(compact),
    tickLabelOffset,
    tickCount: resolveResponsiveTickCount(plotWidth, maxTickCount),
    pointRadius,
    stackRadius,
    stackFont: compact ? 12 : 11,
    selectedRadius: compact ? 8.75 : 7.5,
    selectedRingRadius: compact ? 14.5 : 12.5,
    eventRelatedRingRadius: compact ? 12.5 : 11,
  };

  return { dimensions, typeScale };
}

function getPointAriaLabel(point, { isRelevant = false } = {}) {
  const states = [isRelevant ? "Relevant document" : ""].filter(Boolean);

  return [
    `Document ${point.name || point.id}`,
    `ID ${point.id}`,
    `Type ${point.type}`,
    `Episode ${point.episodeLabel}`,
    `Date ${point.dateLabel}`,
    ...states,
  ].join(". ");
}

function getStackAriaLabel({ documents }, { selectedDocumentId = "", relevantCount = 0 } = {}) {
  const [first] = documents;
  const last = documents[documents.length - 1];
  const openDocument = documents.find((document) => document.id === selectedDocumentId);

  return [
    `${documents.length} documents`,
    `Type ${first.type}`,
    `Episode ${first.episodeLabel}`,
    first.dateLabel === last.dateLabel
      ? `Date ${first.dateLabel}`
      : `Dates ${first.dateLabel} to ${last.dateLabel}`,
    openDocument ? `Includes the open document, ${openDocument.name}` : "",
    relevantCount > 0
      ? `Includes ${relevantCount} relevant document${relevantCount === 1 ? "" : "s"}`
      : "",
    "Select to list them",
  ]
    .filter(Boolean)
    .join(". ");
}

function formatEpisodeDocumentOption(point) {
  return `${point.dateLabel} • ${point.type} • ${point.name}`;
}

function EpisodeFilterDropdown({
  episode,
  points = [],
  value = EPISODE_SELECT_ALL,
  onChange = undefined,
}) {
  const selectId = `episode-filter-${episode.key.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  const labelContent = (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      <EpisodeMarkerIcon
        episodeLabel={episode.label}
        color={episode.color}
        strokeColor={episode.strokeColor}
      />
      {`${episode.label} (${episode.count})`}
    </Box>
  );

  return (
    <FormControl size="small" sx={{ minWidth: 260, flex: "1 1 260px", maxWidth: 380 }}>
      <InputLabel id={`${selectId}-label`}>{labelContent}</InputLabel>
      <Select
        native
        labelId={`${selectId}-label`}
        id={selectId}
        value={value}
        // The gap in the outline is as wide as this, so it includes the marker.
        label={labelContent}
        onChange={(event) => onChange?.(episode.label, event.target.value)}
      >
        <option value={EPISODE_SELECT_ALL}>Show all documents</option>
        <option value={EPISODE_SELECT_HIDDEN}>Hide this episode</option>
        {points.map((point) => (
          <option key={`${episode.key}:${point.id}`} value={point.id}>
            {formatEpisodeDocumentOption(point)}
          </option>
        ))}
      </Select>
    </FormControl>
  );
}

EpisodeFilterDropdown.propTypes = {
  episode: PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    count: PropTypes.number.isRequired,
    color: PropTypes.string.isRequired,
    strokeColor: PropTypes.string.isRequired,
  }).isRequired,
  points: PropTypes.arrayOf(PropTypes.object),
  value: PropTypes.string,
  onChange: PropTypes.func,
};

/**
 * Key for the rings drawn around document dots, using the chart's own radii and
 * colors so each sample looks exactly like the ring on the chart. Always shown,
 * so a reader can learn what a ring means before any ring appears.
 */
// Gray, so the sample dots don't suggest an episode color.
const NEUTRAL_SAMPLE_FILL = "#9e9e9e";

function DocumentRingKey({ typeScale, colors }) {
  const size = 2 * (typeScale.selectedRingRadius + 3);
  const center = size / 2;
  const dot = (extra) => (
    <circle
      cx={center}
      cy={center}
      r={extra?.selected ? typeScale.selectedRadius : typeScale.pointRadius}
      fill={NEUTRAL_SAMPLE_FILL}
      fillOpacity={0.72}
      stroke={extra?.stroke || colors.pointStrokeColor}
      strokeWidth={extra?.selected ? 2 : 1.4}
    />
  );
  const items = [
    {
      key: "selected",
      symbol: (
        <>
          <circle
            cx={center}
            cy={center}
            r={typeScale.selectedRingRadius}
            fill="none"
            stroke={colors.selectedMarkerColor}
            strokeWidth={2.25}
          />
          {dot({ selected: true, stroke: colors.selectedMarkerColor })}
        </>
      ),
    },
    {
      key: "relevant",
      symbol: (
        <>
          <circle
            cx={center}
            cy={center}
            r={typeScale.eventRelatedRingRadius}
            fill="none"
            stroke={colors.eventRelatedStrokeColor}
            strokeWidth={2}
          />
          {dot({ stroke: colors.eventRelatedStrokeColor })}
        </>
      ),
    },
  ];

  return (
    <Stack
      direction="row"
      spacing={1.25}
      alignItems="center"
      flexWrap="wrap"
      useFlexGap
      data-testid="document-timeline-ring-key"
      role="group"
      aria-label="What the rings around document dots mean"
    >
      <Typography variant="caption" color="text.secondary">
        {DOCUMENT_RING_KEY_LABEL}
      </Typography>
      {items.map(({ key, symbol }) => {
        const { label, explanation } = DOCUMENT_RING_EXPLANATIONS[key];
        return (
          <Tooltip key={key} title={explanation} placement="top" arrow>
            <Stack
              direction="row"
              spacing={0.5}
              alignItems="center"
              tabIndex={0}
              role="note"
              aria-label={`${label}. ${explanation}`}
              data-testid={`document-timeline-ring-key-${key}`}
              sx={{ cursor: "help" }}
            >
              <svg width={size} height={size} aria-hidden="true" focusable="false">
                {symbol}
              </svg>
              <Typography variant="caption" color="text.secondary">
                {label}
              </Typography>
            </Stack>
          </Tooltip>
        );
      })}
    </Stack>
  );
}

DocumentRingKey.propTypes = {
  typeScale: PropTypes.object.isRequired,
  colors: PropTypes.object.isRequired,
};

export default function PatientDocumentsCard({
  timelineData = null,
  selectedDocumentId = "",
  relatedDocumentIds = [],
  eventRelatedDocumentIds = [],
  onSelectDocument = undefined,
  onResetSelection = undefined,
  embedded = false,
  expanded = true,
  onToggleExpanded = undefined,
  collapsiblePanelId = undefined,
  sectionLabel = "Patient Document Timeline",
}) {
  const theme = useTheme();
  const { isImproved } = usePatientViewPresentation();
  const timelineColors = useMemo(() => getTimelineSvgColors(theme), [theme]);
  // High-contrast foreground for the "currently viewed" marker so its ring stays
  // visible on every theme (near-black on light themes, near-white on dark ones).
  // A hardcoded near-black ring is ~1.2:1 on the dark theme's navy panel.
  const selectedMarkerColor = timelineColors.selectedMarkerColor;
  const [hiddenEpisodes, setHiddenEpisodes] = useState(() => new Set());
  const [episodeSelections, setEpisodeSelections] = useState({});
  const [areStacksCollapsed, setAreStacksCollapsed] = useState(false);
  const [stackStatus, setStackStatus] = useState("");
  // The collapsed stack whose documents are listed. Its content stays while the menu fades out.
  const [stackMenu, setStackMenu] = useState(NO_STACK);
  const svgRef = useRef(null);
  // Rendered width of the chart container, tracked so labels and ticks can
  // respond without coupling the chart to an arbitrary panel height.
  const [chartWidth, setChartWidth] = useState(1200);
  const resizeObserverRef = useRef(null);

  // Callback ref: (re)attaches a ResizeObserver whenever the chart container
  // mounts — including when it reappears after leaving collapsed-timestamp mode.
  const chartContainerRef = useCallback((node) => {
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
    if (!node) {
      return;
    }
    // Measure now rather than waiting for the observer's first callback, so the
    // first paint is already at the real width and lines up with the Event
    // Timeline (which measures the same way).
    const initialWidth = node.clientWidth;
    if (initialWidth > 0) {
      setChartWidth((previous) => (Math.abs(previous - initialWidth) < 2 ? previous : initialWidth));
    }
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      const { width } = entry.contentRect;
      setChartWidth((previous) => {
        // Ignore sub-pixel jitter to avoid re-laying out on every scroll frame.
        if (Math.abs(previous - width) < 2) {
          return previous;
        }
        return width;
      });
    });
    observer.observe(node);
    resizeObserverRef.current = observer;
  }, []);

  const relatedIdSet = useMemo(
    () =>
      new Set(
        (Array.isArray(relatedDocumentIds) ? relatedDocumentIds : [])
          .map((documentId) => String(documentId || "").trim())
          .filter(Boolean)
      ),
    [relatedDocumentIds]
  );
  const eventRelatedIdSet = useMemo(
    () =>
      new Set(
        (Array.isArray(eventRelatedDocumentIds) ? eventRelatedDocumentIds : [])
          .map((documentId) => String(documentId || "").trim())
          .filter(Boolean)
      ),
    [eventRelatedDocumentIds]
  );

  // The model applies the measured width and derives height directly from its
  // report-type row count.
  const { dimensions: layoutDimensions, typeScale } = useMemo(
    () =>
      computeChartLayout({
        width: chartWidth,
      }),
    [chartWidth]
  );
  const timelineSignature = useMemo(
    () =>
      (Array.isArray(timelineData?.reportData) ? timelineData.reportData : [])
        .map((report) => String(report?.id || "").trim())
        .filter(Boolean)
        .join("|"),
    [timelineData]
  );

  useEffect(() => {
    setHiddenEpisodes(new Set());
    setEpisodeSelections({});
    setAreStacksCollapsed(false);
    setStackStatus("");
    setStackMenu(NO_STACK);
  }, [timelineSignature]);

  // Horizontal (time-axis) zoom and pan. Under a TimelineLinkProvider this is
  // shared with the Event Timeline, over a date domain covering both; alone, it
  // is this card's own and resets when the set of documents changes.
  const ownDateDomain = useMemo(() => resolveTimelineDateDomain(timelineData || {}), [timelineData]);
  const {
    viewport,
    setViewport,
    zoomIn,
    zoomOut,
    panEarlier,
    panLater,
    reset: handleResetView,
    handlePlotKeyDown,
    handlePlotPointerDown,
    consumeDragClick,
    isDragging,
    announcement: rangeAnnouncement,
    isAnnouncer,
    isLinked,
    canToggleLink,
    toggleLink,
    domain: sharedDateDomain,
    isZoomed,
    zoomPercent,
    canZoomIn,
    canZoomOut,
    canPanEarlier,
    canPanLater,
    canReset,
  } = useLinkedTimelineViewport({
    id: "document-timeline",
    priority: 0,
    domain: ownDateDomain,
    resetKey: timelineSignature,
    describeRange: (nextViewport) =>
      ownDateDomain
        ? describeViewportRange(nextViewport, ownDateDomain.startDate, ownDateDomain.endDate)
        : "",
  });

  const chartModel = useMemo(
    () =>
      buildTimelineChartModel(timelineData || {}, {
        ...layoutDimensions,
        dateDomain: sharedDateDomain,
        areStacksCollapsed,
      }),
    [timelineData, layoutDimensions, sharedDateDomain, areStacksCollapsed]
  );
  const { dateDomain } = chartModel;

  const shownPoints = useMemo(
    () => chartModel.points.filter((point) => !hiddenEpisodes.has(point.episodeLabel)),
    [chartModel.points, hiddenEpisodes]
  );
  const hiddenCount = chartModel.points.length - shownPoints.length;
  const isCollapsedTimestampMode = Boolean(chartModel.dateDiagnostics?.hasDateCollapse);
  // At the full range, where stacks are deepest, so the key doesn't come and go while zooming.
  const hasStacks = useMemo(
    () => chartModel.points.some((point) => point.stackCount > 1),
    [chartModel.points]
  );
  // Documents of different episodes keep their own markers, so a stack may have nothing to collapse.
  const canCollapseStacks = useMemo(
    () =>
      collapseStacks(chartModel.points, { minDistance: chartModel.dimensions.stackMinDistance })
        .length < chartModel.points.length,
    [chartModel.points, chartModel.dimensions.stackMinDistance]
  );

  const handleToggleStacks = () => {
    setAreStacksCollapsed(!areStacksCollapsed);
    setStackStatus(areStacksCollapsed ? STACKS_EXPANDED_STATUS : STACKS_COLLAPSED_STATUS);
  };

  const handleToggleEpisode = useCallback((episodeLabel) => {
    setHiddenEpisodes((previousSet) => {
      const nextSet = new Set(previousSet);
      if (!nextSet.delete(episodeLabel)) {
        nextSet.add(episodeLabel);
      }
      return nextSet;
    });
  }, []);

  const pointsByEpisode = useMemo(() => {
    const map = new Map();
    chartModel.episodes.forEach((episode) => {
      map.set(
        episode.label,
        chartModel.points.filter((point) => point.episodeLabel === episode.label)
      );
    });
    return map;
  }, [chartModel.episodes, chartModel.points]);

  const handleEpisodeSelection = (episodeLabel, nextValue) => {
    const normalizedLabel = String(episodeLabel || "").trim();
    if (!normalizedLabel) {
      return;
    }

    const normalizedValue = String(nextValue || "").trim() || EPISODE_SELECT_ALL;
    setEpisodeSelections((previousSelections) => ({
      ...previousSelections,
      [normalizedLabel]: normalizedValue,
    }));

    if (normalizedValue === EPISODE_SELECT_HIDDEN) {
      setHiddenEpisodes((previousSet) => {
        const nextSet = new Set(previousSet);
        nextSet.add(normalizedLabel);
        return nextSet;
      });
      return;
    }

    setHiddenEpisodes((previousSet) => {
      if (!previousSet.has(normalizedLabel)) {
        return previousSet;
      }
      const nextSet = new Set(previousSet);
      nextSet.delete(normalizedLabel);
      return nextSet;
    });

    if (normalizedValue !== EPISODE_SELECT_ALL) {
      onSelectDocument?.(normalizedValue);
    }
  };

  // --- Time-axis zoom + pan -------------------------------------------------
  const { dimensions } = chartModel;
  const plotLeft = dimensions.plotLeft;
  const plotWidth = dimensions.plotWidth;
  const clipPathId = useId();
  const edgeClipPathId = useId();
  const axisY = dimensions.baselineY + 5;
  // How far a marker centered on the plot's edge reaches past it.
  const edgeRoom =
    typeScale.selectedRadius * EPISODE_MARKER_REACH + SELECTED_OUTLINE_WIDTH / 2;
  const minWindowRatio = getMinimumWindowRatio(plotWidth);

  // The overview strip sits under the detail axis and grows with the number of
  // report-type rows it miniaturizes.
  const overviewTop = dimensions.svgHeight + OVERVIEW_STRIP_GAP;
  const overviewLayout = computeOverviewStripLayout({
    rowCount: chartModel.rows.length,
    compact: typeScale.compact,
  });
  const chartHeight = overviewTop + overviewLayout.height;
  const overviewRows = useMemo(
    () =>
      buildDocumentOverviewRows(
        chartModel.rows,
        shownPoints.map((point) => ({
          ...point,
          episodeColor: timelineColors.episodeColor(point.episodeLabel, point.episodeColor),
        }))
      ),
    [chartModel.rows, shownPoints, timelineColors]
  );

  // Map a base (full-domain) x-coordinate into the current zoom/pan window.
  const transformX = useCallback(
    (baseX) =>
      plotLeft +
      viewport.zoom * (baseX - plotLeft) -
      plotWidth * viewport.zoom * viewport.panRatio,
    [plotLeft, plotWidth, viewport.zoom, viewport.panRatio]
  );

  // Dots that overlap on screen at the current zoom stack within their lane, or, collapsed, become
  // one marker for each episode. The lane heights already hold the deepest stack at any zoom.
  const visiblePoints = useMemo(() => {
    const markers = areStacksCollapsed
      ? collapseStacks(shownPoints, {
          // Not transformX: panning must not change which documents a marker stands for.
          getX: (point) => viewport.zoom * point.x,
          minDistance: dimensions.stackMinDistance,
        })
      : shownPoints;
    const view = { toScreenX: transformX, viewStart: plotLeft, viewEnd: plotLeft + plotWidth };
    const stacked = stackPointsByLane(
      markers.map((marker) => ({
        ...marker,
        screenX: marker.documents ? resolveCollapsedX(marker, view) : transformX(marker.x),
      })),
      {
        getX: (marker) => marker.screenX,
        minDistance: dimensions.stackMinDistance,
        spacing: areStacksCollapsed ? dimensions.collapsedStackSpacing : dimensions.stackSpacing,
      }
    );
    // Tab order follows the date; dots tied on date go top to bottom.
    const order = new Map(stacked.map((point, index) => [point.id, index]));
    return [...stacked].sort((left, right) => {
      const leftMs = left.dateObject instanceof Date ? left.dateObject.getTime() : Infinity;
      const rightMs = right.dateObject instanceof Date ? right.dateObject.getTime() : Infinity;
      if (leftMs !== rightMs) {
        return leftMs - rightMs;
      }
      if (left.type === right.type && left.y !== right.y) {
        return left.y - right.y;
      }
      return order.get(left.id) - order.get(right.id);
    });
  }, [shownPoints, areStacksCollapsed, viewport.zoom, transformX, plotLeft, plotWidth, dimensions]);

  // Zooming can collapse the marker that has the keyboard focus into another one. The focus then
  // moves to the marker that holds its document, rather than to the top of the page.
  const focusedDocumentRef = useRef("");
  const findMarkerNode = useCallback(
    (id) =>
      [...(svgRef.current?.querySelectorAll(".patient-timeline-point") || [])].find(
        (node) => node.dataset.documentId === id
      ),
    []
  );
  useLayoutEffect(() => {
    const documentId = focusedDocumentRef.current;
    if (!documentId || document.activeElement !== document.body) {
      return;
    }
    const marker = visiblePoints.find((point) =>
      (point.documents || [point]).some(({ id }) => id === documentId)
    );
    findMarkerNode(marker?.id)?.focus({ preventScroll: true });
  }, [visiblePoints, findMarkerNode]);

  // The detail axis covers exactly the visible window, so its first and last
  // labels are the selection's edges.
  const displayTicks = useMemo(() => {
    const { startDate, endDate } = viewportToDateWindow(
      viewport,
      dateDomain.startDate,
      dateDomain.endDate
    );
    return resolveTicks(startDate, endDate, plotWidth, plotLeft, typeScale.tickCount);
  }, [viewport, dateDomain, plotWidth, plotLeft, typeScale.tickCount]);

  const clientToSvgX = useCallback((clientX) => clientXToSvgX(svgRef.current, clientX), []);

  const handlePointerDown = (event) => {
    handlePlotPointerDown(event, { clientToX: clientToSvgX, plotWidth });
  };

  // Pinch or Ctrl/Cmd + wheel zooms at the pointer; a sideways swipe pans.
  useTimelinePlotWheel({
    targetRef: svgRef,
    viewport,
    setViewport,
    getPlotGeometry: (clientX) =>
      plotGeometryFromSvg(svgRef.current, clientX, { plotLeft, plotWidth }),
  });

  const openStackMenu = (documents, markerNode) => {
    // A mouse click can leave the focus elsewhere; the menu gives it back to where it was.
    markerNode.focus({ preventScroll: true });
    const rect = markerNode.getBoundingClientRect();
    setStackMenu({
      open: true,
      documents,
      position: { top: Math.round(rect.bottom), left: Math.round(rect.left) },
    });
  };
  const closeStackMenu = () => setStackMenu((previous) => ({ ...previous, open: false }));

  const handleActivateMarker = ({ id, documents }, markerNode) => {
    if (consumeDragClick()) {
      return;
    }
    if (documents) {
      openStackMenu(documents, markerNode || findMarkerNode(id));
    } else {
      onSelectDocument?.(id);
    }
  };

  // Zoom/pan controls live in the card header, on the same line as the title.
  // Only meaningful when the zoomable chart is shown (not the collapsed-timestamp
  // dropdown mode and with at least one dated report).
  // Anything selected: the open document, a selected fact, or clicked
  // Event Timeline bars. Reset selection clears all three.
  const hasSelection =
    Boolean(String(selectedDocumentId || "").trim()) ||
    relatedIdSet.size > 0 ||
    eventRelatedIdSet.size > 0;
  const showZoomControls =
    expanded && !isCollapsedTimestampMode && chartModel.totalReports > 0;
  const zoomControls = (
    <TimelineZoomControls
      zoomPercent={zoomPercent}
      onZoomIn={() => zoomIn()}
      onZoomOut={() => zoomOut()}
      onPanEarlier={panEarlier}
      onPanLater={panLater}
      onReset={handleResetView}
      canZoomIn={canZoomIn}
      canZoomOut={canZoomOut}
      canPanEarlier={canPanEarlier}
      canPanLater={canPanLater}
      canReset={canReset}
      labels={ZOOM_CONTROL_LABELS}
    />
  );

  // The key sits beside the title. When the header has no room for all of its words it gets
  // shorter, and only then moves to a line of its own, after the controls (useTimelineKeyFit).
  const {
    headerRef,
    keyRef,
    size: keySize,
    isBelow: isKeyBelow,
  } = useTimelineKeyFit(
    JSON.stringify([
      showZoomControls,
      hasStacks,
      canCollapseStacks,
      chartModel.totalReports,
      chartModel.episodes.map(({ label, count }) => [label, count]),
    ])
  );
  const legends = showZoomControls ? (
    <Stack
      ref={keyRef}
      direction="row"
      alignItems="center"
      useFlexGap
      sx={{
        columnGap: 0.5,
        rowGap: 0.25,
        ...(isKeyBelow
          ? { flexWrap: "wrap", minWidth: 0, px: SECTION_HEADER_SX.px, pb: SECTION_HEADER_SX.pb }
          : { flexWrap: "nowrap", flexShrink: 0, width: "max-content" }),
      }}
      data-testid="document-timeline-legends"
    >
      <EpisodeKey
        episodes={chartModel.episodes.map((episode) => ({
          ...episode,
          color: timelineColors.episodeColor(episode.label, episode.color),
        }))}
        hiddenEpisodes={hiddenEpisodes}
        onToggleEpisode={handleToggleEpisode}
        hiddenCount={hiddenCount}
        totalCount={chartModel.totalReports}
        size={keySize}
        labelAlign={isKeyBelow ? "start" : "end"}
        hasStacks={hasStacks}
        areStacksCollapsed={areStacksCollapsed}
        onToggleStacks={canCollapseStacks ? handleToggleStacks : undefined}
        strokeColor={timelineColors.pointStrokeColor}
        textColor={timelineColors.textColor}
      />
      {SHOW_DOCUMENT_RINGS ? <DocumentRingKey typeScale={typeScale} colors={timelineColors} /> : null}
    </Stack>
  ) : null;

  const sliderLink = canToggleLink ? (
    <TimelineSliderLink
      isLinked={isLinked}
      onToggle={toggleLink}
      testId="document-timeline-link"
      compact={typeScale.compact}
      plotLeft={plotLeft}
      stripTop={overviewTop}
      stripBandCenter={overviewLayout.bandTop + overviewLayout.bandHeight / 2}
    />
  ) : null;

  return (
    <Card
      elevation={0}
      sx={{
        border: embedded ? 0 : 1,
        borderColor: "divider",
        borderRadius: embedded ? 0 : 1,
        ...(embedded
          ? {
              display: "flex",
              flexDirection: "column",
              height: "auto",
              minHeight: 0,
              overflow: "visible",
            }
          : {}),
      }}
    >
      <CardHeader
        ref={headerRef}
        disableTypography
        title={
          <Box sx={{ ...TIMELINE_HEADER_TITLE_ROW_SX, columnGap: `${KEY_GAP}px` }}>
            <Typography
              component="h2"
              variant="subtitle1"
              className="MuiCardHeader-title"
              sx={{
                fontWeight: 700,
                lineHeight: 1.25,
                ...(isImproved ? PATIENT_VIEW_TYPE.panelTitle : {}),
                flexShrink: 0,
              }}
            >
              Patient Document Timeline
            </Typography>
            {/* With the dropdowns there is no key to hold it. */}
            {expanded && isCollapsedTimestampMode ? (
              <HiddenDocumentsNote
                hiddenCount={hiddenCount}
                totalCount={chartModel.totalReports}
              />
            ) : null}
            {isKeyBelow ? null : legends}
          </Box>
        }
        sx={{
          py: 0.5,
          px: 1.25,
          minHeight: 40,
          ...TIMELINE_HEADER_WRAP_SX,
          ...(isImproved ? SECTION_HEADER_SX : {}),
        }}
        action={
          <Stack direction="row" spacing={0.25} alignItems="center" justifyContent="flex-end" flexWrap="wrap" useFlexGap>
            {showZoomControls ? zoomControls : null}
            {onResetSelection && expanded && chartModel.totalReports > 0 ? (
              <Tooltip
                title={hasSelection ? RESET_SELECTION_EXPLANATION : RESET_SELECTION_NOTHING_SELECTED}
              >
                {/* span: a tooltip still shows on the disabled button */}
                <span>
                  <Button
                    size="small"
                    variant="text"
                    onClick={onResetSelection}
                    disabled={!hasSelection}
                    data-testid="document-timeline-reset-selection"
                    sx={{ textTransform: "none", minWidth: 0, px: 1, whiteSpace: "nowrap" }}
                  >
                    Reset selection
                  </Button>
                </span>
              </Tooltip>
            ) : null}
            {chartModel.totalReports > 0 ? (
              <Tooltip title={describeDocumentCount(chartModel.totalReports)}>
              <Typography
                tabIndex={0}
                variant="caption"
                sx={{
                  display: "inline-block",
                  px: 0.75,
                  py: 0.2,
                  borderRadius: 0.75,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  bgcolor: timelineColors.docCountBadgeBackground,
                  color: timelineColors.docCountBadgeText,
                }}
              >
                {chartModel.totalReports} doc{chartModel.totalReports !== 1 ? "s" : ""}
              </Typography>
              </Tooltip>
            ) : null}
            {onToggleExpanded ? (
              <SectionCollapseToggle
                expanded={expanded}
                onToggle={onToggleExpanded}
                label={sectionLabel}
                panelId={collapsiblePanelId}
              />
            ) : null}
          </Stack>
        }
      />
      {isKeyBelow ? legends : null}
      <Typography
        variant="caption"
        role="status"
        data-testid="document-timeline-stack-status"
        sx={visuallyHiddenSx}
      >
        {stackStatus}
      </Typography>
      {/* Outside the collapsible body, so linked range changes are still
          announced while this section is collapsed. One linked timeline owns it. */}
      {isAnnouncer ? (
        <Typography
          variant="caption"
          aria-live="polite"
          data-testid="document-timeline-range-status"
          sx={visuallyHiddenSx}
        >
          {rangeAnnouncement}
        </Typography>
      ) : null}
      {expanded ? (
        <>
      {/* Improved: the header's spacing, not a rule, starts the content. */}
      {isImproved ? null : <Divider />}
      <CardContent
        id={collapsiblePanelId}
        sx={{
          px: TIMELINE_CONTENT_PADDING_X,
          py: 0.75,
          "&:last-child": { pb: 0.75 },
          ...(isImproved ? { pt: 0, "&:last-child": { pb: 1.25 } } : {}),
          ...(embedded
            ? {
                minHeight: 0,
                // The patient tab is the single vertical scroll owner. Nested
                // scrolling here makes wheel gestures feel trapped over the SVG.
                overflow: "visible",
              }
            : {}),
        }}
      >
        {chartModel.totalReports === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No documents were returned for this patient.
          </Typography>
        ) : (
          <Stack spacing={0.5} sx={embedded ? { minHeight: 0 } : undefined}>
            {isCollapsedTimestampMode ? (
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ rowGap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Document Episode Type:
                </Typography>
                {/* An episode without documents would be a dropdown with nothing to choose. */}
                {chartModel.episodes.filter(({ count }) => count > 0).map((episode) => (
                  <EpisodeFilterDropdown
                    key={episode.key}
                    episode={{
                      ...episode,
                      color: timelineColors.episodeColor(episode.label, episode.color),
                      strokeColor: timelineColors.pointStrokeColor,
                    }}
                    points={pointsByEpisode.get(episode.label) || []}
                    value={episodeSelections[episode.label] || EPISODE_SELECT_ALL}
                    onChange={handleEpisodeSelection}
                  />
                ))}
              </Stack>
            ) : null}

            {!isCollapsedTimestampMode ? (
              <>
                <Box
                  ref={chartContainerRef}
                  sx={{
                    position: "relative",
                    // Improved: the section is the frame; the plot stays open,
                    // structured by its own axes, lanes and overview strip.
                    border: isImproved ? 0 : 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    overflow: "hidden",
                    bgcolor: isImproved ? "transparent" : "background.paper",
                    width: "100%",
                    // The SVG holds exactly one compact lane per report type, the
                    // date axis and the overview strip—no viewport-sized filler.
                    // Add the two border pixels outside the content-sized SVG.
                    height: isImproved ? `${chartHeight}px` : `calc(${chartHeight}px + 2px)`,
                  }}
                >
                  {/* Before the chart, whose first stops are the slider's handles, so that Tab
                      goes from this button to the slider it is about. */}
                  {typeScale.compact ? null : sliderLink}
                  <svg
                    ref={svgRef}
                    // Not "img": that hides the documents and sliders inside from screen readers.
                    role="group"
                    aria-label="Patient document timeline chart"
                    viewBox={`0 0 ${chartModel.dimensions.svgWidth} ${chartHeight}`}
                    preserveAspectRatio="xMidYMid meet"
                    onPointerDown={handlePointerDown}
                    onKeyDown={handlePlotKeyDown}
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      display: "block",
                      cursor: isDragging ? "grabbing" : isZoomed ? "grab" : "default",
                      // A press-and-drag pans the date axis; disable selection so
                      // the drag never turns into a text/element selection.
                      userSelect: "none",
                      WebkitUserSelect: "none",
                      // Vertical gestures always belong to the surrounding scroll
                      // container. Horizontal drag remains available for panning.
                      touchAction: "pan-y",
                    }}
                  >
                    <defs>
                      <clipPath id={clipPathId}>
                        <rect
                          x={chartModel.dimensions.plotLeft}
                          y={0}
                          width={chartModel.dimensions.plotWidth}
                          height={chartModel.dimensions.svgHeight}
                        />
                      </clipPath>
                      {/* For a document dated inside the range: its whole marker shows, even at
                          the very edge. One dated outside it is cut off at the edge. */}
                      <clipPath id={edgeClipPathId}>
                        <rect
                          x={chartModel.dimensions.plotLeft - edgeRoom}
                          y={0}
                          width={chartModel.dimensions.plotWidth + 2 * edgeRoom}
                          height={chartModel.dimensions.svgHeight}
                        />
                      </clipPath>
                    </defs>
                    <desc>
                      Timeline chart showing one row per report type with clickable document points
                      positioned by report date. Zoomable and pannable along the date axis using the
                      zoom controls, the keyboard, or the handles on the overview strip, which shows
                      every document across the full date range.
                    </desc>

                    {chartModel.rows.map((row) => (
                      <g key={`row:${row.type}`}>
                        <line
                          x1={chartModel.dimensions.plotLeft}
                          y1={row.y}
                          x2={chartModel.dimensions.plotLeft + chartModel.dimensions.plotWidth}
                          y2={row.y}
                          stroke={timelineColors.axisColor}
                          strokeWidth={1}
                        />
                        {typeScale.labelMode === "top" ? (
                          // Narrow layout: label rides above its lane so the plot can
                          // use the full width instead of a wide left gutter.
                          <text
                            className="patient-timeline-row-label"
                            x={chartModel.dimensions.plotLeft}
                            y={row.top + chartModel.dimensions.rowHeight * 0.22}
                            textAnchor="start"
                            fill={timelineColors.textColor}
                            fontSize={typeScale.rowLabelFont}
                            fontWeight="600"
                          >
                            {`${row.type} (${row.count})`}
                          </text>
                        ) : (
                          <text
                            className="patient-timeline-row-label"
                            x={chartModel.dimensions.plotLeft - 10}
                            y={row.y + 4}
                            textAnchor="end"
                            fill={timelineColors.textColor}
                            fontSize={typeScale.rowLabelFont}
                            fontWeight="500"
                          >
                            {`${row.type} (${row.count}):`}
                          </text>
                        )}
                      </g>
                    ))}

                    <TimelineAxis
                      ticks={displayTicks}
                      x1={chartModel.dimensions.plotLeft}
                      x2={chartModel.dimensions.plotLeft + chartModel.dimensions.plotWidth}
                      y={axisY}
                      tickSize={5}
                      labelOffset={typeScale.tickLabelOffset}
                      lineColor={timelineColors.axisColor}
                      textColor={timelineColors.textColor}
                      lineWidth={1.2}
                      fontSize={typeScale.tickFont}
                      testId="document-timeline-detail-axis"
                      labelClassName="patient-timeline-tick-label"
                    />

                    {typeScale.labelMode === "left" ? (
                      <text
                        className="patient-timeline-axis-title"
                        x={chartModel.dimensions.plotLeft - 38}
                        y={axisY + typeScale.tickLabelOffset}
                        textAnchor="end"
                        fill={timelineColors.textColor}
                        fontSize={typeScale.axisTitleFont}
                        fontWeight="600"
                      >
                        Date
                      </text>
                    ) : null}

                    <TimelineOverviewStrip
                      plotLeft={chartModel.dimensions.plotLeft}
                      plotWidth={chartModel.dimensions.plotWidth}
                      top={overviewTop}
                      rows={overviewRows}
                      viewport={viewport}
                      onViewportChange={setViewport}
                      minWindowRatio={minWindowRatio}
                      domainStart={dateDomain.startDate}
                      domainEnd={dateDomain.endDate}
                      tickCount={typeScale.tickCount}
                      compact={typeScale.compact}
                      fontSize={typeScale.tickFont}
                      clientToX={clientToSvgX}
                      labels={OVERVIEW_STRIP_LABELS}
                      testIdPrefix="document-timeline"
                      className="patient-document-timeline-overview"
                      labelClassName="patient-timeline-overview-label"
                    />

                    <g>
                      {/* Hit areas are wider than the gap between stacked dots, so they
                          all sit under the dots: a click on a dot opens that document. */}
                      {visiblePoints.map((point) => (
                        <circle
                          key={`hitbox:${point.id}`}
                          clipPath={`url(#${clipPathId})`}
                          className="patient-timeline-point-hitbox"
                          cx={point.screenX}
                          cy={point.y}
                          r={Math.max(12, typeScale.selectedRingRadius + 2)}
                          fill="transparent"
                          pointerEvents="all"
                          aria-hidden="true"
                          style={{ cursor: "pointer" }}
                          onClick={() => handleActivateMarker(point)}
                        />
                      ))}
                      {/* From a collapsed stack's first document to its last: its marker is only in
                          the middle of them. Left out where the marker covers them all. Under every
                          marker, so that it crosses no number. */}
                      {visiblePoints
                        .filter(
                          ({ documents, firstX, lastX }) =>
                            documents &&
                            viewport.zoom * (lastX - firstX) > dimensions.collapsedStackSpacing
                        )
                        .map((point) => (
                          <line
                            key={`span:${point.id}`}
                            className="patient-timeline-stack-span"
                            clipPath={`url(#${clipPathId})`}
                            x1={transformX(point.firstX)}
                            x2={transformX(point.lastX)}
                            y1={point.y}
                            y2={point.y}
                            stroke={timelineColors.episodeColor(
                              point.episodeLabel,
                              point.episodeColor
                            )}
                            strokeWidth={3}
                            pointerEvents="none"
                            aria-hidden="true"
                          />
                        ))}
                      {visiblePoints.map((point) => {
                        const { documents } = point;
                        const isSelected = (documents || [point]).some(
                          ({ id }) => id === selectedDocumentId
                        );
                        const relevantCount = SHOW_DOCUMENT_RINGS
                          ? (documents || [point]).filter(
                              ({ id }) => relatedIdSet.has(id) || eventRelatedIdSet.has(id)
                            ).length
                          : 0;
                        const isRelevant = relevantCount > 0;
                        const pointX = point.screenX;
                        const isInRange = pointX >= plotLeft && pointX <= plotLeft + plotWidth;
                        const pointLabel = documents
                          ? getStackAriaLabel(point, { selectedDocumentId, relevantCount })
                          : getPointAriaLabel(point, { isRelevant });
                        const singleRadius = isSelected
                          ? typeScale.selectedRadius
                          : typeScale.pointRadius;
                        const markerPath = getEpisodeMarkerPath(
                          point.episodeLabel,
                          documents ? typeScale.stackRadius : singleRadius,
                          { forNumber: Boolean(documents) }
                        );
                        const markerColor = timelineColors.episodeColor(
                          point.episodeLabel,
                          point.episodeColor
                        );

                        return (
                          <g
                            key={`point:${point.id}`}
                            clipPath={`url(#${isInRange ? edgeClipPathId : clipPathId})`}
                          >
                            {isRelevant ? (
                              <circle
                                className="patient-timeline-relevant-ring"
                                data-document-id={point.id}
                                cx={pointX}
                                cy={point.y}
                                r={
                                  isSelected
                                    ? typeScale.selectedRingRadius + 4
                                    : typeScale.eventRelatedRingRadius
                                }
                                fill="none"
                                stroke={timelineColors.eventRelatedStrokeColor}
                                strokeWidth={2}
                                pointerEvents="none"
                                aria-hidden="true"
                              />
                            ) : null}

                            {SHOW_DOCUMENT_RINGS && isSelected ? (
                              // Prominent hollow ring marking the document currently
                              // open in the viewer — ~3x a normal dot so it's easy to
                              // spot, but see-through so it never hides neighbors.
                              <circle
                                cx={pointX}
                                cy={point.y}
                                r={typeScale.selectedRingRadius}
                                fill="none"
                                stroke={selectedMarkerColor}
                                strokeWidth={2.25}
                                pointerEvents="none"
                              />
                            ) : null}

                            {isSelected ? (
                              // The open document's outline. It stands clear of the marker, so it
                              // shows around the darkest and the lightest episode color alike.
                              <path
                                className="patient-timeline-selected-outline"
                                d={markerPath}
                                transform={`translate(${pointX} ${point.y})`}
                                fill="none"
                                stroke={selectedMarkerColor}
                                strokeWidth={SELECTED_OUTLINE_WIDTH}
                                strokeLinejoin="round"
                                pointerEvents="none"
                                aria-hidden="true"
                              />
                            ) : null}

                            <path
                              className="patient-timeline-point"
                              data-document-id={point.id}
                              data-document-count={documents?.length || 1}
                              data-episode={point.episodeLabel}
                              data-relevant={isRelevant ? "true" : "false"}
                              data-selected={isSelected ? "true" : "false"}
                              data-x={pointX}
                              d={markerPath}
                              transform={`translate(${pointX} ${point.y})`}
                              fill={markerColor}
                              stroke={
                                isRelevant
                                  ? timelineColors.eventRelatedStrokeColor
                                  : timelineColors.pointStrokeColor
                              }
                              strokeLinejoin="round"
                              strokeWidth={isSelected ? 2 : isRelevant ? 1.4 : 1}
                              tabIndex={0}
                              role="button"
                              aria-label={pointLabel}
                              aria-haspopup={documents ? "menu" : undefined}
                              style={{ cursor: "pointer" }}
                              onFocus={() => {
                                focusedDocumentRef.current = point.id;
                              }}
                              onBlur={() => {
                                focusedDocumentRef.current = "";
                              }}
                              onClick={(event) => handleActivateMarker(point, event.currentTarget)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  if (!documents) {
                                    onSelectDocument?.(point.id);
                                  } else if (event.key === "Enter") {
                                    openStackMenu(documents, event.currentTarget);
                                  }
                                }
                              }}
                              onKeyUp={(event) => {
                                // Not on the way down: letting go of Space would then choose the
                                // list's first document.
                                if (documents && event.key === " ") {
                                  openStackMenu(documents, event.currentTarget);
                                }
                              }}
                            >
                              <title>{pointLabel}</title>
                            </path>

                            {documents ? (
                              // The outline, in the marker's own color, keeps the number readable
                              // where a shape is narrower than it.
                              <text
                                className="patient-timeline-stack-count"
                                x={pointX}
                                y={point.y}
                                dy={typeScale.stackFont * getEpisodeCountOffset(point.episodeLabel)}
                                textAnchor="middle"
                                fontSize={typeScale.stackFont}
                                fontWeight="700"
                                fill={timelineColors.episodeTextColor(markerColor)}
                                stroke={markerColor}
                                strokeWidth={3}
                                strokeLinejoin="round"
                                paintOrder="stroke"
                                pointerEvents="none"
                                aria-hidden="true"
                              >
                                {documents.length}
                              </text>
                            ) : null}
                          </g>
                        );
                      })}
                    </g>
                  </svg>
                </Box>
                {typeScale.compact ? sliderLink : null}

                {/* Outside the chart, whose own keys would act on the menu's. */}
                <DocumentStackMenu
                  open={stackMenu.open}
                  documents={stackMenu.documents}
                  position={stackMenu.position}
                  selectedDocumentId={selectedDocumentId}
                  onClose={closeStackMenu}
                  onSelect={(documentId) => {
                    closeStackMenu();
                    onSelectDocument?.(documentId);
                  }}
                />

                <Typography variant="caption" color="text.secondary" sx={visuallyHiddenSx}>
                  Click a point to load that document (Tab + Enter/Space for keyboard selection).
                  A point with a number stands for that many documents and lists them.
                  Use the zoom buttons, the + and − keys, or the handles on the overview strip below
                  the chart to choose the date range; drag the chart or press ←/→ to pan. The
                  overview strip always shows the full date range, and its handles respond to ←/→,
                  Home, and End. Scrolling moves through the patient view.
                </Typography>
              </>
            ) : (
              <Typography variant="caption" color="text.secondary">
                Timeline chart is hidden because all documents share one timestamp. Use the episode
                dropdowns to select documents.
              </Typography>
            )}
          </Stack>
        )}
      </CardContent>
        </>
      ) : null}
    </Card>
  );
}

PatientDocumentsCard.propTypes = {
  timelineData: PropTypes.shape({
    reportData: PropTypes.arrayOf(PropTypes.object),
    reportTypes: PropTypes.arrayOf(PropTypes.string),
    episodeCounts: PropTypes.object,
  }),
  selectedDocumentId: PropTypes.string,
  relatedDocumentIds: PropTypes.arrayOf(PropTypes.string),
  eventRelatedDocumentIds: PropTypes.arrayOf(PropTypes.string),
  onSelectDocument: PropTypes.func,
  onResetSelection: PropTypes.func,
  embedded: PropTypes.bool,
  expanded: PropTypes.bool,
  onToggleExpanded: PropTypes.func,
  collapsiblePanelId: PropTypes.string,
  sectionLabel: PropTypes.string,
};
