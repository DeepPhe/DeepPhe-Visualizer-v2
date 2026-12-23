// Event relation timeline constants.
//
// Ported from DeepPhe-Viz-v2-alpha
// (src/components/Charts/EventRelationTimeline/timelineConstants.js).
// Layout values are kept at the alpha's numbers so the chart lays out identically.

export const FAKE_PATIENT_EVENT_TIMELINE_ID = "fake_patient1";

export const EVENT_RELATION_TIMELINE_ASSET_PATH =
  "/data/event-timelines/fake_patient1.tsv";

export const PATIENT_DEMOGRAPHICS_ASSET_PATH =
  "/data/demographics/patient_demographics.json";

export const EVENT_RELATION_TIMELINE_SCOPE_ALL = "all";
export const EVENT_RELATION_TIMELINE_SCOPE_CURRENT_REPORT = "current-report";

// Lanes --------------------------------------------------------
// One lane per DeepPhe dpheGroup, under DeepPhe's own name, in draw order. The alpha merged
// these into "Finding", "Disease", "Stage, Grade" and "Treatment", which DeepPhe does not have
// and which put imaging and biopsies under "Treatment". The groups drawn are the alpha's.
export const LANE_GROUP_ORDER = Object.freeze([
  "Finding",
  "Clinical Test Result",
  "Gene",
  "Gene Product",
  "Disease or Disorder",
  "Neoplasm",
  "Mass",
  "Behavior",
  "Disease Stage Qualifier",
  "Disease Grade Qualifier",
  "Temporal Qualifier",
  "Severity",
  "Pathologic TNM Finding",
  "Generic TNM Finding",
  "Pharmacologic Substance",
  "Chemo/immuno/hormone Therapy Regimen",
  "Intervention or Procedure",
  "Imaging Device",
]);

// dpheGroup (lowercased) -> lane.
export const LANE_GROUPS = Object.freeze(
  Object.fromEntries(LANE_GROUP_ORDER.map((name) => [name.toLowerCase(), name]))
);

export const UNCATEGORIZED_LANE_GROUP = "Uncategorized";

// The four temporal relations the TSV may carry.
export const TEMPORAL_RELATIONS = Object.freeze(["On", "Overlaps", "After", "Before"]);

// Layout -------------------------------------------------------
export const PADDING = Object.freeze({ top: 15 });

export const MARGINS = Object.freeze({ top: 5, right: 20, bottom: 5, left: 200 });

export const ARROW = Object.freeze({ width: 20, LabelGap: 5, labelPadding: 10 });

export const TEXT = Object.freeze({
  widthPerLetter: 12,
  marginLeft: 10,
  mainRowHeight: 10,
  overviewRowHeight: 3,
});

export const TIMESPAN = Object.freeze({ padding: 8 });

// The alpha's rows were 15px. At 24px every event has the room a pointer target needs (WCAG
// 2.5.8). `markOffset` keeps the marks in the middle of the taller rows.
export const LANE = Object.freeze({ height: 24, GROUP_TOP_PADDING: 10, markOffset: 5 });

// The overview strip's own height comes from computeOverviewStripLayout in
// utils/patientView/timelineViewport.js, shared with the document timeline.
// This is only the space above it, clear of the age axis's guidelines.
export const OVERVIEW_TOP_GAP = 8;

export const AGE_AREA = Object.freeze({ height: 10, bottomPad: 10 });

export const GAPS = Object.freeze({ legendToMain: 5, pad: 25 });

// Top of the viewBox. The legend is HTML in the card header, so the chart
// reserves no band for it.
export const VIEWBOX_TOP = 0;

export const TIMELINE_PADDING_DAYS = 50;

// Right-hand gutter the alpha subtracts from the container to get the plot width.
export const PLOT_RIGHT_GUTTER = 25;

// Colors -------------------------------------------------------
// The alpha colors every mark green and reserves red for negation; lane group
// is conveyed by the row label, never by color.
export const RELATION_COLOR = "rgb(49, 163, 84)";
export const NEGATED_RELATION_COLOR = "rgb(255, 0, 0)";
export const COLLAPSED_CAP_COLOR = "rgb(128, 128, 128)";
export const SELECTED_OUTLINE_COLOR = "black";
export const DATE_ANCHOR_COLOR = "#d3d3d3";
export const HEATMAP_RANGE = Object.freeze(["#ffffff", "#006d2c"]);
export const HEATMAP_BIN_COUNT = 100;

// Age axis -----------------------------------------------------
// The alpha hardcoded `encounterAges = [53, 56]` with the note "replace with
// dynamic calculation when ready". Ages are now derived from the patient's date
// of birth, and the axis is omitted when no birth date is known rather than
// showing an age that contradicts the record.
