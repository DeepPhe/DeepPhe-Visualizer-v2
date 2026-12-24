import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  Popover,
  Slider,
  Stack,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import {
  GROUP_FAMILY_BY_NAME,
  buildConfidenceHistogram,
  buildDocumentMentionData,
  buildLegendEntries,
  buildMentionHighlightModel,
  fadeHighlightColor,
} from "../../utils/patientView/documentMentions";
import {
  getMarkEdgeColor,
  getOverlaySurface,
  getReadableTextColor,
  getSeamColor,
} from "../../utils/colorContrast";
import { EPISODE_COLORS, normalizeEpisodeLabel } from "../../utils/patientView/timelineChartLayout";
import { getTimelineSvgColors } from "./PatientDocumentsCard";
import SectionCollapseToggle from "./SectionCollapseToggle";
import EpisodeMarkerIcon from "./timeline/EpisodeMarker";
import { formatDisplayDate } from "../../utils/patientView/displayDate";
import BelowLevelNotice from "./BelowLevelNotice";
import {
  CONFIDENCE_FILTER_HELP,
  CONFIDENCE_FILTER_HELP_LABEL,
  describeBelowLevelHeading,
} from "../../constants/uiExplanations";
import { TYPE, typePx } from "../../constants/typography";
import { useTextScale } from "../../utils/textSize";
import { estimateLabelWidth } from "../../utils/patientView/timelineViewport";

const DEFAULT_GROUP_COLOR = fadeHighlightColor("#e0e0e0");
// One shared box for the "Concepts in Document" header controls (toggle + buttons) so they
// are the same height, never wrap their label, and ignore per-theme padding overrides.
const CONCEPT_HEADER_CONTROL_SX = {
  height: "max(24px, 1.625rem)",
  minWidth: 0,
  px: 1,
  py: 0,
  fontSize: TYPE.axisTick.fontSize,
  lineHeight: 1,
  whiteSpace: "nowrap",
  textTransform: "none",
};
// Mentions of a switched-off group: "lightgrey", as in the original viewer.
const GREYED_MENTION_COLOR = "#d3d3d3";
// Concept column / text divider (wide layout). The widths are for 100% text size.
const COLUMN_DIVIDER_WIDTH = 14;
const COLUMN_DEFAULT_PERCENT = 100 / 3;
const COLUMN_MIN_LEFT_PX = 240;
const COLUMN_MIN_RIGHT_PX = 320;
const COLUMN_KEY_STEP_PERCENT = 2;
// One press of the narrower/wider buttons, the way to resize without dragging (WCAG 2.5.7).
const COLUMN_BUTTON_STEP_PERCENT = 5;
const COLUMN_STORAGE_KEY = "dphe.documentViewer.conceptColumnPercent";
const MIN_CONFIDENCE_PERCENT = 0;
const MAX_CONFIDENCE_PERCENT = 100;
const CONFIDENCE_STEP_PERCENT = 1;
// Red on white (5.6:1). Fixed, like the chip fills: theme reds are hard to see on some of them.
const NEGATED_MARK_COLOR = "#c62828";
const CONCEPT_TOOLTIP_MAX_WIDTH = 480;
const CONCEPT_TOOLTIP_MIN_WIDTH = 240;
// Room the tooltip needs beside its content: gap to the column, its padding, a little slack.
const CONCEPT_TOOLTIP_CHROME = 40;
const EMPTY_RECT = { top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 };

// Viewer settings that outlive one document and one opening of the drawer. A group is on unless
// it is listed in disabledGroups, so a group missing from a document keeps its state.
export const DEFAULT_VIEWER_SETTINGS = Object.freeze({
  activeTab: 0,
  conceptGrouping: "byLabel",
  disabledGroups: Object.freeze([]),
  // Lists the concepts below the confidence level, which are hidden otherwise.
  showsBelowLevel: false,
});

const GROUP_FAMILY_ORDER = [
  "Anatomy",
  "Device",
  "Finding",
  "Disorder",
  "Severity",
  "Attribute",
  "Intervention",
];

const GROUP_FAMILY_RANK = GROUP_FAMILY_ORDER.reduce((accumulator, familyName, index) => {
  accumulator[familyName] = index;
  return accumulator;
}, {});

function clamp(value, minValue, maxValue) {
  return Math.min(maxValue, Math.max(minValue, value));
}

function sortGroupNames(groupNames = []) {
  return [...groupNames].sort((leftGroupName, rightGroupName) => {
    const leftFamily = GROUP_FAMILY_BY_NAME[leftGroupName];
    const rightFamily = GROUP_FAMILY_BY_NAME[rightGroupName];
    const leftRank = Number.isFinite(GROUP_FAMILY_RANK[leftFamily])
      ? GROUP_FAMILY_RANK[leftFamily]
      : Number.POSITIVE_INFINITY;
    const rightRank = Number.isFinite(GROUP_FAMILY_RANK[rightFamily])
      ? GROUP_FAMILY_RANK[rightFamily]
      : Number.POSITIVE_INFINITY;

    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }

    return leftGroupName.localeCompare(rightGroupName, undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
}

function humanizeMetadataKey(value) {
  return String(value || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (character) => character.toUpperCase());
}

function formatMetadataValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => formatMetadataValue(item)).filter(Boolean).join(", ");
  }
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch (_error) {
      return String(value);
    }
  }
  return String(value ?? "").trim();
}

function buildConfidenceSummary(mentionRecords = []) {
  const confidenceValues = mentionRecords
    .map((record) => Number(record?.confidencePercent))
    .filter(Number.isFinite);
  if (confidenceValues.length === 0) {
    return "Unknown";
  }

  const highest = Math.max(...confidenceValues);
  const lowest = Math.min(...confidenceValues);
  if (highest === lowest) {
    return `${highest}%`;
  }

  const average = Math.round(
    confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length
  );
  return `${highest}% highest · ${average}% average · ${lowest}–${highest}% range`;
}

function ConceptMetadataRow({ label, value }) {
  if (!String(value ?? "").trim()) {
    return null;
  }

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "7rem minmax(0, 1fr)", gap: 1 }}>
      <Typography component="dt" variant="caption" sx={{ m: 0, fontWeight: 600, color: "inherit" }}>
        {label}
      </Typography>
      <Typography
        component="dd"
        variant="caption"
        sx={{ m: 0, color: "inherit", overflowWrap: "anywhere" }}
      >
        {value}
      </Typography>
    </Box>
  );
}

ConceptMetadataRow.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};

function ConceptDetailsTooltip({
  conceptRow,
  concept = {},
  mentionRecords = [],
  documentText = "",
  width = undefined,
}) {
  const conceptName = String(concept?.name || "").trim();
  const preferredText = String(concept?.preferredText || "").trim();
  const confidenceSummary = buildConfidenceSummary(mentionRecords);
  const handledKeys = new Set([
    "id",
    "name",
    "preferredText",
    "classUri",
    "dpheGroup",
    "mentionIds",
    "confidence",
    "negated",
    "uncertain",
    "historic",
  ]);
  const additionalMetadata = Object.entries(concept || {})
    .filter(([key, value]) => {
      if (handledKeys.has(key) || value == null) {
        return false;
      }
      return Boolean(formatMetadataValue(value));
    })
    .map(([key, value]) => ({
      key,
      label: humanizeMetadataKey(key),
      value: formatMetadataValue(value),
    }));

  return (
    <Box
      sx={{ width: width ? `${width}px` : "min(480px, 80vw)", py: 0.25 }}
      data-testid="concept-details-tooltip"
    >
      <Typography component="p" variant="subtitle2" sx={{ color: "inherit", mb: 0.75 }}>
        {conceptRow.label}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: "grid", gap: 0.35 }}>
        <ConceptMetadataRow label="Name" value={conceptName || conceptRow.label} />
        {preferredText && preferredText !== conceptName ? (
          <ConceptMetadataRow label="Preferred text" value={preferredText} />
        ) : null}
        <ConceptMetadataRow label="Semantic group" value={conceptRow.group || "Unknown"} />
        <ConceptMetadataRow label="Negated" value={conceptRow.negated ? "Yes" : ""} />
        <ConceptMetadataRow label="Concept Confidence" value={`${conceptRow.conceptConfidencePercent ?? 0}%`} />
        <ConceptMetadataRow label="Mention confidence" value={confidenceSummary} />
        <ConceptMetadataRow label="Document Mention Count" value={conceptRow.mentionCount} />
        <ConceptMetadataRow label="Patient Mention Count" value={conceptRow.patientMentionCount ?? 0} />
        <ConceptMetadataRow label="Concept ID" value={conceptRow.conceptId} />
        <ConceptMetadataRow label="Class URI" value={conceptRow.classUri} />
        {additionalMetadata.map((entry) => (
          <ConceptMetadataRow key={entry.key} label={entry.label} value={entry.value} />
        ))}
      </Box>

      {mentionRecords.length > 0 ? (
        <Box sx={{ mt: 1 }}>
          <Divider sx={{ borderColor: "rgba(255,255,255,0.3)", mb: 0.75 }} />
          <Typography variant="caption" sx={{ color: "inherit", fontWeight: 600 }}>
            Linked mentions
          </Typography>
          <Stack spacing={0.75} sx={{ mt: 0.5 }}>
            {mentionRecords.map((mention, index) => {
              const mentionText = String(documentText || "")
                .slice(mention.begin, mention.end)
                .replace(/\s+/g, " ")
                .trim();
              // Only the flags DeepPhe set. A flag that is not set has no name in its output.
              const mentionFlags = [
                mention.negated ? "Negated" : null,
                mention.uncertain ? "Uncertain" : null,
                mention.historic ? "Historic" : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <Box
                  key={mention.mentionId || `${conceptRow.conceptId}-${index}`}
                  sx={{ pl: 1, borderLeft: "2px solid rgba(255,255,255,0.45)" }}
                >
                  <Typography variant="caption" sx={{ display: "block", color: "inherit", fontWeight: 600 }}>
                    {`${index + 1}. ${mentionText || "Mention"} — ${mention.confidencePercent}%`}
                  </Typography>
                  {mentionFlags ? (
                    <Typography variant="caption" sx={{ display: "block", color: "inherit" }}>
                      {mentionFlags}
                    </Typography>
                  ) : null}
                  <Typography
                    variant="caption"
                    sx={{ display: "block", color: "inherit", opacity: 0.85, overflowWrap: "anywhere" }}
                  >
                    {`Offsets ${mention.begin}–${mention.end} · ID ${mention.mentionId}`}
                  </Typography>
                </Box>
              );
            })}
          </Stack>
        </Box>
      ) : null}
    </Box>
  );
}

ConceptDetailsTooltip.propTypes = {
  conceptRow: PropTypes.shape({
    conceptId: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    classUri: PropTypes.string,
    group: PropTypes.string,
    negated: PropTypes.bool,
    mentionCount: PropTypes.number,
    patientMentionCount: PropTypes.number,
    conceptConfidencePercent: PropTypes.number,
  }).isRequired,
  concept: PropTypes.object,
  mentionRecords: PropTypes.arrayOf(PropTypes.object),
  documentText: PropTypes.string,
  width: PropTypes.number,
};

function TabPanel({ value, index, children = null }) {
  if (value !== index) {
    return null;
  }

  return (
    <Box
      role="tabpanel"
      id={`document-viewer-tabpanel-${index}`}
      aria-labelledby={`document-viewer-tab-${index}`}
    >
      {children}
    </Box>
  );
}

TabPanel.propTypes = {
  value: PropTypes.number.isRequired,
  index: PropTypes.number.isRequired,
  children: PropTypes.node,
};

function ConfidenceHistogram({
  buckets = [],
  groupNames = [],
  groupColorByName = {},
  minConfidencePercent = MIN_CONFIDENCE_PERCENT,
  onConfidenceChange,
}) {
  const theme = useTheme();
  const chartRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  // Laid out at the box's own width, so that its text is never shrunk to fit a narrow column, and
  // drawn larger as a whole over 100% text size.
  const textScale = useTextScale();
  const chartScale = Math.max(1, textScale);
  const [boxWidth, setBoxWidth] = useState(360);
  useEffect(() => {
    const box = chartRef.current;
    if (!box || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(() => setBoxWidth(box.clientWidth || 360));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const chartWidth = boxWidth / chartScale;
  const chartHeight = 220;
  const tickFont = typePx(TYPE.axisTick, textScale / chartScale);
  const margin = { top: 12, right: 16, bottom: 36, left: 44 };
  const plotLeft = margin.left;
  const plotTop = margin.top;
  const plotWidth = chartWidth - margin.left - margin.right;
  const plotHeight = chartHeight - margin.top - margin.bottom;
  const visibleBuckets = useMemo(
    () =>
      buckets.filter(
        (bucket) => Number(bucket?.binEnd) * 100 > MIN_CONFIDENCE_PERCENT
      ),
    [buckets]
  );

  const sortedGroupNames = useMemo(() => {
    const nextNames = new Set(groupNames);
    visibleBuckets.forEach((bucket) => {
      Object.keys(bucket?.conceptCounts || {}).forEach((groupName) => {
        if (groupName) {
          nextNames.add(groupName);
        }
      });
    });
    return sortGroupNames([...nextNames]);
  }, [groupNames, visibleBuckets]);

  const bucketTotals = useMemo(
    () =>
      visibleBuckets.map((bucket) =>
        sortedGroupNames.reduce((sum, groupName) => sum + Number(bucket?.conceptCounts?.[groupName] || 0), 0)
      ),
    [sortedGroupNames, visibleBuckets]
  );

  const maxConceptCount = Math.max(1, ...bucketTotals);
  const bucketWidth = plotWidth / Math.max(1, visibleBuckets.length || 1);
  const barWidth = Math.max(3, bucketWidth - 3);
  // In a narrow column, only every second or third tick is labeled, so the labels never touch.
  const labelStep = Math.max(1, Math.ceil((estimateLabelWidth("50%", tickFont) + 6) / bucketWidth));
  const confidenceRange = MAX_CONFIDENCE_PERCENT - MIN_CONFIDENCE_PERCENT;
  const normalizedThreshold =
    (clamp(
      minConfidencePercent,
      MIN_CONFIDENCE_PERCENT,
      MAX_CONFIDENCE_PERCENT
    ) -
      MIN_CONFIDENCE_PERCENT) /
    confidenceRange;
  const thresholdX = plotLeft + normalizedThreshold * plotWidth;

  const readPercentFromClientX = useCallback(
    (clientX) => {
      const containerRect = chartRef.current?.getBoundingClientRect();
      if (!containerRect || containerRect.width <= 0) {
        return clamp(
          minConfidencePercent,
          MIN_CONFIDENCE_PERCENT,
          MAX_CONFIDENCE_PERCENT
        );
      }

      const svgX = ((clientX - containerRect.left) / containerRect.width) * chartWidth;
      const clampedX = clamp(svgX, plotLeft, plotLeft + plotWidth);
      const ratio = (clampedX - plotLeft) / plotWidth;
      const confidencePercent = MIN_CONFIDENCE_PERCENT + ratio * confidenceRange;
      return (
        Math.round(confidencePercent / CONFIDENCE_STEP_PERCENT) *
        CONFIDENCE_STEP_PERCENT
      );
    },
    [chartWidth, confidenceRange, minConfidencePercent, plotLeft, plotWidth]
  );

  const updateConfidenceFromClientX = useCallback(
    (clientX) => {
      if (typeof onConfidenceChange !== "function") {
        return;
      }
      onConfidenceChange(readPercentFromClientX(clientX));
    },
    [onConfidenceChange, readPercentFromClientX]
  );

  useEffect(() => {
    if (!isDragging) {
      return undefined;
    }

    const handleMouseMove = (event) => {
      updateConfidenceFromClientX(event.clientX);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, updateConfidenceFromClientX]);

  const handleMouseDown = (event) => {
    event.preventDefault();
    updateConfidenceFromClientX(event.clientX);
    setIsDragging(true);
  };

  return (
    <Box>
      <Box
        ref={chartRef}
        onMouseDown={handleMouseDown}
        sx={{
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          backgroundColor: "background.paper",
          cursor: isDragging ? "grabbing" : "crosshair",
          userSelect: "none",
        }}
      >
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          width="100%"
          height={chartHeight * chartScale}
          aria-label="Concept confidence histogram"
          role="img"
        >
          <line
            x1={plotLeft}
            y1={plotTop}
            x2={plotLeft}
            y2={plotTop + plotHeight}
            stroke="#8f8f8f"
            strokeWidth="1"
          />
          <line
            x1={plotLeft}
            y1={plotTop + plotHeight}
            x2={plotLeft + plotWidth}
            y2={plotTop + plotHeight}
            stroke="#8f8f8f"
            strokeWidth="1"
          />

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = plotTop + plotHeight - ratio * plotHeight;
            const tickValue = Math.round(ratio * maxConceptCount);
            return (
              <g key={`y-tick-${ratio}`}>
                <line x1={plotLeft - 4} y1={y} x2={plotLeft} y2={y} stroke="#8f8f8f" strokeWidth="1" />
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotLeft + plotWidth}
                  y2={y}
                  stroke="#f1f1f1"
                  strokeWidth="1"
                />
                <text x={plotLeft - 6} y={y + 3} textAnchor="end" fontSize={tickFont} fill="#666">
                  {tickValue}
                </text>
              </g>
            );
          })}

          {visibleBuckets.map((bucket, bucketIndex) => {
            const barLeft = plotLeft + bucketIndex * bucketWidth + (bucketWidth - barWidth) / 2;
            const isFilteredOut = bucket.binEnd * 100 <= minConfidencePercent;
            const barOpacity = isFilteredOut ? 0.3 : 1;
            let yCursor = plotTop + plotHeight;

            return (
              <g key={`bucket-${bucket.bucket}`}>
                {sortedGroupNames.map((groupName) => {
                  const count = Number(bucket?.conceptCounts?.[groupName] || 0);
                  if (count <= 0) {
                    return null;
                  }

                  const barHeight = (count / maxConceptCount) * plotHeight;
                  yCursor -= barHeight;

                  return (
                    <rect
                      key={`bucket-${bucket.bucket}-${groupName}`}
                      x={barLeft}
                      y={yCursor}
                      width={barWidth}
                      height={barHeight}
                      fill={groupColorByName[groupName] || DEFAULT_GROUP_COLOR}
                      stroke={getMarkEdgeColor(
                        theme,
                        groupColorByName[groupName] || DEFAULT_GROUP_COLOR
                      )}
                      strokeWidth={1}
                      opacity={barOpacity}
                    />
                  );
                })}

              </g>
            );
          })}

          {Array.from({ length: visibleBuckets.length + 1 }, (_unused, index) => {
            const x = plotLeft + index * bucketWidth;
            const label =
              index === 0
                ? `${MIN_CONFIDENCE_PERCENT}%`
                : visibleBuckets[index - 1]?.bucket;

            return (
              <g key={`confidence-tick-${label}`}>
                <line
                  x1={x}
                  y1={plotTop + plotHeight}
                  x2={x}
                  y2={plotTop + plotHeight + 4}
                  stroke="#8f8f8f"
                  strokeWidth="1"
                />
                {index % labelStep === 0 ? (
                  <text
                    x={x}
                    y={plotTop + plotHeight + 16}
                    textAnchor="middle"
                    fontSize={tickFont}
                    fill="#666"
                  >
                    {label}
                  </text>
                ) : null}
              </g>
            );
          })}

          <line
            x1={thresholdX}
            y1={plotTop}
            x2={thresholdX}
            y2={plotTop + plotHeight}
            stroke="#1976d2"
            strokeWidth="2"
          />
          <circle cx={thresholdX} cy={plotTop + plotHeight + 2} r="4" fill="#1976d2" />

          <text
            x={16}
            y={plotTop + plotHeight / 2}
            transform={`rotate(-90 16 ${plotTop + plotHeight / 2})`}
            textAnchor="middle"
            fontSize={tickFont}
            fill="#666"
          >
            Concepts
          </text>
          <text
            x={plotLeft + plotWidth / 2}
            y={chartHeight - 4}
            textAnchor="middle"
            fontSize={tickFont}
            fill="#666"
          >
            Concept confidence
          </text>
        </svg>
      </Box>
    </Box>
  );
}

ConfidenceHistogram.propTypes = {
  buckets: PropTypes.arrayOf(
    PropTypes.shape({
      bucket: PropTypes.string,
      binStart: PropTypes.number,
      binEnd: PropTypes.number,
      conceptCounts: PropTypes.object,
    })
  ),
  groupNames: PropTypes.arrayOf(PropTypes.string),
  groupColorByName: PropTypes.object,
  minConfidencePercent: PropTypes.number,
  onConfidenceChange: PropTypes.func,
};

function toConceptIds(value) {
  return [...new Set((Array.isArray(value) ? value : []).map((item) => String(item || "").trim()).filter(Boolean))];
}

function getSelectionKey(conceptIds) {
  return toConceptIds(conceptIds).join("|");
}

// Popper anchor for a chip's tooltip: level with the chip and as wide as the concept column, so a
// "right-start" tooltip opens beside the column, never over the neighbouring chips.
function createChipAnchor(columnRef) {
  const anchor = {
    // The chip; set when it is hovered, focused or touched.
    contextElement: undefined,
    getBoundingClientRect: () => {
      const column = columnRef.current?.getBoundingClientRect() || EMPTY_RECT;
      const chip = anchor.contextElement?.getBoundingClientRect() || column;
      return {
        x: column.left,
        y: chip.top,
        left: column.left,
        right: column.right,
        width: column.width,
        top: chip.top,
        bottom: chip.bottom,
        height: chip.height,
      };
    },
  };
  return anchor;
}

/** The open document's episode, with the marker it has on the Patient Document Timeline. */
function DocumentEpisode({ episode }) {
  const theme = useTheme();
  if (!String(episode || "").trim()) {
    return null;
  }

  const label = normalizeEpisodeLabel(episode);
  const colors = getTimelineSvgColors(theme);
  return (
    <Box
      component="span"
      data-testid="document-viewer-episode"
      sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
    >
      <EpisodeMarkerIcon
        episodeLabel={label}
        color={colors.episodeColor(label, EPISODE_COLORS[label] || EPISODE_COLORS.Unknown)}
        strokeColor={colors.pointStrokeColor}
      />
      <Typography
        component="span"
        variant="caption"
        sx={{ lineHeight: 1.4, color: "text.secondary" }}
      >
        {label === "Unknown" ? "Episode unknown" : `Episode: ${label}`}
      </Typography>
    </Box>
  );
}

DocumentEpisode.propTypes = { episode: PropTypes.string };

function SelectionSummary({ context }) {
  if (!context) {
    return null;
  }

  const isUnknownValue = (value) =>
    /^(unknown|n\/a|na|none|null|-)$/i.test(String(value || "").trim());

  const formatDocumentType = (value) => {
    const normalized = String(value || "").trim();
    if (!normalized) return "";
    if (isUnknownValue(normalized)) {
      return "Document type unknown";
    }
    return normalized;
  };

  const segments = [];

  const push = (text, variant = "normal") => {
    const normalized = String(text || "").trim();
    if (normalized) {
      segments.push({ text: normalized, variant });
    }
  };

  switch (context.source) {
    case "auto":
      push("Auto-selected", "muted");
      push("most recent document", "muted");
      if (context.documentType) push(formatDocumentType(context.documentType), "meta");
      if (context.documentDate) push(formatDisplayDate(context.documentDate), "meta");
      break;

    case "timeline":
      push("Timeline", "muted");
      if (context.documentType) push(formatDocumentType(context.documentType), "accent");
      if (context.documentDate) push(formatDisplayDate(context.documentDate), "meta");
      break;

    case "fact": {
      push(context.isTumorLevel ? "Tumor fact" : "Cancer fact", "muted");
      if (context.cancerIndex != null) {
        push(
          context.tumorIndex != null
            ? `Cancer ${context.cancerIndex} · Tumor ${context.tumorIndex}`
            : `Cancer ${context.cancerIndex}`,
          "accent"
        );
      }
      if (context.categoryName) push(context.categoryName, "meta");
      if (context.prettyName) push(context.prettyName, "strong");
      if (context.documentType) push(formatDocumentType(context.documentType), "meta");
      if (context.documentDate) push(formatDisplayDate(context.documentDate), "meta");
      break;
    }

    case "related-document": {
      push("Linked document", "muted");
      if (context.cancerIndex != null) {
        push(
          context.tumorIndex != null
            ? `Cancer ${context.cancerIndex} · Tumor ${context.tumorIndex}`
            : `Cancer ${context.cancerIndex}`,
          "accent"
        );
      }
      if (context.categoryName) push(context.categoryName, "meta");
      if (context.prettyName) push(context.prettyName, "strong");
      if (context.documentType) push(formatDocumentType(context.documentType), "meta");
      if (context.documentDate) push(formatDisplayDate(context.documentDate), "meta");
      break;
    }

    case "summary": {
      push("Patient summary", "muted");
      if (context.categoryName) push(context.categoryName, "meta");
      if (context.prettyName) push(context.prettyName, "strong");
      if (context.documentType) push(formatDocumentType(context.documentType), "meta");
      if (context.documentDate) push(formatDisplayDate(context.documentDate), "meta");
      const rawConfidence = Number(context.documentConfidence);
      const confidenceText =
        Number.isFinite(rawConfidence) && rawConfidence > 0
          ? `${Math.round((rawConfidence > 1 ? rawConfidence / 100 : rawConfidence) * 100)}% confidence`
          : "";
      const sourcesText = Number(context.documentCount) > 1 ? `${context.documentCount} sources` : "";
      const summaryTail = [confidenceText, sourcesText].filter(Boolean).join(" · ");
      if (summaryTail) push(summaryTail, "muted");
      break;
    }

    default:
      break;
  }

  if (segments.length === 0) {
    return null;
  }

  return (
    <Box
      component="span"
      sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.4, mt: 0.15 }}
    >
      <Typography
        component="span"
        variant="caption"
        sx={{ lineHeight: 1.4, color: "text.secondary", fontWeight: 600 }}
      >
        breadcrumb:
      </Typography>
      {segments.map((segment, index) => (
        <React.Fragment key={index}>
          <Typography
            component="span"
            variant="caption"
            aria-hidden="true"
            sx={{ color: "text.disabled", lineHeight: 1, userSelect: "none" }}
          >
            ·
          </Typography>
          <Typography
            component="span"
            variant="caption"
            sx={{
              lineHeight: 1.4,
              color:
                segment.variant === "muted"
                  ? "text.secondary"
                  : segment.variant === "accent"
                  ? "primary.main"
                  : segment.variant === "strong"
                  ? "text.primary"
                  : "text.secondary",
              fontWeight:
                segment.variant === "strong" || segment.variant === "accent" ? 600 : 400,
            }}
          >
            {segment.text}
          </Typography>
        </React.Fragment>
      ))}
    </Box>
  );
}

SelectionSummary.propTypes = {
  context: PropTypes.shape({
    source: PropTypes.oneOf(["auto", "timeline", "fact", "related-document", "summary"]),
    documentType: PropTypes.string,
    documentDate: PropTypes.string,
    categoryName: PropTypes.string,
    prettyName: PropTypes.string,
    isTumorLevel: PropTypes.bool,
    cancerIndex: PropTypes.number,
    tumorIndex: PropTypes.number,
    documentCount: PropTypes.number,
    documentConfidence: PropTypes.number,
  }),
};

function readStoredColumnPercent() {
  try {
    const stored = Number(window.localStorage.getItem(COLUMN_STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 && stored < 100 ? stored : null;
  } catch (_error) {
    return null;
  }
}

function writeStoredColumnPercent(value) {
  try {
    if (value === null) {
      window.localStorage.removeItem(COLUMN_STORAGE_KEY);
    } else {
      window.localStorage.setItem(COLUMN_STORAGE_KEY, String(value));
    }
  } catch (_error) {
    // localStorage unavailable; the width just does not persist.
  }
}

// The concept column sits beside the text from the "md" width up. Larger text needs a wider window.
function useWideLayoutQueries() {
  const { breakpoints } = useTheme();
  const width = breakpoints.values.md * Math.max(1, useTextScale());
  return { wide: breakpoints.up(width), narrow: breakpoints.down(width) };
}

// Visible counts and confidence for the selected concepts. Scrolls when many are selected.
function SelectedConceptDetails({ rows = [], conceptIdsBelowLevel, level }) {
  const layoutQueries = useWideLayoutQueries();
  if (rows.length === 0) {
    return null;
  }

  return (
    <Box
      role="region"
      aria-label="Selected concept details"
      data-testid="selected-concept-details"
      tabIndex={0}
      sx={{
        // Stays in view while a long concept list scrolls.
        [layoutQueries.wide]: { position: "sticky", bottom: 8 },
        zIndex: 1,
        // Readable in every theme: the list scrolls behind it.
        bgcolor: getOverlaySurface,
        maxHeight: "13.75rem",
        overflowY: "auto",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        p: 0.75,
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 600, color: "text.secondary", display: "block", mb: 0.5 }}>
        Selected concepts ({rows.length})
      </Typography>
      <Stack spacing={0.75}>
        {rows.map((row) => (
          <Box key={row.conceptId} data-testid="selected-concept-detail">
            <Typography variant="caption" sx={{ fontWeight: 600, display: "block" }}>
              {row.label}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {`${row.group}${row.negated ? " · Negated" : ""} · Document mentions ${row.mentionCount} · Patient mentions ${row.patientMentionCount} · Concept confidence ${row.conceptConfidencePercent}%${
                conceptIdsBelowLevel.has(row.conceptId) ? `, below the ${level}% level` : ""
              }`}
            </Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

SelectedConceptDetails.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object),
  conceptIdsBelowLevel: PropTypes.instanceOf(Set).isRequired,
  /** Percent. */
  level: PropTypes.number.isRequired,
};

// A mention can belong to several concepts; name them all.
function getMentionConceptNames(mention) {
  const names = mention.conceptLabels?.length ? mention.conceptLabels : [mention.conceptLabel];
  return [...new Set(names)].join(" / ");
}

// A mention of several concepts names each one's confidence when they differ.
function getMentionConfidenceText(mention) {
  const owners = mention.owners || [];
  const percents = [...new Set(owners.map((owner) => owner.confidencePercent))];
  if (percents.length > 1) {
    return `concept confidence ${owners
      .map((owner) => `${owner.label} ${owner.confidencePercent}%`)
      .join(", ")}`;
  }
  return `concept confidence ${percents[0] ?? mention.confidencePercent}%`;
}

function buildMentionTooltipLine(mention) {
  return `${getMentionConceptNames(mention)} • ${mention.group} • ${getMentionConfidenceText(mention)}${
    mention.negated ? " • negated" : ""
  }${mention.uncertain ? " • uncertain" : ""}${mention.historic ? " • historic" : ""}${
    mention.groupOff ? " • group switched off" : ""
  }${
    mention.belowLevel
      ? " • below the confidence level"
      : mention.lowConceptLabels?.length
      ? ` • ${[...new Set(mention.lowConceptLabels)].join(", ")} below the confidence level`
      : ""
  }`;
}

// Layout-neutral outline of a selected concept's mention: offset shadows draw only the exposed
// edges, so pieces of one outlined mention show no seam between them.
function getSelectionOutline(segment, previous, next, selectedConceptIdSet, outlineColor) {
  if (!segment.isSelected) {
    return { boxShadow: "none", borderRadius: 0 };
  }
  const sharesSelectedMention = (other) =>
    other?.type === "mention" &&
    segment.mentions.some(
      (item) =>
        item.conceptIds.some((conceptId) => selectedConceptIdSet.has(conceptId)) &&
        other.mentions.some((otherItem) => otherItem.mentionId === item.mentionId)
    );
  const left = sharesSelectedMention(previous) ? 0 : 3;
  const right = sharesSelectedMention(next) ? 0 : 3;
  return {
    boxShadow: [
      `0 -2px 0 0 ${outlineColor}`,
      `0 2px 0 0 ${outlineColor}`,
      left ? `-2px 0 0 0 ${outlineColor}` : null,
      right ? `2px 0 0 0 ${outlineColor}` : null,
    ]
      .filter(Boolean)
      .join(", "),
    // For a piece with no fill of its own, whose corners are the outline's.
    borderRadius: `${left}px ${right}px ${right}px ${left}px`,
  };
}

// The document text with its highlights. Memoized: every segment has a Tooltip, so on a long
// document only a change of the highlights may redraw it.
const MentionText = React.memo(function MentionText({
  segments,
  groupColorByName,
  firstSelectedSegmentIndex,
  selectedConceptIdSet,
  conceptIdsBelowLevel,
  onConceptToggle,
  onConceptsToggle,
}) {
  const theme = useTheme();
  return (
    <Typography
      component="div"
      variant="body2"
      sx={{
        whiteSpace: "pre-wrap",
        lineHeight: 1.8,
        wordBreak: "break-word",
      }}
    >
      {segments.map((segment, index) => {
        if (segment.type === "text") {
          return <React.Fragment key={`text-${index}`}>{segment.text}</React.Fragment>;
        }

        const mention = segment.mention;
        const previous = segments[index - 1];
        const next = segments[index + 1];
        const selectionOutline = getSelectionOutline(
          segment,
          previous,
          next,
          selectedConceptIdSet,
          theme.palette.text.primary
        );
        const firstSelectedProps =
          index === firstSelectedSegmentIndex ? { "data-first-selected-mention": "" } : {};

        // Below the confidence level: plain text, not a control. A selected concept keeps its
        // outline, so that a note opened for that concept still shows where it is.
        if (segment.isBelowLevel) {
          return segment.isSelected ? (
            <Box
              key={`mention-${mention.mentionId}-${index}`}
              component="span"
              data-selected="true"
              data-below-confidence="true"
              {...firstSelectedProps}
              sx={{
                ...selectionOutline,
                WebkitBoxDecorationBreak: "clone",
                boxDecorationBreak: "clone",
              }}
            >
              {segment.text}
            </Box>
          ) : (
            <React.Fragment key={`text-${index}`}>{segment.text}</React.Fragment>
          );
        }

        // Adjacent pieces of one mention (same top mention, touching) read as one block.
        const joinsPrevious =
          previous?.type === "mention" &&
          previous.end === segment.begin &&
          previous.mention.mentionId === mention.mentionId;
        const joinsNext =
          next?.type === "mention" &&
          next.begin === segment.end &&
          next.mention.mentionId === mention.mentionId;
        const color = segment.isGreyed
          ? GREYED_MENTION_COLOR
          : groupColorByName[mention.group] || "#E5E7EB";
        const mentionTextColor = getReadableTextColor(color);
        // Two groups of one family have the same color, so a line shows where one ends and the
        // other starts.
        const hasSeam =
          previous?.type === "mention" &&
          previous.end === segment.begin &&
          !previous.isBelowLevel &&
          !previous.isGreyed &&
          !segment.isGreyed &&
          previous.mention.group !== mention.group &&
          groupColorByName[previous.mention.group] === groupColorByName[mention.group];
        const statusLabel = mention.groupOff
          ? ". Group switched off"
          : segment.lowConceptLabels.length > 0
          ? `. Below the confidence level: ${segment.lowConceptLabels.join(", ")}`
          : "";
        // Mentions below the level leave no mark here, and are not selected along with the others.
        const activeMentions = segment.mentions.filter((item) => !item.belowLevel);
        // As in the original viewer: one mark on every piece a negated mention covers.
        const isNegated =
          segment.text.trim() !== "" && activeMentions.some((item) => item.negated);
        const coveringConceptIds = toConceptIds(
          activeMentions.flatMap((item) => [
            item.conceptId,
            ...item.conceptIds.filter((conceptId) => !conceptIdsBelowLevel.has(conceptId)),
          ])
        );
        const handleSegmentToggle = (event) => {
          if (event.shiftKey) {
            onConceptsToggle(coveringConceptIds);
          } else {
            onConceptToggle(mention.conceptId);
          }
        };

        return (
          <Tooltip
            key={`mention-${mention.mentionId}-${index}`}
            title={
              <Box>
                {segment.mentions.map((item) => (
                  <Box key={item.mentionId} component="div">
                    {buildMentionTooltipLine(item)}
                  </Box>
                ))}
                {activeMentions.length > 1 ? (
                  <Box component="div" sx={{ opacity: 0.8, mt: 0.5 }}>
                    Click selects the first concept; Shift-click selects all.
                  </Box>
                ) : null}
              </Box>
            }
            placement="top"
            // It covers the line above, so it lets clicks through.
            disableInteractive
          >
            <Box
              component="span"
              role="button"
              tabIndex={0}
              onClick={handleSegmentToggle}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleSegmentToggle(event);
                }
              }}
              data-selected={segment.isSelected ? "true" : undefined}
              data-greyed={segment.isGreyed ? "true" : undefined}
              data-seam={hasSeam ? "true" : undefined}
              {...firstSelectedProps}
              sx={{
                // Layout-neutral highlight: padding is cancelled by the negative margin and the
                // weight is inherited, so a mention takes exactly the room of plain text. It
                // stays display:inline (a <button> cannot) so a multi-word mention wraps across
                // lines like text. The padding is small enough to leave a gap between two mentions
                // separated by a space.
                pl: joinsPrevious ? 0 : "1px",
                ml: joinsPrevious ? 0 : "-1px",
                pr: joinsNext ? 0 : "1px",
                mr: joinsNext ? 0 : "-1px",
                py: 0,
                borderRadius: `${joinsPrevious ? 0 : 3}px ${joinsNext ? 0 : 3}px ${
                  joinsNext ? 0 : 3
                }px ${joinsPrevious ? 0 : 3}px`,
                backgroundColor: color,
                // The fills are pale, so a line in a darker shade of the same colour marks the word
                // at 3:1 (WCAG 1.4.11).
                borderBottom: `2px solid ${getMarkEdgeColor(theme, color)}`,
                boxShadow: selectionOutline.boxShadow,
                cursor: "pointer",
                font: "inherit",
                color: mentionTextColor,
                position: "relative",
                display: "inline",
                WebkitBoxDecorationBreak: "clone",
                boxDecorationBreak: "clone",
                // An empty inline box: it takes no room, and only the first line of a wrapped
                // mention has it.
                ...(hasSeam
                  ? {
                      "&::before": {
                        content: '""',
                        borderLeft: `1px solid ${getSeamColor(color)}`,
                        mr: "-1px",
                      },
                    }
                  : {}),
                "&:focus-visible": {
                  outline: `2px solid ${theme.custom?.focusRing || theme.palette.primary.main}`,
                  outlineOffset: 1,
                },
                "&:hover": {
                  filter: "brightness(0.93)",
                },
              }}
              aria-label={`Mention ${segment.text}. ${segment.mentions
                .map((item) => `Concept ${getMentionConceptNames(item)}, ${item.group}`)
                .join(". ")}${statusLabel}`}
            >
              {segment.text}
              {isNegated ? (
                // An empty box at the end of the text places the mark, so on a wrapped mention the
                // mark is beside its last word.
                <Box component="span" aria-hidden sx={{ position: "relative" }}>
                  <Box
                    component="span"
                    data-negation-mark=""
                    sx={{
                      position: "absolute",
                      // In the gap between lines, so it does not cover the next letter.
                      bottom: "calc(1em - 1px)",
                      left: -5,
                      // On a white disc, as in the concept list: the mark can lie over the next
                      // highlight or a dark page, where the red alone has too little contrast.
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "0.75rem",
                      height: "0.75rem",
                      borderRadius: "50%",
                      bgcolor: "#fff",
                      color: NEGATED_MARK_COLOR,
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      lineHeight: 1,
                      pointerEvents: "none",
                      zIndex: 1,
                    }}
                  >
                    ⊘
                  </Box>
                </Box>
              ) : null}
            </Box>
          </Tooltip>
        );
      })}
    </Typography>
  );
});

MentionText.propTypes = {
  segments: PropTypes.arrayOf(PropTypes.object).isRequired,
  groupColorByName: PropTypes.object.isRequired,
  firstSelectedSegmentIndex: PropTypes.number.isRequired,
  selectedConceptIdSet: PropTypes.instanceOf(Set).isRequired,
  conceptIdsBelowLevel: PropTypes.instanceOf(Set).isRequired,
  onConceptToggle: PropTypes.func.isRequired,
  onConceptsToggle: PropTypes.func.isRequired,
};

export default function PatientDocumentViewerCard({
  document = null,
  concepts = [],
  embedded = false,
  selectionContext = null,
  onClose = undefined,
  confidenceThreshold: controlledConfidenceThreshold = undefined,
  onConfidenceThresholdChange = undefined,
  expanded = true,
  onToggleExpanded = undefined,
  collapsiblePanelId = undefined,
  sectionLabel = "Document Viewer",
  selectedConceptIds: controlledSelectedConceptIds = undefined,
  onSelectedConceptIdsChange = undefined,
  viewerSettings: controlledViewerSettings = undefined,
  onViewerSettingsChange = undefined,
}) {
  const theme = useTheme();
  // The concept/filter column is a secondary control surface. On narrow screens
  // it stacks above the report text and buries it, so let the reader collapse it
  // to a header there. On wide ones it stays as the fixed left column.
  const layoutQueries = useWideLayoutQueries();
  const isConceptColumnCollapsible = useMediaQuery(layoutQueries.narrow);
  const [isConceptColumnCollapsed, setIsConceptColumnCollapsed] = useState(false);
  const isConceptColumnExpanded = !isConceptColumnCollapsible || !isConceptColumnCollapsed;
  // The drawer unmounts this card on close, so it owns these settings; alone, the card does.
  const [internalViewerSettings, setInternalViewerSettings] = useState(DEFAULT_VIEWER_SETTINGS);
  const viewerSettings = controlledViewerSettings || internalViewerSettings;
  const setViewerSettings = controlledViewerSettings
    ? onViewerSettingsChange
    : setInternalViewerSettings;
  const { activeTab, conceptGrouping, disabledGroups, showsBelowLevel } = viewerSettings;
  const updateViewerSettings = (changes) =>
    setViewerSettings?.((previous) => ({ ...previous, ...changes }));
  const disabledGroupSet = useMemo(() => new Set(disabledGroups), [disabledGroups]);
  const [internalMinConfidencePercent, setInternalMinConfidencePercent] = useState(0);
  const hasControlledConfidenceThreshold = Number.isFinite(
    Number(controlledConfidenceThreshold)
  );
  const minConfidencePercent = hasControlledConfidenceThreshold
    ? clamp(
        Number(controlledConfidenceThreshold),
        MIN_CONFIDENCE_PERCENT,
        MAX_CONFIDENCE_PERCENT
      )
    : internalMinConfidencePercent;
  const handleConfidenceThresholdChange = useCallback(
    (nextValue) => {
      const normalizedValue = clamp(
        Number(nextValue) || MIN_CONFIDENCE_PERCENT,
        MIN_CONFIDENCE_PERCENT,
        MAX_CONFIDENCE_PERCENT
      );
      if (!hasControlledConfidenceThreshold) {
        setInternalMinConfidencePercent(normalizedValue);
      }
      // At 0% nothing is hidden; raising the level again starts with the low ones hidden.
      if (normalizedValue === MIN_CONFIDENCE_PERCENT) {
        setViewerSettings?.((previous) =>
          previous.showsBelowLevel ? { ...previous, showsBelowLevel: false } : previous
        );
      }
      onConfidenceThresholdChange?.(normalizedValue);
    },
    [hasControlledConfidenceThreshold, onConfidenceThresholdChange, setViewerSettings]
  );
  // Concept selection is shared with the event relation timeline when the
  // parent lifts it; otherwise this card owns it.
  const [internalSelectedConceptIds, setInternalSelectedConceptIds] = useState([]);
  const isConceptSelectionControlled = Array.isArray(controlledSelectedConceptIds);
  const selectedConceptIds = isConceptSelectionControlled
    ? controlledSelectedConceptIds
    : internalSelectedConceptIds;

  // The selection last made in this viewer; null once it was changed from outside.
  const viewerSelectionKeyRef = useRef(null);
  const openedDocumentIdRef = useRef(null);

  const setSelectedConceptIds = useCallback(
    (updater) => {
      const next = typeof updater === "function" ? updater(selectedConceptIds) : updater;
      viewerSelectionKeyRef.current = getSelectionKey(next);
      if (!isConceptSelectionControlled) {
        setInternalSelectedConceptIds(next);
      }
      onSelectedConceptIdsChange?.(next);
    },
    [isConceptSelectionControlled, onSelectedConceptIdsChange, selectedConceptIds]
  );
  const [helpAnchorEl, setHelpAnchorEl] = useState(null);
  const headingRef = useRef(null);
  const documentScrollRef = useRef(null);

  useEffect(() => {
    if (embedded && headingRef.current) {
      headingRef.current.focus();
    }
  }, [document?.id, embedded]);

  const mentionData = useMemo(
    () => buildDocumentMentionData(document, concepts),
    [document, concepts]
  );
  // While the slider moves, the text may lag behind it on a long document; the slider does not.
  const deferredMinConfidencePercent = useDeferredValue(minConfidencePercent);
  const highlightModel = useMemo(
    () =>
      buildMentionHighlightModel({
        document,
        concepts,
        mentionData,
        minConfidence: deferredMinConfidencePercent / 100,
        disabledGroups,
        selectedConceptIds,
      }),
    [
      document,
      concepts,
      mentionData,
      deferredMinConfidencePercent,
      disabledGroups,
      selectedConceptIds,
    ]
  );

  const sortedGroupNames = useMemo(
    () => sortGroupNames(Object.keys(highlightModel.groupColorByName || {})),
    [highlightModel.groupColorByName]
  );

  const selectedConceptIdSet = useMemo(() => new Set(toConceptIds(selectedConceptIds)), [selectedConceptIds]);

  // Concepts of a switched-off group leave the Concept List (the Group Filter tab and
  // the histogram keep every group).
  const visibleConceptRows = useMemo(
    () => mentionData.conceptRows.filter((row) => !disabledGroupSet.has(row.group)),
    [disabledGroupSet, mentionData.conceptRows]
  );
  // Concepts below the confidence level leave it too, counted, until the reader shows them.
  const { conceptIdsBelowLevel } = highlightModel;
  const [shownConceptRows, belowLevelRows] = useMemo(
    () => [
      visibleConceptRows.filter((row) => !conceptIdsBelowLevel.has(row.conceptId)),
      visibleConceptRows.filter((row) => conceptIdsBelowLevel.has(row.conceptId)),
    ],
    [conceptIdsBelowLevel, visibleConceptRows]
  );
  const isEveryConceptBelowLevel = belowLevelRows.length > 0 && shownConceptRows.length === 0;
  const legendGroupNames = useMemo(
    () => sortedGroupNames.filter((groupName) => !disabledGroupSet.has(groupName)),
    [disabledGroupSet, sortedGroupNames]
  );
  const legendEntries = useMemo(() => buildLegendEntries(legendGroupNames), [legendGroupNames]);
  const groupScope =
    legendGroupNames.length < sortedGroupNames.length ? " in the groups that are on" : "";
  const allGroupsOff = sortedGroupNames.length > 0 && legendGroupNames.length === 0;
  const selectedConceptRows = useMemo(
    () => visibleConceptRows.filter((row) => selectedConceptIdSet.has(row.conceptId)),
    [selectedConceptIdSet, visibleConceptRows]
  );

  const conceptRowsByFamily = useMemo(() => {
    // The rows are already in family order, so the families come out in that order too.
    const byFamily = new Map();
    shownConceptRows.forEach((row) => {
      const family = GROUP_FAMILY_BY_NAME[row.group] || row.group;
      if (!byFamily.has(family)) {
        byFamily.set(family, []);
      }
      byFamily.get(family).push(row);
    });
    return [...byFamily].map(([family, rows]) => ({ family, rows }));
  }, [shownConceptRows]);

  // Scroll to the first selected mention only when a document opens, or when the selection was
  // changed outside this viewer (a fact, a summary item, an event). A click in here never scrolls.
  const selectionKey = getSelectionKey(selectedConceptIds);
  useEffect(() => {
    const documentOpened = openedDocumentIdRef.current !== document?.id;
    openedDocumentIdRef.current = document?.id;
    const changedInViewer = viewerSelectionKeyRef.current === selectionKey;
    if (!changedInViewer) {
      viewerSelectionKeyRef.current = null;
    }
    if ((changedInViewer && !documentOpened) || !selectionKey) return;

    const container = documentScrollRef.current;
    if (!container) return;
    const firstMention = container.querySelector("[data-first-selected-mention]");
    if (firstMention) {
      if (embedded) {
        firstMention.scrollIntoView?.({ block: "center", behavior: "smooth" });
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const mentionRect = firstMention.getBoundingClientRect();
      const viewportPadding = 10;
      const mentionIsAbove = mentionRect.top < containerRect.top + viewportPadding;
      const mentionIsBelow = mentionRect.bottom > containerRect.bottom - viewportPadding;

      if (!mentionIsAbove && !mentionIsBelow) {
        return;
      }

      const targetTop =
        container.scrollTop +
        (mentionRect.top - containerRect.top) -
        Math.max(16, container.clientHeight * 0.28);
      container.scrollTo?.({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });
    }
  }, [document?.id, embedded, selectionKey]);

  const confidenceHistogram = useMemo(
    () =>
      buildConfidenceHistogram({
        conceptRows: mentionData.conceptRows,
        bucketCount: 10,
      }),
    [mentionData]
  );

  const conceptDetailsById = useMemo(() => {
    const detailsById = new Map();
    mentionData.conceptsInDocument.forEach((concept) => {
      const conceptId = String(concept?.id || "").trim();
      if (conceptId) {
        detailsById.set(conceptId, { concept, mentionRecords: [] });
      }
    });
    // A mention can belong to several concepts; list it under each of them.
    mentionData.mentionRecords.forEach((mentionRecord) => {
      mentionRecord.conceptIds.forEach((conceptId) => {
        detailsById.get(conceptId)?.mentionRecords.push(mentionRecord);
      });
    });
    return detailsById;
  }, [mentionData]);

  const handleConceptToggle = useCallback(
    (conceptId) => {
      const normalizedConceptId = String(conceptId || "").trim();
      if (!normalizedConceptId) {
        return;
      }

      setSelectedConceptIds((previousConceptIds) => {
        const previousSet = new Set(toConceptIds(previousConceptIds));
        if (previousSet.has(normalizedConceptId)) {
          previousSet.delete(normalizedConceptId);
        } else {
          previousSet.add(normalizedConceptId);
        }
        return [...previousSet];
      });
    },
    [setSelectedConceptIds]
  );

  // Shift-click on a segment toggles every concept covering it.
  const handleConceptsToggle = useCallback(
    (conceptIds) => {
      const ids = toConceptIds(conceptIds);
      if (ids.length === 0) {
        return;
      }
      setSelectedConceptIds((previousConceptIds) => {
        const previousSet = new Set(toConceptIds(previousConceptIds));
        const allSelected = ids.every((id) => previousSet.has(id));
        ids.forEach((id) => (allSelected ? previousSet.delete(id) : previousSet.add(id)));
        return [...previousSet];
      });
    },
    [setSelectedConceptIds]
  );

  const clearConceptFilter = () => {
    setSelectedConceptIds([]);
  };

  const selectAllConcepts = () => {
    const listedRows = showsBelowLevel ? visibleConceptRows : shownConceptRows;
    setSelectedConceptIds(listedRows.map((row) => row.conceptId));
  };

  // Only the named groups change. Groups of other documents keep their state.
  const setGroupsEnabled = (groupNames, isEnabled) => {
    setViewerSettings?.((previous) => {
      const nextDisabledGroups = new Set(previous.disabledGroups);
      groupNames.forEach((groupName) =>
        isEnabled ? nextDisabledGroups.delete(groupName) : nextDisabledGroups.add(groupName)
      );
      return { ...previous, disabledGroups: [...nextDisabledGroups] };
    });
  };

  // Draggable divider between the concept column and the text (wide layout only).
  const isWideLayout = useMediaQuery(layoutQueries.wide);
  const layoutRef = useRef(null);
  const dragCleanupRef = useRef(null);
  const [columnPercent, setColumnPercent] = useState(readStoredColumnPercent);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const hasDocument = Boolean(document);

  useEffect(() => {
    const node = layoutRef.current;
    if (!node) {
      return undefined;
    }
    const measure = () => setLayoutWidth(node.getBoundingClientRect().width || 0);
    measure();
    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(node);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [isWideLayout, expanded, hasDocument]);

  useEffect(() => () => dragCleanupRef.current?.(), []);

  const textScale = useTextScale();
  const columnLimits = useMemo(() => {
    if (!(layoutWidth > 0)) {
      return { min: 20, max: 70 };
    }
    const widthScale = Math.max(1, textScale);
    const min = Math.ceil(((COLUMN_MIN_LEFT_PX * widthScale) / layoutWidth) * 100);
    const max = Math.floor(
      ((layoutWidth - COLUMN_MIN_RIGHT_PX * widthScale - COLUMN_DIVIDER_WIDTH) / layoutWidth) * 100
    );
    // A container too narrow for both minimums keeps the left column's minimum.
    return { min, max: Math.max(min, max) };
  }, [layoutWidth, textScale]);
  const effectiveColumnPercent = clamp(
    columnPercent ?? COLUMN_DEFAULT_PERCENT,
    columnLimits.min,
    columnLimits.max
  );

  const conceptColumnRef = useRef(null);
  const chipAnchorsRef = useRef(new Map());
  const getChipAnchor = (conceptId) => {
    if (!chipAnchorsRef.current.has(conceptId)) {
      chipAnchorsRef.current.set(conceptId, createChipAnchor(conceptColumnRef));
    }
    return chipAnchorsRef.current.get(conceptId);
  };
  // The concept tooltip opens over the text pane; keep it no wider than that pane.
  const conceptTooltipWidth =
    isWideLayout && layoutWidth > 0
      ? clamp(
          Math.floor(layoutWidth * (1 - effectiveColumnPercent / 100)) - CONCEPT_TOOLTIP_CHROME,
          CONCEPT_TOOLTIP_MIN_WIDTH,
          CONCEPT_TOOLTIP_MAX_WIDTH
        )
      : undefined;

  const commitColumnPercent = useCallback(
    (next) => {
      if (next === null) {
        setColumnPercent(null);
        writeStoredColumnPercent(null);
        return;
      }
      const clamped = clamp(next, columnLimits.min, columnLimits.max);
      setColumnPercent(clamped);
      writeStoredColumnPercent(clamped);
    },
    [columnLimits.max, columnLimits.min]
  );

  const handleDividerPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) {
      return;
    }
    const layoutNode = layoutRef.current;
    if (!layoutNode) {
      return;
    }
    event.preventDefault();
    dragCleanupRef.current?.();
    const move = (moveEvent) => {
      const rect = layoutNode.getBoundingClientRect();
      if (!(rect.width > 0)) {
        return;
      }
      const leftPx = moveEvent.clientX - rect.left - COLUMN_DIVIDER_WIDTH / 2;
      commitColumnPercent((leftPx / rect.width) * 100);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      dragCleanupRef.current = null;
    };
    dragCleanupRef.current = stop;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const handleDividerKeyDown = (event) => {
    const step = event.shiftKey ? COLUMN_KEY_STEP_PERCENT * 5 : COLUMN_KEY_STEP_PERCENT;
    let next = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = effectiveColumnPercent - step;
    } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = effectiveColumnPercent + step;
    } else if (event.key === "Home") {
      next = columnLimits.min;
    } else if (event.key === "End") {
      next = columnLimits.max;
    }
    if (next !== null) {
      event.preventDefault();
      commitColumnPercent(next);
    }
  };

  const openHelpPopover = Boolean(helpAnchorEl);
  // Only the open tab's panel is on the page, so only that tab may point at one.
  const getTabProps = (index) => ({
    id: `document-viewer-tab-${index}`,
    "aria-controls": activeTab === index ? `document-viewer-tabpanel-${index}` : undefined,
  });

  const cardSx = embedded
    ? {
        border: 0,
        borderRadius: 0,
        display: "flex",
        flexDirection: "column",
        height: "auto",
        overflow: "visible",
      }
    : { border: 1, borderColor: "divider" };
  const titleVariant = embedded ? "subtitle1" : "h6";
  const selectedDocument = document;

  if (!document) {
    return (
      <Card elevation={0} sx={cardSx}>
        <CardHeader
          title="Document Viewer"
          sx={{ py: embedded ? 1 : undefined, px: embedded ? 1.5 : undefined }}
          titleTypographyProps={{ component: "h2", variant: titleVariant }}
        />
        <Divider />
        <CardContent sx={embedded ? { px: 1.5, py: 1, "&:last-child": { pb: 1 } } : undefined}>
          <Typography variant="body2" color="text.secondary">
            Select a document from the timeline to view text mentions and concept overlays.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card elevation={0} sx={cardSx} data-testid="patient-document-viewer-card">
      <CardHeader
        title={
          <span ref={headingRef} tabIndex={-1} style={{ outline: "none" }}>
            {selectedDocument?.name || selectedDocument?.id || "Document Viewer"}
          </span>
        }
        subheader={
          <>
            <DocumentEpisode episode={selectedDocument?.episode} />
            <SelectionSummary context={selectionContext} />
          </>
        }
        sx={{ py: embedded ? 1 : undefined, px: embedded ? 1.5 : undefined }}
        titleTypographyProps={{ component: "h2", variant: titleVariant }}
        subheaderTypographyProps={{ component: "div", variant: "caption" }}
        action={
          <Stack direction="row" spacing={0.5} alignItems="center">
            {onToggleExpanded ? (
              <SectionCollapseToggle
                expanded={expanded}
                onToggle={onToggleExpanded}
                label={sectionLabel}
                panelId={collapsiblePanelId}
              />
            ) : null}
            {onClose ? (
              <Tooltip title="Close document">
                <IconButton size="small" aria-label="Close document" onClick={onClose}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        }
      />
      {expanded ? (
        <>
      <Divider />
      <CardContent
        id={collapsiblePanelId}
        sx={
          embedded
            ? {
                display: "flex",
                flexDirection: "column",
                overflow: "visible",
                px: 1.5,
                py: 1,
                "&:last-child": { pb: 1 },
              }
            : undefined
        }
      >
        <Box
          ref={layoutRef}
          data-testid="patient-document-viewer-layout"
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            alignItems: "stretch",
            [layoutQueries.wide]: {
              flexDirection: "row",
              gap: 0,
              alignItems: embedded ? "flex-start" : "stretch",
            },
            ...(embedded ? { overflow: "visible" } : {}),
          }}
        >
          <Box
            ref={conceptColumnRef}
            data-testid="patient-document-concept-column"
            sx={{
              width: "100%",
              [layoutQueries.wide]: { width: `${effectiveColumnPercent}%` },
              flex: "0 0 auto",
              minWidth: 0,
              boxSizing: "border-box",
              ...(embedded && isConceptColumnExpanded
                ? {
                    display: "flex",
                    flexDirection: "column",
                    overflow: "visible",
                    alignSelf: "flex-start",
                  }
                : {}),
            }}
          >
            <Box
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
              }}
            >
              {isConceptColumnCollapsible ? (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    px: 1.25,
                    py: 0.5,
                    ...(isConceptColumnExpanded
                      ? { borderBottom: 1, borderColor: "divider" }
                      : {}),
                  }}
                >
                  <Typography component="h3" variant="subtitle2">
                    Concepts &amp; Filters
                  </Typography>
                  <SectionCollapseToggle
                    expanded={isConceptColumnExpanded}
                    onToggle={() => setIsConceptColumnCollapsed((previous) => !previous)}
                    label="Concepts and Filters"
                    panelId={collapsiblePanelId ? `${collapsiblePanelId}-concepts` : undefined}
                  />
                </Box>
              ) : null}
              {isConceptColumnExpanded ? (
                <Box
                  id={collapsiblePanelId ? `${collapsiblePanelId}-concepts` : undefined}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    minHeight: 0,
                  }}
                >
              <Box sx={{ px: 1.25, py: 0.75, borderBottom: 1, borderColor: "divider" }}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography component="span" variant="body2" sx={{ whiteSpace: "nowrap" }}>
                    Confidence:{" "}
                    <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>
                      {MIN_CONFIDENCE_PERCENT}%
                    </Box>
                  </Typography>
                  <Slider
                    size="small"
                    value={minConfidencePercent}
                    min={MIN_CONFIDENCE_PERCENT}
                    max={MAX_CONFIDENCE_PERCENT}
                    step={CONFIDENCE_STEP_PERCENT}
                    onChange={(_event, value) =>
                      handleConfidenceThresholdChange(Array.isArray(value) ? value[0] : value)
                    }
                    aria-label="Document viewer confidence percent"
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => `${value}%`}
                    sx={{ flex: 1, minWidth: 72 }}
                  />
                  <Typography
                    component="span"
                    variant="body2"
                    aria-hidden
                    sx={{
                      minWidth: "2.125rem",
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: 700,
                      color: "text.secondary",
                    }}
                  >
                    100%
                  </Typography>
                  {isWideLayout ? (
                    <Stack direction="row" role="group" aria-label="Concept column width">
                      {[
                        { label: "Narrower concept column", step: -COLUMN_BUTTON_STEP_PERCENT, Icon: RemoveIcon },
                        { label: "Wider concept column", step: COLUMN_BUTTON_STEP_PERCENT, Icon: AddIcon },
                      ].map(({ label, step, Icon }) => {
                        const isAtLimit =
                          step < 0
                            ? effectiveColumnPercent <= columnLimits.min
                            : effectiveColumnPercent >= columnLimits.max;
                        return (
                          <Tooltip key={label} title={label}>
                            <IconButton
                              size="small"
                              aria-label={label}
                              // Not `disabled`: that would drop the keyboard focus at the limit.
                              aria-disabled={isAtLimit}
                              onClick={() => commitColumnPercent(effectiveColumnPercent + step)}
                              sx={{ width: "max(24px, 1.625rem)", height: "max(24px, 1.625rem)", p: 0, opacity: isAtLimit ? 0.45 : 1 }}
                            >
                              <Icon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        );
                      })}
                    </Stack>
                  ) : null}
                </Stack>
                <BelowLevelNotice
                  count={belowLevelRows.length}
                  total={visibleConceptRows.length}
                  level={deferredMinConfidencePercent}
                  noun="concept"
                  scope={groupScope}
                  isShown={showsBelowLevel}
                  // From another tab, showing the concepts also opens the list they are in.
                  onToggle={() =>
                    updateViewerSettings(
                      showsBelowLevel ? { showsBelowLevel: false } : { showsBelowLevel: true, activeTab: 0 }
                    )
                  }
                />
              </Box>
              <Tabs
                value={activeTab}
                onChange={(_, nextTab) => updateViewerSettings({ activeTab: nextTab })}
                variant="fullWidth"
                aria-label="Document viewer controls"
                // A tab is never narrower than its longest word, so large text is not cut off.
                sx={{ "& .MuiTab-root": { minWidth: "min-content", px: 0.5 } }}
              >
                <Tab label="Concept List" {...getTabProps(0)} />
                <Tab label="Group Filter" {...getTabProps(1)} />
                <Tab
                  label="Confidence Filter"
                  {...getTabProps(2)}
                />
              </Tabs>
              <Divider />

              <Box sx={{ p: 1.25, ...(embedded ? { overflow: "visible" } : {}) }}>
                <TabPanel value={activeTab} index={0}>
                  <Stack spacing={1}>
                    {legendEntries.length > 0 ? (
                      <Box
                        sx={{
                          display: "flex",
                          flexWrap: "wrap",
                          columnGap: 1.5,
                          rowGap: 0.5,
                          pb: 0.75,
                          borderBottom: 1,
                          borderColor: "divider",
                        }}
                        role="list"
                        aria-label="Concept group legend"
                      >
                        {legendEntries.map(({ family, groupNames }) => {
                          const color =
                            highlightModel.groupColorByName[groupNames[0]] || DEFAULT_GROUP_COLOR;
                          return (
                            <Box
                              key={family}
                              role="listitem"
                              // The swatch stays beside the first line of a long list of names.
                              sx={{ display: "flex", alignItems: "baseline", gap: 0.5 }}
                            >
                              <Box
                                aria-hidden="true"
                                sx={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: "2px",
                                  bgcolor: color,
                                  border: `1px solid ${getMarkEdgeColor(theme, color)}`,
                                  flexShrink: 0,
                                }}
                              />
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={TYPE.axisTick}
                              >
                                {groupNames.join(", ")}
                              </Typography>
                            </Box>
                          );
                        })}
                      </Box>
                    ) : null}
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      flexWrap="wrap"
                      sx={{ columnGap: 1, rowGap: 0.5 }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontWeight: 600, whiteSpace: "nowrap" }}
                      >
                        Concepts in Document
                      </Typography>
                      <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ gap: 0.75 }}>
                        <ToggleButtonGroup
                          value={conceptGrouping}
                          exclusive
                          size="small"
                          onChange={(_, next) => { if (next) updateViewerSettings({ conceptGrouping: next }); }}
                          aria-label="Concept grouping"
                        >
                          <ToggleButton value="byLabel" aria-label="Group by label" sx={CONCEPT_HEADER_CONTROL_SX}>
                            By label
                          </ToggleButton>
                          <ToggleButton value="byGroup" aria-label="Group by type" sx={CONCEPT_HEADER_CONTROL_SX}>
                            By type
                          </ToggleButton>
                        </ToggleButtonGroup>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={selectAllConcepts}
                          disabled={(showsBelowLevel ? visibleConceptRows : shownConceptRows).length === 0}
                          sx={CONCEPT_HEADER_CONTROL_SX}
                        >
                          Select all
                        </Button>
                        {selectedConceptIds.length > 0 ? (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={clearConceptFilter}
                            sx={CONCEPT_HEADER_CONTROL_SX}
                          >
                            Clear
                          </Button>
                        ) : null}
                      </Stack>
                    </Stack>

                    {(() => {
                      const renderChip = (conceptRow, isBelowLevel = false) => {
                        const isSelected = selectedConceptIdSet.has(conceptRow.conceptId);
                        const chipAnchor = getChipAnchor(conceptRow.conceptId);
                        const rememberChip = (event) => {
                          chipAnchor.contextElement = event.currentTarget;
                        };
                        const conceptColor =
                          highlightModel.groupColorByName[conceptRow.group] ?? DEFAULT_GROUP_COLOR;
                        const chipBackgroundColor = conceptColor;
                        const chipTextColor = getReadableTextColor(conceptColor);
                        // A selected chip is outlined in the primary text
                        // colour with a layout-neutral box-shadow.
                        const selectedOutline = `0 0 0 2px ${theme.palette.text.primary}`;
                        const conceptDetails = conceptDetailsById.get(conceptRow.conceptId) || {
                          concept: {},
                          mentionRecords: [],
                        };
                        return (
                          <Tooltip
                            key={conceptRow.conceptId}
                            arrow
                            describeChild
                            enterDelay={250}
                            enterNextDelay={250}
                            // The tooltip covers text (wide) or chips (narrow), so it lets clicks through.
                            disableInteractive
                            placement={isWideLayout ? "right-start" : "bottom-start"}
                            title={
                              <ConceptDetailsTooltip
                                conceptRow={conceptRow}
                                concept={conceptDetails.concept}
                                mentionRecords={conceptDetails.mentionRecords}
                                documentText={document?.text || ""}
                                width={conceptTooltipWidth}
                              />
                            }
                            slotProps={{
                              popper: isWideLayout ? { anchorEl: chipAnchor } : {},
                              tooltip: {
                                sx: {
                                  maxWidth: "none",
                                  maxHeight: "70vh",
                                  overflowY: "auto",
                                  p: 1.25,
                                },
                              },
                            }}
                          >
                            <Chip
                              size="small"
                              clickable
                              onMouseEnter={rememberChip}
                              onFocus={rememberChip}
                              onTouchStart={rememberChip}
                              aria-label={`${conceptRow.label}.${conceptRow.negated ? " Negated." : ""} ${conceptRow.group}. Concept confidence ${conceptRow.conceptConfidencePercent}%. ${conceptRow.mentionCount} linked mention${conceptRow.mentionCount === 1 ? "" : "s"}.${isBelowLevel ? " Below the confidence level." : ""}`}
                              data-below-confidence={isBelowLevel ? "true" : undefined}
                              label={
                                <Box component="span" sx={{ display: "inline-flex", alignItems: "center" }}>
                                  {conceptRow.negated ? (
                                    <Box
                                      component="span"
                                      aria-hidden
                                      data-negated-concept=""
                                      sx={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                        width: "1rem",
                                        height: "1rem",
                                        mr: 0.5,
                                        borderRadius: "50%",
                                        bgcolor: "#fff",
                                        color: NEGATED_MARK_COLOR,
                                        fontSize: "0.9375rem",
                                        fontWeight: 700,
                                        lineHeight: 1,
                                      }}
                                    >
                                      ⊘
                                    </Box>
                                  ) : null}
                                  {`${conceptRow.label} (${conceptRow.mentionCount})${
                                    isBelowLevel ? `, ${conceptRow.conceptConfidencePercent}%` : ""
                                  }`}
                                </Box>
                              }
                              onClick={() => handleConceptToggle(conceptRow.conceptId)}
                              sx={{
                                backgroundColor: chipBackgroundColor,
                                border: `1px solid ${getMarkEdgeColor(theme, conceptColor)}`,
                                boxShadow: isSelected ? selectedOutline : "none",
                                color: chipTextColor,
                                fontWeight: isSelected ? 700 : 500,
                                opacity: 1,
                                transition:
                                  "background-color 0.12s ease, box-shadow 0.12s ease, color 0.12s ease",
                                "&.MuiChip-clickable:hover": {
                                  backgroundColor: chipBackgroundColor,
                                  color: chipTextColor,
                                  filter: "brightness(0.93)",
                                },
                                "&.MuiChip-clickable:focus-visible": {
                                  backgroundColor: chipBackgroundColor,
                                  color: chipTextColor,
                                  outline: `2px solid ${theme.custom?.focusRing || theme.palette.primary.main}`,
                                  outlineOffset: 1,
                                },
                                // A long name wraps in a narrow column, so its count is never cut off.
                                height: "auto",
                                minHeight: "max(24px, 1.5rem)",
                                "& .MuiChip-label": { px: 0.9, color: "inherit", whiteSpace: "normal" },
                              }}
                            />
                          </Tooltip>
                        );
                      };

                      const list =
                        conceptGrouping === "byGroup" ? (
                          <Stack spacing={1.25}>
                            {conceptRowsByFamily.map(({ family, rows }) => (
                              <Box key={family}>
                                <Typography
                                  variant="caption"
                                  sx={{
                                    ...TYPE.badge,
                                    color: "text.secondary",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.05em",
                                    display: "block",
                                    mb: 0.5,
                                  }}
                                >
                                  {family}
                                </Typography>
                                <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ rowGap: 0.75 }}>
                                  {rows.map((row) => renderChip(row))}
                                </Stack>
                              </Box>
                            ))}
                          </Stack>
                        ) : (
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ rowGap: 0.75 }}>
                            {shownConceptRows.map((row) => renderChip(row))}
                          </Stack>
                        );

                      return (
                        <>
                          {list}
                          {showsBelowLevel && belowLevelRows.length > 0 ? (
                            <Box data-testid="below-level-concepts">
                              <Typography
                                component="p"
                                variant="caption"
                                color="text.secondary"
                                sx={{ fontWeight: 600, mb: 0.5 }}
                              >
                                {describeBelowLevelHeading(belowLevelRows.length, deferredMinConfidencePercent)}
                              </Typography>
                              <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ rowGap: 0.75 }}>
                                {belowLevelRows.map((row) => renderChip(row, true))}
                              </Stack>
                            </Box>
                          ) : null}
                        </>
                      );
                    })()}

                    {allGroupsOff ? (
                      <Typography variant="body2" color="text.secondary" role="status">
                        All concept groups are switched off. Turn a group on in the Group Filter tab to list its concepts.
                      </Typography>
                    ) : null}

                    <SelectedConceptDetails
                      rows={selectedConceptRows}
                      conceptIdsBelowLevel={conceptIdsBelowLevel}
                      level={deferredMinConfidencePercent}
                    />
                  </Stack>
                </TabPanel>

                <TabPanel value={activeTab} index={1}>
                  <Stack spacing={1}>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" variant="outlined" onClick={() => setGroupsEnabled(sortedGroupNames, true)}>
                        CHECK ALL
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => setGroupsEnabled(sortedGroupNames, false)}>
                        UNCHECK ALL
                      </Button>
                    </Stack>

                    <Stack spacing={0.35}>
                      {sortedGroupNames.map((groupName) => (
                        <FormControlLabel
                          key={groupName}
                          control={
                            <Checkbox
                              size="small"
                              checked={!disabledGroupSet.has(groupName)}
                              onChange={(event) => setGroupsEnabled([groupName], event.target.checked)}
                            />
                          }
                          label={
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Box
                                sx={{
                                  width: 12,
                                  height: 12,
                                  borderRadius: "3px",
                                  border: "1px solid",
                                  borderColor: getMarkEdgeColor(
                                    theme,
                                    highlightModel.groupColorByName[groupName] || DEFAULT_GROUP_COLOR
                                  ),
                                  backgroundColor:
                                    highlightModel.groupColorByName[groupName] || DEFAULT_GROUP_COLOR,
                                }}
                              />
                              <Typography variant="body2">{groupName}</Typography>
                            </Stack>
                          }
                          sx={{ mr: 0 }}
                        />
                      ))}
                    </Stack>
                  </Stack>
                </TabPanel>

                <TabPanel value={activeTab} index={2}>
                  <Stack spacing={1.25}>
                    <Stack direction="row" justifyContent="flex-end">
                      <Tooltip title={CONFIDENCE_FILTER_HELP_LABEL}>
                        <IconButton
                          size="small"
                          aria-label={CONFIDENCE_FILTER_HELP_LABEL}
                          onClick={(event) => setHelpAnchorEl(event.currentTarget)}
                        >
                          <InfoOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>

                    <ConfidenceHistogram
                      buckets={confidenceHistogram}
                      groupNames={sortedGroupNames}
                      groupColorByName={highlightModel.groupColorByName}
                      minConfidencePercent={minConfidencePercent}
                      onConfidenceChange={handleConfidenceThresholdChange}
                    />

                    <Typography component="p" variant="h6">
                      Confidence: {minConfidencePercent}%
                    </Typography>
                  </Stack>
                </TabPanel>
              </Box>
                </Box>
              ) : null}
            </Box>
          </Box>

          <Box
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize concept column"
            aria-valuenow={Math.round(effectiveColumnPercent)}
            aria-valuemin={columnLimits.min}
            aria-valuemax={columnLimits.max}
            tabIndex={0}
            data-testid="patient-document-column-divider"
            onPointerDown={handleDividerPointerDown}
            onKeyDown={handleDividerKeyDown}
            onDoubleClick={() => commitColumnPercent(null)}
            sx={{
              display: "none",
              [layoutQueries.wide]: { display: "flex" },
              flex: `0 0 ${COLUMN_DIVIDER_WIDTH}px`,
              width: COLUMN_DIVIDER_WIDTH,
              alignSelf: "stretch",
              justifyContent: "center",
              cursor: "col-resize",
              touchAction: "none",
              userSelect: "none",
              "&::before": {
                content: '""',
                width: 2,
                borderRadius: 1,
                bgcolor: "divider",
              },
              "&:hover::before, &:focus-visible::before": {
                bgcolor: "primary.main",
              },
              "&:focus-visible": {
                outline: `2px solid ${theme.custom?.focusRing || theme.palette.primary.main}`,
                outlineOffset: -2,
                borderRadius: 1,
              },
            }}
          />

          <Box
            sx={{
              width: "100%",
              flex: "0 0 auto",
              [layoutQueries.wide]: { width: "auto", flex: "1 1 0" },
              minWidth: 0,
              ...(embedded
                ? {
                    display: "flex",
                    flexDirection: "column",
                    overflow: "visible",
                    alignSelf: "flex-start",
                  }
                : {}),
            }}
          >
            {!(typeof document?.text === "string" && document.text.length > 0) ? (
              <Alert severity="warning" sx={{ mb: 2 }}>
                This document payload does not include text. Mention overlays require full text.
              </Alert>
            ) : null}

            {isEveryConceptBelowLevel ? (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }} data-testid="no-highlights-notice">
                {`Nothing is highlighted: every concept${groupScope} is below ${deferredMinConfidencePercent}% confidence.`}
              </Typography>
            ) : null}

            <Box
              ref={documentScrollRef}
              data-testid="patient-document-text-pane"
              {...(!embedded
                ? {
                    onWheelCapture: (event) => event.stopPropagation(),
                    onTouchMoveCapture: (event) => event.stopPropagation(),
                  }
                : {})}
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                p: 1.5,
                minHeight: 280,
                ...(embedded ? { height: "auto" } : {}),
                overflowY: embedded ? "visible" : "auto",
                overflowX: "hidden",
                overscrollBehavior: embedded ? "auto" : "contain",
                touchAction: "pan-y",
                bgcolor: "background.paper",
              }}
            >
              <MentionText
                segments={highlightModel.segments}
                groupColorByName={highlightModel.groupColorByName}
                firstSelectedSegmentIndex={highlightModel.firstSelectedSegmentIndex}
                selectedConceptIdSet={selectedConceptIdSet}
                conceptIdsBelowLevel={conceptIdsBelowLevel}
                onConceptToggle={handleConceptToggle}
                onConceptsToggle={handleConceptsToggle}
              />
            </Box>
          </Box>
        </Box>
      </CardContent>

      <Popover
        open={openHelpPopover}
        anchorEl={helpAnchorEl}
        onClose={() => setHelpAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Box sx={{ p: 1.25, maxWidth: "16.25rem" }}>
          <Typography component="p" variant="subtitle2" sx={{ mb: 0.5 }}>
            Confidence filter
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {CONFIDENCE_FILTER_HELP}
          </Typography>
        </Box>
      </Popover>
        </>
      ) : null}
    </Card>
  );
}

PatientDocumentViewerCard.propTypes = {
  document: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    text: PropTypes.string,
    mentions: PropTypes.arrayOf(PropTypes.object),
  }),
  concepts: PropTypes.arrayOf(PropTypes.object),
  embedded: PropTypes.bool,
  onClose: PropTypes.func,
  confidenceThreshold: PropTypes.number,
  onConfidenceThresholdChange: PropTypes.func,
  selectionContext: PropTypes.shape({
    source: PropTypes.oneOf(["auto", "timeline", "fact", "related-document", "summary"]),
    documentType: PropTypes.string,
    documentDate: PropTypes.string,
    categoryName: PropTypes.string,
    prettyName: PropTypes.string,
    isTumorLevel: PropTypes.bool,
    cancerIndex: PropTypes.number,
    tumorIndex: PropTypes.number,
    documentCount: PropTypes.number,
    documentConfidence: PropTypes.number,
  }),
  expanded: PropTypes.bool,
  onToggleExpanded: PropTypes.func,
  collapsiblePanelId: PropTypes.string,
  sectionLabel: PropTypes.string,
  selectedConceptIds: PropTypes.arrayOf(PropTypes.string),
  onSelectedConceptIdsChange: PropTypes.func,
  viewerSettings: PropTypes.shape({
    activeTab: PropTypes.number.isRequired,
    conceptGrouping: PropTypes.oneOf(["byLabel", "byGroup"]).isRequired,
    disabledGroups: PropTypes.arrayOf(PropTypes.string).isRequired,
    showsBelowLevel: PropTypes.bool,
  }),
  /** Receives an updater function, like a useState setter. */
  onViewerSettingsChange: PropTypes.func,
};
