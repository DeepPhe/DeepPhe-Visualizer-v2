import {
  buildTimelineChartModel,
  collapseStacks,
  resolveCollapsedX,
  resolveTimelineDateDomain,
  stackOverlappingPoints,
  stackPointsByLane,
} from "../timelineChartLayout";

function timelineData(dates) {
  return {
    reportData: dates.map((date, index) => ({
      id: `doc-${index + 1}`,
      name: `Doc ${index + 1}`,
      date,
      type: "Clinical note",
      episode: "Diagnostic",
    })),
  };
}

const LAYOUT = { svgWidth: 1000, plotLeft: 200, plotRight: 25 };

describe("document timeline date domain", () => {
  it("pads its dated documents by 21 days", () => {
    const domain = resolveTimelineDateDomain(timelineData(["201003161030", "201102011200"]));
    expect(domain.startDate.getTime()).toBe(new Date(2010, 1, 23, 10, 30).getTime());
    expect(domain.endDate.getTime()).toBe(new Date(2011, 1, 22, 12, 0).getTime());
  });

  it("has no domain when the chart isn't drawn", () => {
    expect(resolveTimelineDateDomain({})).toBeNull();
    expect(resolveTimelineDateDomain(timelineData(["not a date"]))).toBeNull();
    // Every document on one timestamp: the chart gives way to episode dropdowns.
    expect(resolveTimelineDateDomain(timelineData(["201003161030", "201003161030"]))).toBeNull();
    // A single document still draws, padded either side.
    expect(resolveTimelineDateDomain(timelineData(["201003161030"]))).not.toBeNull();
  });

  it("matches the domain the chart model builds by itself", () => {
    const data = timelineData(["201003161030", "201006011000", "201102011200"]);
    expect(buildTimelineChartModel(data, LAYOUT).dateDomain).toEqual(
      resolveTimelineDateDomain(data)
    );
  });

  it("places documents against a shared domain when one is given", () => {
    const data = timelineData(["201003161030", "201102011200"]);
    const shared = { startDate: new Date(2009, 0, 1), endDate: new Date(2011, 5, 1) };
    const model = buildTimelineChartModel(data, { ...LAYOUT, dateDomain: shared });

    expect(model.dateDomain).toEqual(shared);
    const spanMs = shared.endDate.getTime() - shared.startDate.getTime();
    const expectedX =
      LAYOUT.plotLeft +
      model.dimensions.plotWidth *
        ((new Date(2010, 2, 16, 10, 30).getTime() - shared.startDate.getTime()) / spanMs);
    expect(model.points[0].x).toBeCloseTo(expectedX, 6);
    // The domain override is not a layout dimension.
    expect(model.dimensions.dateDomain).toBeUndefined();
  });
});

describe("stackOverlappingPoints", () => {
  const opts = { minDistance: 10, spacing: 8 };
  const pt = (id, x) => ({ id, x });
  const offsets = (points) => Object.fromEntries(points.map((p) => [p.id, p.offsetY]));

  it("leaves dots that do not overlap on the centre line", () => {
    const result = stackOverlappingPoints([pt("a", 0), pt("b", 50)], opts);
    expect(offsets(result)).toEqual({ a: 0, b: 0 });
    expect(result.every((p) => p.stackCount === 1)).toBe(true);
  });

  it("stacks dots a day apart that are closer than the minimum distance", () => {
    const result = stackOverlappingPoints([pt("a", 0), pt("b", 3)], opts);
    expect(offsets(result)).toEqual({ a: -4, b: 4 });
  });

  it("uses 2 slots for a chain whose ends do not collide", () => {
    const result = stackOverlappingPoints([pt("a", 0), pt("b", 8), pt("c", 16)], opts);
    expect(result.map((p) => p.stackIndex)).toEqual([0, 1, 0]);
    expect(result.every((p) => p.stackCount === 2)).toBe(true);
  });

  it("stacks same-day documents in id order", () => {
    const result = stackOverlappingPoints([pt("doc_b", 5), pt("doc_a", 5)], opts);
    expect(result.find((p) => p.id === "doc_a").stackIndex).toBe(0);
    expect(result.find((p) => p.id === "doc_b").stackIndex).toBe(1);
  });

  it("centres each cluster separately", () => {
    const result = stackOverlappingPoints([pt("a", 0), pt("b", 2), pt("c", 100)], opts);
    expect(offsets(result)).toEqual({ a: -4, b: 4, c: 0 });
  });

  it("stops stacking once zooming in separates the dots", () => {
    const points = [pt("a", 0), pt("b", 3)];
    const zoomed = stackOverlappingPoints(points, { ...opts, getX: (p) => p.x * 4 });
    expect(offsets(zoomed)).toEqual({ a: 0, b: 0 });
  });
});

describe("stacked lanes in the chart model", () => {
  const model = (dates) =>
    buildTimelineChartModel({
      reportTypes: ["Progress Note", "Radiology Report"],
      reportData: dates.map(([id, type, date]) => ({ id, type, date, episode: "Treatment" })),
    });

  it("keeps lane heights unchanged without overlaps", () => {
    const m = model([["a", "Progress Note", "2020-01-01"], ["b", "Radiology Report", "2021-01-01"]]);
    expect(m.rows.map((r) => r.height)).toEqual([m.dimensions.rowHeight, m.dimensions.rowHeight]);
  });

  it("grows the lane and chart for documents a day apart", () => {
    const flat = model([["a", "Progress Note", "2020-01-01"], ["b", "Radiology Report", "2021-01-01"]]);
    const m = model([
      ["a", "Progress Note", "2020-01-01"],
      ["b", "Progress Note", "2020-01-02"],
      ["c", "Radiology Report", "2021-01-01"],
    ]);
    const { rowHeight, stackSpacing } = m.dimensions;
    expect(m.rows[0].height).toBe(2 * stackSpacing + rowHeight - stackSpacing);
    expect(m.rows[1].top).toBe(m.rows[0].top + m.rows[0].height);
    expect(m.dimensions.svgHeight).toBe(flat.dimensions.svgHeight + stackSpacing);
  });

  it("stacks per lane: documents of different types on one date don't make lanes taller", () => {
    const m = model([
      ["a", "Progress Note", "2020-01-01"],
      ["b", "Radiology Report", "2020-01-01"],
      ["c", "Radiology Report", "2021-01-01"],
    ]);
    expect(m.rows.map((r) => r.height)).toEqual([m.dimensions.rowHeight, m.dimensions.rowHeight]);
    expect(m.points.every((point) => point.stackCount === 1)).toBe(true);
  });
});

describe("collapsed stacks (#43)", () => {
  const opts = { minDistance: 10 };
  const pt = (id, x, { type = "Note", episodeLabel = "Treatment", dateObject = new Date(2020, 0, 1) } = {}) => ({
    id,
    x,
    type,
    episodeLabel,
    dateObject,
  });
  const ids = (markers) =>
    markers.map((marker) => (marker.documents || [marker]).map(({ id }) => id).join("+")).sort();

  it("joins documents of one type and episode that overlap, in date order", () => {
    const [marker, ...others] = collapseStacks([pt("c", 14), pt("a", 0), pt("b", 8)], opts);
    expect(others).toEqual([]);
    expect(marker.documents.map(({ id }) => id)).toEqual(["a", "b", "c"]);
    expect(marker).toMatchObject({ id: "a", firstX: 0, lastX: 14, x: 7 });
  });

  it("keeps episodes, types and undated documents apart, and single documents as they are", () => {
    const alone = pt("alone", 50);
    const markers = collapseStacks(
      [
        pt("a", 0),
        pt("b", 1, { episodeLabel: "Diagnostic" }),
        pt("c", 2),
        pt("d", 2, { type: "Report" }),
        pt("e", 2, { dateObject: null }),
        alone,
      ],
      opts
    );
    expect(ids(markers)).toEqual(["a+c", "alone", "b", "d", "e"]);
    expect(markers).toContain(alone);
  });

  it("splits them again at a zoom where they no longer overlap", () => {
    const points = [pt("a", 0), pt("b", 3), pt("c", 9)];
    expect(ids(collapseStacks(points, { ...opts, getX: ({ x }) => x * 2 }))).toEqual(["a+b", "c"]);
    expect(ids(collapseStacks(points, { ...opts, getX: ({ x }) => x * 4 }))).toEqual(["a", "b", "c"]);
  });

  it("makes several markers of a long run, so that one doesn't stand for years", () => {
    const points = Array.from({ length: 100 }, (_, index) => pt(`d${index}`, index * 5));
    const markers = collapseStacks(points, opts);
    expect(markers.reduce((sum, { documents }) => sum + documents.length, 0)).toBe(100);
    expect(markers).toHaveLength(12);
    markers.forEach(({ firstX, lastX }) => expect(lastX - firstX).toBeLessThan(80));
  });

  it("draws a marker at the edge while only some of its documents are in view", () => {
    const at = (shift) =>
      resolveCollapsedX(
        { x: 20, firstX: 0, lastX: 40 },
        { toScreenX: (x) => x + shift, viewStart: 100, viewEnd: 200 }
      );
    expect(at(120)).toBe(140);
    expect(at(70)).toBe(100);
    expect(at(190)).toBe(200);
    // None of them in view: neither is the marker.
    expect(at(0)).toBe(40);
  });

  it("only needs a lane as tall as its episodes", () => {
    const reportData = ["01", "02", "03", "04"].map((day) => ({
      id: day,
      type: "Note",
      date: `2020-01-${day}`,
      episode: "Treatment",
    }));
    reportData.push({ id: "z", type: "Note", date: "2024-01-01", episode: "Treatment" });
    const height = (reports, areStacksCollapsed) =>
      buildTimelineChartModel({ reportData: reports }, { areStacksCollapsed }).rows[0].height;
    const { rowHeight, stackSpacing } = buildTimelineChartModel({ reportData }).dimensions;

    expect(height(reportData, false)).toBe(rowHeight + 3 * stackSpacing);
    expect(height(reportData, true)).toBe(rowHeight);
    const mixed = [...reportData, { ...reportData[0], id: "x", episode: "Diagnostic" }];
    expect(height(mixed, true)).toBeGreaterThan(rowHeight);
    expect(height(mixed, true)).toBeLessThan(height(mixed, false));
  });

  it("counts every document once, and fits its lane, at any zoom and position", () => {
    let seed = 43;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let round = 0; round < 60; round += 1) {
      const count = 2 + Math.floor(random() * 60);
      const reportData = Array.from({ length: count }, (_, index) => ({
        id: `d${index}`,
        type: "Note",
        date: new Date(2020, 0, 1 + Math.floor(random() ** 2 * 900)).toISOString().slice(0, 10),
        episode: ["Treatment", "Diagnostic", "Unknown"][Math.floor(random() * 3)],
      }));
      const { points, rows, dimensions } = buildTimelineChartModel(
        { reportData },
        { areStacksCollapsed: true }
      );
      const { plotLeft, plotWidth, stackMinDistance: minDistance } = dimensions;
      const slots = (rows[0].height - dimensions.rowHeight) / dimensions.stackSpacing + 1;
      for (let zoom = 1; zoom <= 16; zoom *= 1.3) {
        const start = random() * plotWidth * (zoom - 1);
        const toScreenX = (x) => plotLeft + zoom * (x - plotLeft) - start;
        const markers = collapseStacks(points, { getX: ({ x }) => zoom * x, minDistance }).map(
          (marker) => ({
            ...marker,
            screenX: marker.documents
              ? resolveCollapsedX(marker, {
                  toScreenX,
                  viewStart: plotLeft,
                  viewEnd: plotLeft + plotWidth,
                })
              : toScreenX(marker.x),
          })
        );
        const documentIds = markers.flatMap(({ documents, id }) =>
          documents ? documents.map((document) => document.id) : [id]
        );
        expect(documentIds).toHaveLength(points.length);
        expect(new Set(documentIds).size).toBe(points.length);
        const stacked = stackPointsByLane(markers, { getX: ({ screenX }) => screenX, minDistance });
        expect(Math.max(...stacked.map(({ stackCount }) => stackCount))).toBeLessThanOrEqual(slots);
      }
    }
  });
});

describe("episodes in the chart model", () => {
  const report = (id, episode, date) => ({ id, type: "Note", episode, date });
  const ORDER = [
    "Pre-diagnostic",
    "Diagnostic",
    "Medical Decision-making",
    "Treatment",
    "Follow-up",
    "Unknown",
  ];
  const counts = (m) => m.episodes.map(({ label, count }) => `${label} (${count})`);

  it("lists every episode in the order of care, with 0 for those without documents (#87, #88)", () => {
    const m = buildTimelineChartModel({
      reportData: [report("a", "unknown", "2020-03-01"), report("b", "Diagnostic", "2020-01-01")],
      episodeCounts: { unknown: 1, diagnostic: 1 },
    });
    expect(m.episodes.map(({ label }) => label)).toEqual(ORDER);
    expect(m.episodes.map(({ count }) => count)).toEqual([0, 1, 0, 0, 0, 1]);
  });

  it("keeps an episode outside the list, once, with its document and date", () => {
    const m = buildTimelineChartModel({
      reportData: [report("a", "Surveillance", "2020-03-01"), report("b", "Treatment", "2020-01-01")],
      // The count keys arrive in lower case.
      episodeCounts: { surveillance: 1, treatment: 1 },
    });
    expect(counts(m)).toEqual([
      "Pre-diagnostic (0)",
      "Diagnostic (0)",
      "Medical Decision-making (0)",
      "Treatment (1)",
      "Follow-up (0)",
      "Unknown (0)",
      "Surveillance (1)",
    ]);
    // Documents stay in date order, whatever their episode.
    expect(m.points.map(({ id, episodeLabel, dateLabel }) => [id, episodeLabel, dateLabel])).toEqual([
      ["b", "Treatment", "Jan 1, 2020"],
      ["a", "Surveillance", "Mar 1, 2020"],
    ]);
  });
});
