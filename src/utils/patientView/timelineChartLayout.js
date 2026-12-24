import { parseDocumentDate } from "./normalizePatientPayload";
import { formatDisplayDate } from "./displayDate";

// The order of care, with Unknown last. Every list of episodes follows it.
export const EPISODE_ORDER = [
  "Pre-diagnostic",
  "Diagnostic",
  "Medical Decision-making",
  "Treatment",
  "Follow-up",
  "Unknown",
];

// For dark backgrounds; a light theme sets its own (theme.custom.timeline.episodeColors).
// All from ColorBrewer. Any two differ in lightness as well as hue, stay apart with every common
// type of color blindness, and each is at least 3:1 against the chart (episodeColors.test.js).
// Unknown has no hue, so it doesn't read as one more episode.
export const EPISODE_COLORS = {
  "Pre-diagnostic": "#2171B5",
  Diagnostic: "#FFD92F",
  "Medical Decision-making": "#33A02C",
  Treatment: "#9E9AC8",
  "Follow-up": "#FB9A99",
  Unknown: "#F0F0F0",
};

const DEFAULT_DIMENSIONS = {
  svgWidth: 1320,
  plotLeft: 236,
  plotRight: 20,
  plotTop: 16,
  rowHeight: 52,
  stackSpacing: 8,
  // Closest two dot centres may sit before they count as overlapping.
  stackMinDistance: 10,
  // The same as stackSpacing, while stacks are collapsed: their markers are larger.
  collapsedStackSpacing: 10,
  footerHeight: 44,
  datePaddingDays: 21,
};

function normalizeString(value, fallback = "") {
  const normalized = String(value || "").trim();
  return normalized || fallback;
}

export function normalizeEpisodeLabel(episodeValue) {
  const rawLabel = normalizeString(episodeValue, "Unknown");
  const normalized = rawLabel.toLowerCase();

  if (normalized.includes("medical") && normalized.includes("decision")) {
    return "Medical Decision-making";
  }

  if (normalized.includes("pre") && normalized.includes("diagnostic")) {
    return "Pre-diagnostic";
  }

  if (normalized === "unknown") {
    return "Unknown";
  }

  if (normalized.includes("diagnostic")) {
    return "Diagnostic";
  }

  if (normalized.includes("treat")) {
    return "Treatment";
  }

  if (normalized.includes("follow")) {
    return "Follow-up";
  }

  return rawLabel;
}

// Shown to the reader: the patient view's one date format, "Jan 23, 2010".
function formatDateLabel(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return formatDisplayDate(date);
}

function formatDateTimeLabel(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  const hours = `${date.getHours()}`.padStart(2, "0");
  const minutes = `${date.getMinutes()}`.padStart(2, "0");
  const seconds = `${date.getSeconds()}`.padStart(2, "0");
  return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
}

// Below this many pixels per tick, labels start to crowd each other.
export const MIN_TICK_SPACING = 150;

export function resolveResponsiveTickCount(plotWidth, maxTickCount = 7) {
  const numericPlotWidth = Math.max(0, Number(plotWidth) || 0);
  const numericMaxTickCount = Math.max(2, Number(maxTickCount) || 7);
  return Math.min(
    numericMaxTickCount,
    Math.max(2, Math.floor(numericPlotWidth / MIN_TICK_SPACING) + 1)
  );
}

// `timeZone` must match how the timeline built its dates: document dates are
// local (`new Date(year, month, day)`), event dates are UTC midnight. Formatting
// a UTC-midnight date in local time prints the previous day across the Americas.
export function formatTickLabel(date, dateRangeDays, { timeZone } = {}) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }

  const options =
    dateRangeDays >= 370
      ? { month: "short", year: "numeric" }
      : { month: "short", day: "numeric" };

  return new Intl.DateTimeFormat("en-US", timeZone ? { ...options, timeZone } : options).format(
    date
  );
}

function resolveDateDomain(reports, datePaddingDays) {
  const datedReports = reports.filter((report) => report.dateObject instanceof Date);

  if (datedReports.length === 0) {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 1);
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 1);

    return { startDate, endDate };
  }

  const minDate = new Date(
    Math.min(...datedReports.map((report) => report.dateObject.getTime()))
  );
  const maxDate = new Date(
    Math.max(...datedReports.map((report) => report.dateObject.getTime()))
  );

  const startDate = new Date(minDate);
  const endDate = new Date(maxDate);

  if (startDate.getTime() === endDate.getTime()) {
    startDate.setDate(startDate.getDate() - datePaddingDays);
    endDate.setDate(endDate.getDate() + datePaddingDays);
    return { startDate, endDate };
  }

  startDate.setDate(startDate.getDate() - datePaddingDays);
  endDate.setDate(endDate.getDate() + datePaddingDays);
  return { startDate, endDate };
}

function resolveReportTypes(reports, reportTypes = []) {
  const normalizedProvidedTypes = (Array.isArray(reportTypes) ? reportTypes : [])
    .map((reportType) => normalizeString(reportType))
    .filter(Boolean);

  const ordered = [];
  const seen = new Set();

  normalizedProvidedTypes.forEach((reportType) => {
    if (!seen.has(reportType)) {
      seen.add(reportType);
      ordered.push(reportType);
    }
  });

  reports.forEach((report) => {
    if (!seen.has(report.type)) {
      seen.add(report.type);
      ordered.push(report.type);
    }
  });

  return ordered;
}

/**
 * The key's episodes: always every one in EPISODE_ORDER, with a count of 0 when the patient has no
 * such documents, then any other episode the documents name.
 */
function resolveEpisodeLegend(reports, episodeCounts = {}) {
  const countsFromReports = reports.reduce((accumulator, report) => {
    const episodeLabel = report.episodeLabel;
    accumulator[episodeLabel] = (accumulator[episodeLabel] || 0) + 1;
    return accumulator;
  }, {});

  const mergedCounts = {
    ...Object.fromEntries(EPISODE_ORDER.map((label) => [label, 0])),
    ...countsFromReports,
  };
  // Count keys can arrive in lower case. An episode outside EPISODE_ORDER takes its documents' own
  // spelling, so it isn't listed twice.
  const labelByLowerCase = new Map(
    Object.keys(mergedCounts).map((label) => [label.toLowerCase(), label])
  );
  Object.entries(episodeCounts || {}).forEach(([episodeName, count]) => {
    const normalizedLabel = normalizeEpisodeLabel(episodeName);
    const episodeLabel = labelByLowerCase.get(normalizedLabel.toLowerCase()) || normalizedLabel;
    mergedCounts[episodeLabel] = Math.max(
      Number(mergedCounts[episodeLabel] || 0),
      Number(count || 0)
    );
  });

  const sortEpisodes = (leftEpisode, rightEpisode) => {
    const leftOrder = EPISODE_ORDER.indexOf(leftEpisode);
    const rightOrder = EPISODE_ORDER.indexOf(rightEpisode);

    if (leftOrder !== -1 || rightOrder !== -1) {
      if (leftOrder === -1) {
        return 1;
      }
      if (rightOrder === -1) {
        return -1;
      }
      return leftOrder - rightOrder;
    }

    return leftEpisode.localeCompare(rightEpisode, undefined, {
      sensitivity: "base",
      numeric: true,
    });
  };

  return Object.keys(mergedCounts)
    .sort(sortEpisodes)
    .map((label) => ({
      label,
      key: label,
      count: Number(mergedCounts[label] || 0),
      color: EPISODE_COLORS[label] || EPISODE_COLORS.Unknown,
    }))
    .filter((episode) => episode.count > 0 || EPISODE_ORDER.includes(episode.label));
}

export function resolveTicks(
  startDate,
  endDate,
  width,
  plotLeft,
  tickCount = 7,
  { timeZone } = {}
) {
  if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
    return [];
  }

  const domainStart = startDate.getTime();
  const domainEnd = endDate.getTime();
  const domainSpan = Math.max(1, domainEnd - domainStart);
  const dateRangeDays = domainSpan / (1000 * 60 * 60 * 24);
  const plotWidth = width;

  return Array.from({ length: tickCount }).map((_, index) => {
    const ratio = tickCount === 1 ? 0 : index / (tickCount - 1);
    const date = new Date(domainStart + domainSpan * ratio);

    return {
      date,
      x: plotLeft + plotWidth * ratio,
      label: formatTickLabel(date, dateRangeDays, { timeZone }),
    };
  });
}

/**
 * Overview-strip rows for the document timeline: one row per report type, in
 * lane order, with a zero-width mark per dated document at its full-domain x.
 */
export function buildDocumentOverviewRows(rows = [], points = []) {
  return (rows || []).map((row) => ({
    key: row.type,
    marks: (points || [])
      .filter(
        (point) =>
          point.type === row.type &&
          point.dateObject instanceof Date &&
          !Number.isNaN(point.dateObject.getTime())
      )
      .map((point) => ({
        key: point.id,
        x1: point.x,
        x2: point.x,
        color: point.episodeColor,
      })),
  }));
}

const compareIds = (left, right) =>
  String(left).localeCompare(String(right), undefined, { sensitivity: "base", numeric: true });

/**
 * Stacks overlapping dots of ONE lane, like overlapping calendar events.
 * Dots sorted by screen x (then id) take the lowest slot whose last dot is at
 * least `minDistance` away; each connected cluster of colliding dots is then
 * centred on the lane's centre line, `spacing` apart. A dot with no collisions
 * gets offsetY 0. Returns new points (input order) with stackIndex, stackCount
 * and offsetY added.
 */
export function stackOverlappingPoints(points = [], { getX = (point) => point.x, minDistance = 0, spacing = 0 } = {}) {
  const entries = (points || [])
    .map((point, order) => ({ point, order, x: Number(getX(point)) }))
    .sort((left, right) => left.x - right.x || compareIds(left.point.id, right.point.id));

  const slotLastX = [];
  const results = new Array(entries.length);
  let cluster = [];
  let lastX = -Infinity;

  const closeCluster = () => {
    const stackCount = cluster.reduce((max, item) => Math.max(max, item.slot + 1), 1);
    cluster.forEach((item) => {
      results[item.order] = {
        ...item.point,
        stackIndex: item.slot,
        stackCount,
        offsetY: (item.slot - (stackCount - 1) / 2) * spacing,
      };
    });
    cluster = [];
    slotLastX.length = 0;
  };

  entries.forEach((entry) => {
    if (cluster.length > 0 && !(entry.x - lastX < minDistance)) {
      closeCluster();
    }
    let slot = slotLastX.findIndex((slotX) => !(entry.x - slotX < minDistance));
    if (slot === -1) {
      slot = slotLastX.length;
    }
    slotLastX[slot] = entry.x;
    lastX = entry.x;
    cluster.push({ ...entry, slot });
  });
  if (cluster.length > 0) {
    closeCluster();
  }

  return results.filter(Boolean);
}

/**
 * `stackOverlappingPoints` per lane (points' `type`), also setting `y` from the
 * point's `rowY` plus its offset. Returns points in input order.
 */
export function stackPointsByLane(points = [], options = {}) {
  const lanes = new Map();
  (points || []).forEach((point, index) => {
    if (!lanes.has(point.type)) {
      lanes.set(point.type, []);
    }
    lanes.get(point.type).push({ point: { ...point, __order: index }, index });
  });

  const stacked = [];
  lanes.forEach((laneEntries) => {
    stackOverlappingPoints(
      laneEntries.map((entry) => entry.point),
      options
    ).forEach((point) => {
      const { __order, ...rest } = point;
      stacked[__order] = { ...rest, y: point.rowY + point.offsetY };
    });
  });
  return stacked.filter(Boolean);
}

const isValidDate = (date) => date instanceof Date && !Number.isNaN(date.getTime());

// Documents without a date sit at the start of the chart, so they never join dated ones.
const getStackKey = (point) => `${point.episodeLabel}|${isValidDate(point.dateObject)}`;

function groupBy(items, getKey) {
  const groups = new Map();
  items.forEach((item) => {
    const key = getKey(item);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  });
  return [...groups.values()];
}

/** Splits `points`, sorted by x, wherever two neighbors are at least `minDistance` apart. */
function splitIntoRuns(points, { getX, minDistance }) {
  const runs = [];
  [...points]
    .sort((left, right) => getX(left) - getX(right) || compareIds(left.id, right.id))
    .forEach((point, index, sorted) => {
      if (index > 0 && getX(point) - getX(sorted[index - 1]) < minDistance) {
        runs[runs.length - 1].push(point);
      } else {
        runs.push([point]);
      }
    });
  return runs;
}

/**
 * A run can go on for years when documents are frequent, and one marker in the middle of it would
 * say little about their dates. So a long run becomes several markers, each for a part at least
 * four `minDistance` wide: enough that they never overlap, even where one is moved to stay in view
 * (resolveCollapsedX).
 */
function splitLongRun(run, { getX, minDistance }) {
  const start = getX(run[0]);
  const width = getX(run[run.length - 1]) - start;
  const partCount = Math.max(1, Math.floor(width / (4 * minDistance)));
  if (!(partCount > 1)) {
    return [run];
  }
  return groupBy(run, (point) =>
    Math.min(partCount - 1, Math.floor(((getX(point) - start) / width) * partCount))
  );
}

/**
 * Collapses stacks: documents of one lane AND one episode that overlap become one marker, with
 * those documents, in date order, as its `documents`. It sits in the middle of them; `firstX` and
 * `lastX` are the ends. A document that overlaps none of its own episode is returned as it is.
 *
 * Markers of one lane and episode never overlap each other, so a lane never stacks more markers
 * than it has episodes there (see countCollapsedDepth).
 */
export function collapseStacks(points = [], { getX = (point) => point.x, minDistance = 0 } = {}) {
  const options = { getX, minDistance };
  return groupBy(points || [], (point) => `${point.type}|${getStackKey(point)}`)
    .flatMap((group) => splitIntoRuns(group, options))
    .flatMap((run) => splitLongRun(run, options))
    .map((documents) => {
      if (documents.length === 1) {
        return documents[0];
      }
      const firstX = documents[0].x;
      const lastX = documents[documents.length - 1].x;
      // The first document's id and date: the marker keeps its identity, and so the keyboard
      // focus, when zooming adds or removes later documents.
      return { ...documents[0], documents, firstX, lastX, x: (firstX + lastX) / 2 };
    });
}

/**
 * Where a collapsed marker is drawn: in the middle of its documents or, when that is out of view
 * while some of them are in view, at the edge. `toScreenX` places an x at the current zoom.
 */
export function resolveCollapsedX(marker, { toScreenX, viewStart, viewEnd }) {
  const inView = Math.min(Math.max(toScreenX(marker.x), viewStart), viewEnd);
  return Math.min(Math.max(inView, toScreenX(marker.firstX)), toScreenX(marker.lastX));
}

/**
 * The most markers that one lane's collapsed stacks can put on top of each other, at any zoom.
 * Zooming in splits stacks, which can bring two episodes' markers closer together than they were,
 * so this counts the episodes in each run of overlapping documents, not the markers at one zoom.
 */
function countCollapsedDepth(points, minDistance) {
  return splitIntoRuns(points, { getX: (point) => point.x, minDistance }).reduce(
    (depth, run) => Math.max(depth, new Set(run.map(getStackKey)).size),
    1
  );
}

/** Lane height that holds `depth` stacked dots without touching the next lane. */
export function resolveLaneHeight(depth, rowHeight, spacing) {
  return Math.max(rowHeight, Math.max(1, depth) * spacing + rowHeight - spacing);
}

function buildPointLayout({ reports, reportTypes, dimensions, dateDomain, areStacksCollapsed }) {
  const domainStartMs = dateDomain.startDate.getTime();
  const domainEndMs = dateDomain.endDate.getTime();
  const domainSpan = Math.max(1, domainEndMs - domainStartMs);

  const scaleX = (dateObject) => {
    if (!(dateObject instanceof Date) || Number.isNaN(dateObject.getTime())) {
      return dimensions.plotLeft;
    }

    const ratio = Math.max(0, Math.min(1, (dateObject.getTime() - domainStartMs) / domainSpan));
    return dimensions.plotLeft + dimensions.plotWidth * ratio;
  };

  const typeIndex = new Map(reportTypes.map((reportType, index) => [reportType, index]));

  // Full-domain (zoom 1, the minimum) stacking sets each lane's height: zooming
  // in only spreads dots apart, so no later view stacks deeper.
  const baseByType = new Map();
  const basePoints = [];
  reports.forEach((report) => {
    if (typeIndex.has(report.type)) {
      basePoints.push({
        id: report.id,
        type: report.type,
        x: scaleX(report.dateObject),
        episodeLabel: report.episodeLabel,
        dateObject: report.dateObject,
      });
    }
  });
  const depthByType = new Map();
  // Per lane: documents of different types on one date are in different lanes, so they don't stack.
  stackPointsByLane(basePoints, {
    minDistance: dimensions.stackMinDistance,
    spacing: dimensions.stackSpacing,
  }).forEach((point) => {
    baseByType.set(point.id, point);
    depthByType.set(point.type, Math.max(depthByType.get(point.type) || 1, point.stackCount));
  });

  const resolveHeight = (reportType) => {
    const { rowHeight, stackSpacing, collapsedStackSpacing } = dimensions;
    const depth = depthByType.get(reportType) || 1;
    if (!areStacksCollapsed) {
      return resolveLaneHeight(depth, rowHeight, stackSpacing);
    }
    const collapsedDepth = countCollapsedDepth(
      basePoints.filter((point) => point.type === reportType),
      dimensions.stackMinDistance
    );
    // The markers are larger, but where nothing collapses that must not make the lane taller.
    return Math.min(
      resolveLaneHeight(collapsedDepth, rowHeight, collapsedStackSpacing),
      resolveLaneHeight(Math.max(depth, collapsedDepth), rowHeight, stackSpacing)
    );
  };

  let laneTop = dimensions.plotTop;
  const rows = reportTypes.map((reportType, index) => {
    const height = resolveHeight(reportType);
    const row = {
      type: reportType,
      rowIndex: index,
      top: laneTop,
      height,
      y: laneTop + height / 2,
    };
    laneTop += height;
    return row;
  });
  const rowByType = new Map(rows.map((row) => [row.type, row]));

  const points = [];
  reports.forEach((report) => {
    const row = rowByType.get(report.type);
    if (!row) {
      return;
    }
    const base = baseByType.get(report.id);

    points.push({
      id: report.id,
      type: report.type,
      name: report.name,
      episodeLabel: report.episodeLabel,
      episodeColor: report.episodeColor,
      dateObject: report.dateObject,
      dateLabel: report.dateLabel,
      formattedDate: report.formattedDate,
      rowIndex: row.rowIndex,
      x: scaleX(report.dateObject),
      y: row.y + (base?.offsetY || 0),
      rowY: row.y,
      stackIndex: base?.stackIndex || 0,
      stackCount: base?.stackCount || 1,
    });
  });

  const rowsWithCounts = rows.map((row) => ({
    ...row,
    count: points.filter((point) => point.type === row.type).length,
  }));

  return {
    points,
    rows: rowsWithCounts,
    plotHeight: laneTop - dimensions.plotTop,
  };
}

function resolveReportDate(report) {
  return parseDocumentDate(report?.timelineDate || report?.date) || parseDocumentDate(report?.date);
}

/**
 * The document timeline's own date domain: its dated documents padded by
 * `datePaddingDays`. Null whenever the chart isn't drawn (no dated documents,
 * or every document sharing one timestamp), so a linked timeline never widens
 * the shared domain for a chart nobody can see.
 */
export function resolveTimelineDateDomain(
  timelineData = {},
  { datePaddingDays = DEFAULT_DIMENSIONS.datePaddingDays } = {}
) {
  const reportsWithIds = (Array.isArray(timelineData?.reportData) ? timelineData.reportData : [])
    .filter((report) => normalizeString(report?.id));
  const datedReports = reportsWithIds
    .map((report) => ({ dateObject: resolveReportDate(report) }))
    .filter((report) => report.dateObject instanceof Date && !Number.isNaN(report.dateObject.getTime()));
  const uniqueTimestamps = new Set(datedReports.map((report) => report.dateObject.getTime()));

  // Mirrors buildTimelineChartModel's `hasDateCollapse`.
  if (datedReports.length === 0 || (reportsWithIds.length > 1 && uniqueTimestamps.size === 1)) {
    return null;
  }
  return resolveDateDomain(datedReports, datePaddingDays);
}

/**
 * `options` holds the layout dimensions, plus an optional `dateDomain` that
 * replaces the documents' own domain (used when the timeline is linked to the
 * Event Timeline and both share one), and `areStacksCollapsed`, which makes the
 * lanes only as tall as collapsed stacks need (see collapseStacks).
 */
export function buildTimelineChartModel(timelineData = {}, options = {}) {
  const {
    dateDomain: dateDomainOverride,
    areStacksCollapsed = false,
    ...layoutOptions
  } = options || {};
  const reportData = Array.isArray(timelineData?.reportData) ? timelineData.reportData : [];

  const reports = reportData
    .map((report) => {
      const id = normalizeString(report?.id);
      if (!id) {
        return null;
      }

      const episodeLabel = normalizeEpisodeLabel(report?.episode);
      const resolvedDate = resolveReportDate(report);

      return {
        id,
        type: normalizeString(report?.type, "Unknown"),
        name: normalizeString(report?.name, id),
        formattedDate: normalizeString(report?.formattedDate),
        dateObject: resolvedDate,
        dateLabel: formatDateLabel(resolvedDate),
        dateTimeLabel: formatDateTimeLabel(resolvedDate),
        episodeLabel,
        episodeColor: EPISODE_COLORS[episodeLabel] || EPISODE_COLORS.Unknown,
        dateSource: normalizeString(report?.timelineDateSource, "date"),
      };
    })
    .filter(Boolean)
    .sort((leftReport, rightReport) => {
      const leftMs = leftReport.dateObject instanceof Date ? leftReport.dateObject.getTime() : Number.NaN;
      const rightMs = rightReport.dateObject instanceof Date ? rightReport.dateObject.getTime() : Number.NaN;

      if (Number.isFinite(leftMs) && Number.isFinite(rightMs) && leftMs !== rightMs) {
        return leftMs - rightMs;
      }

      if (Number.isFinite(leftMs) && !Number.isFinite(rightMs)) {
        return -1;
      }

      if (!Number.isFinite(leftMs) && Number.isFinite(rightMs)) {
        return 1;
      }

      return leftReport.id.localeCompare(rightReport.id, undefined, {
        sensitivity: "base",
        numeric: true,
      });
    });

  const reportTypes = resolveReportTypes(reports, timelineData?.reportTypes);
  const hasDomainOverride =
    dateDomainOverride?.startDate instanceof Date &&
    dateDomainOverride?.endDate instanceof Date &&
    dateDomainOverride.endDate.getTime() > dateDomainOverride.startDate.getTime();
  const dateDomain = hasDomainOverride
    ? {
        startDate: new Date(dateDomainOverride.startDate.getTime()),
        endDate: new Date(dateDomainOverride.endDate.getTime()),
      }
    : resolveDateDomain(
        reports,
        Number(layoutOptions.datePaddingDays || DEFAULT_DIMENSIONS.datePaddingDays)
      );

  const dimensions = {
    ...DEFAULT_DIMENSIONS,
    ...layoutOptions,
    plotWidth:
      Number(layoutOptions.svgWidth || DEFAULT_DIMENSIONS.svgWidth) -
      Number(layoutOptions.plotLeft || DEFAULT_DIMENSIONS.plotLeft) -
      Number(layoutOptions.plotRight || DEFAULT_DIMENSIONS.plotRight),
  };

  const { points, rows, plotHeight } = buildPointLayout({
    reports,
    reportTypes,
    dimensions,
    dateDomain,
    areStacksCollapsed,
  });

  const chartHeight = dimensions.plotTop + plotHeight + dimensions.footerHeight;
  const episodes = resolveEpisodeLegend(reports, timelineData?.episodeCounts);
  const validDatePoints = points.filter(
    (point) => point.dateObject instanceof Date && !Number.isNaN(point.dateObject.getTime())
  );
  const uniqueDateTimeValues = new Set(validDatePoints.map((point) => point.dateObject.getTime()));
  const uniqueDateDays = new Set(
    validDatePoints.map((point) => {
      const date = point.dateObject;
      return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    })
  );
  const hasDateCollapse = points.length > 1 && uniqueDateTimeValues.size === 1;
  const collapsedDateLabel =
    hasDateCollapse && validDatePoints.length > 0
      ? formatDateTimeLabel(validDatePoints[0].dateObject)
      : "";

  return {
    dimensions: {
      ...dimensions,
      svgHeight: chartHeight,
      baselineY: dimensions.plotTop + plotHeight,
    },
    dateDomain,
    ticks: resolveTicks(
      dateDomain.startDate,
      dateDomain.endDate,
      dimensions.plotWidth,
      dimensions.plotLeft
    ),
    points,
    rows,
    episodes,
    totalReports: points.length,
    dateDiagnostics: {
      uniqueDateTimeCount: uniqueDateTimeValues.size,
      uniqueDateCount: uniqueDateDays.size,
      hasDateCollapse,
      collapsedDateLabel,
    },
  };
}
