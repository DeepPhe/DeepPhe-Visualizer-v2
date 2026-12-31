import {
  computeChartGeometry,
  createCustomSortIndexMap,
  doPatientDotsFit,
  formatCountLabel,
  getPatientDotStep,
  normalizeChartData,
  computeCardChipsLayout,
  computeListRowLayout,
  computeSelectedChipsLayout,
  computeSelectedSectionLayout,
  countRowsInView,
  estimateChipLineCount,
  getSelectedRowsInPickOrder,
  partitionRowsBySelection,
  shouldShowPatientDots,
  sortChartData,
  sumRowCounts,
  toDotPatientIds,
} from "../horizontalBarFilterModel";

const row = (label, value, extra = {}) => ({ label, displayLabel: label, value, ...extra });

describe("normalizeChartData", () => {
  it("coerces values, fills displayLabel, de-duplicates patient ids, and drops empty labels", () => {
    const result = normalizeChartData([
      { label: "A", value: 5, patientIds: ["p1", "p1", "p2"] },
      { label: "  ", value: 3 },
      { label: "B", value: -2, includedValue: 1 },
      { label: "C", value: "not-a-number" },
    ]);

    expect(result.map((item) => item.label)).toEqual(["A", "B", "C"]);
    expect(result[0]).toMatchObject({ displayLabel: "A", value: 5, patientIds: ["p1", "p2"] });
    expect(result[1]).toMatchObject({ value: 0, includedValue: 1 }); // negative clamped to 0
    expect(result[2].value).toBe(0); // NaN -> 0
  });

  it("maps rollup/hierarchy flags from the raw payload", () => {
    const [item] = normalizeChartData([
      { label: "P", value: 1, _isRolledUp: true, _expandable: true, _isChild: false, _isExpandedParent: true },
    ]);
    expect(item).toMatchObject({ isRolledUp: true, isExpandable: true, isChild: false, isExpandedParent: true });
  });

  it("returns an empty array for non-array input", () => {
    expect(normalizeChartData(null)).toEqual([]);
    expect(normalizeChartData(undefined)).toEqual([]);
  });
});

describe("sortChartData (flat)", () => {
  const rows = [row("A", 1), row("B", 3), row("C", 2)];

  it("sorts by count descending then ascending", () => {
    expect(sortChartData(rows, { sortMode: "value-desc" }).map((r) => r.label)).toEqual(["B", "C", "A"]);
    expect(sortChartData(rows, { sortMode: "value-asc" }).map((r) => r.label)).toEqual(["A", "C", "B"]);
  });

  it("sorts alphabetically in both directions", () => {
    expect(sortChartData(rows, { sortMode: "alpha-asc" }).map((r) => r.label)).toEqual(["A", "B", "C"]);
    expect(sortChartData(rows, { sortMode: "alpha-desc" }).map((r) => r.label)).toEqual(["C", "B", "A"]);
  });

  it("honors a custom sort order for alpha modes", () => {
    const customSortIndexMap = createCustomSortIndexMap(["C", "A", "B"]);
    expect(
      sortChartData(rows, { sortMode: "alpha-asc", customSortIndexMap }).map((r) => r.label)
    ).toEqual(["C", "A", "B"]);
  });

  it("does not mutate the input array", () => {
    const input = [row("A", 1), row("B", 3)];
    sortChartData(input, { sortMode: "value-desc" });
    expect(input.map((r) => r.label)).toEqual(["A", "B"]);
  });
});

describe("sortChartData (hierarchical)", () => {
  it("sorts parents by mode and keeps children grouped under their parent", () => {
    const rows = [
      row("P1", 5, { isChild: false }),
      row("C1", 2, { isChild: true }),
      row("P2", 8, { isChild: false }),
    ];
    const sorted = sortChartData(rows, { sortMode: "value-desc", hasHierarchyRows: true });
    expect(sorted.map((r) => r.label)).toEqual(["P2", "P1", "C1"]);
  });
});

describe("partitionRowsBySelection (flat)", () => {
  const rows = [row("A", 1), row("B", 3), row("C", 2), row("D", 4)];

  it("puts selected rows first and keeps the sort order within each part", () => {
    const { selectedRows, otherRows } = partitionRowsBySelection(rows, new Set(["C", "A"]));

    expect(selectedRows.map((r) => r.label)).toEqual(["A", "C"]);
    expect(otherRows.map((r) => r.label)).toEqual(["B", "D"]);
  });

  it("returns the input itself as the rest when no row is selected", () => {
    expect(partitionRowsBySelection(rows, new Set())).toEqual({ selectedRows: [], otherRows: rows });
    expect(partitionRowsBySelection(rows, new Set(["Zulu"]))).toEqual({
      selectedRows: [],
      otherRows: rows,
    });
    expect(partitionRowsBySelection(rows, null)).toEqual({ selectedRows: [], otherRows: rows });
  });
});

describe("partitionRowsBySelection (hierarchical)", () => {
  it("moves a parent and its children up when the parent or a child is selected", () => {
    const rows = [
      row("P1", 5, { isChild: false }),
      row("C1", 2, { isChild: true }),
      row("P2", 8, { isChild: false }),
      row("C2", 3, { isChild: true }),
      row("C3", 1, { isChild: true }),
    ];

    // A selected child brings its whole group, keeping the children in order.
    const childSelected = partitionRowsBySelection(rows, new Set(["C3"]));
    expect(childSelected.selectedRows.map((r) => r.label)).toEqual(["P2", "C2", "C3"]);
    expect(childSelected.otherRows.map((r) => r.label)).toEqual(["P1", "C1"]);

    const parentSelected = partitionRowsBySelection(rows, new Set(["P1"]));
    expect(parentSelected.selectedRows.map((r) => r.label)).toEqual(["P1", "C1"]);
    expect(parentSelected.otherRows.map((r) => r.label)).toEqual(["P2", "C2", "C3"]);
  });
});

describe("formatCountLabel", () => {
  it("shows the total alone when no filter is on", () => {
    expect(formatCountLabel(5)).toBe("5");
    expect(formatCountLabel(1000)).toBe("1,000");
  });

  it("reads like the page header with a filter on, also at none and all", () => {
    expect(formatCountLabel(5, 3)).toBe("3 of 5");
    expect(formatCountLabel(5, 0)).toBe("0 of 5");
    expect(formatCountLabel(5, 5)).toBe("5 of 5");
    expect(formatCountLabel(6496, 1200)).toBe("1,200 of 6,496");
  });
});

describe("createCustomSortIndexMap", () => {
  it("returns null for empty input and de-duplicates tokens", () => {
    expect(createCustomSortIndexMap([])).toBeNull();
    // The duplicate "A" is ignored; each kept token retains its original array index.
    const map = createCustomSortIndexMap(["A", "A", "B"]);
    expect(map.size).toBe(2);
    expect(map.get("A")).toBe(0);
    expect(map.get("B")).toBe(2);
  });
});

describe("computeChartGeometry", () => {
  it("computes standard-density metrics with the count column pinned to the right edge", () => {
    const geometry = computeChartGeometry({
      isCompactDensity: false,
      safeFontScale: 1,
      safeBarRegionScale: 1,
      chartWidth: 780,
      maxLabelLength: 10,
      maxCountLabelLength: 3,
      hasHierarchyRows: false,
      rowCount: 5,
    });

    expect(geometry).toMatchObject({
      textFontSize: 12,
      rowHeight: 30,
      barHeight: 18,
      dotRadius: 3,
      dotHitRadius: 8,
      countColumnWidth: 38,
      hierarchyInsetWidth: 0,
      columnGap: 8,
      countColumnStartX: 736,
      labelColumnWidth: 92,
      barStartX: 106,
      fullBarMaxWidth: 622,
      barMaxWidth: 622,
      maxLabelCharacters: 11,
      verticalPaddingTop: 4,
      calculatedHeight: 158, // 5 rows * 30 + 8 padding
    });
  });

  it("tightens metrics and adds a hierarchy inset in compact density", () => {
    const geometry = computeChartGeometry({
      isCompactDensity: true,
      safeFontScale: 1,
      safeBarRegionScale: 1,
      chartWidth: 400,
      maxLabelLength: 5,
      maxCountLabelLength: 2,
      hasHierarchyRows: true,
      rowCount: 3,
    });

    expect(geometry).toMatchObject({
      textFontSize: 11,
      rowHeight: 24, // the smallest pointer target
      barHeight: 12,
      hierarchyInsetWidth: 28, // icon hit width + child indent
      countColumnStartX: 356,
      labelColumnWidth: 76,
      barStartX: 90,
      barMaxWidth: 258,
      maxLabelCharacters: 5, // what fits in 76px beside the hierarchy inset
      verticalPaddingTop: 3,
      calculatedHeight: 78, // 3 rows * 24 + 6 padding
    });
  });

  it("scales the bar region width by safeBarRegionScale", () => {
    const base = {
      isCompactDensity: false,
      safeFontScale: 1,
      chartWidth: 780,
      maxLabelLength: 10,
      maxCountLabelLength: 3,
      hasHierarchyRows: false,
      rowCount: 5,
    };
    expect(computeChartGeometry({ ...base, safeBarRegionScale: 1 }).barMaxWidth).toBe(622);
    expect(computeChartGeometry({ ...base, safeBarRegionScale: 0.5 }).barMaxWidth).toBe(311);
  });

  it("gives long labels more room when asked to, but always leaves a bar", () => {
    const narrow = {
      isCompactDensity: false,
      safeFontScale: 1,
      safeBarRegionScale: 1,
      chartWidth: 255,
      maxLabelLength: 40,
      maxCountLabelLength: 3,
      hasHierarchyRows: false,
      rowCount: 5,
    };
    const usual = computeChartGeometry(narrow);
    const wide = computeChartGeometry({ ...narrow, labelColumnMaxShare: 0.72 });
    expect(wide.maxLabelCharacters).toBeGreaterThan(usual.maxLabelCharacters + 4);
    expect(wide.countColumnStartX).toBe(usual.countColumnStartX);
    expect(computeChartGeometry({ ...narrow, labelColumnMaxShare: 1 }).barMaxWidth).toBeGreaterThanOrEqual(24);
  });
});

describe("patient dot helpers", () => {
  it("shows dots only within threshold and with patient ids", () => {
    expect(shouldShowPatientDots({ value: 3, patientIds: ["p1"] }, 5)).toBe(true);
    expect(shouldShowPatientDots({ value: 10, patientIds: ["p1"] }, 5)).toBe(false);
    expect(shouldShowPatientDots({ value: 3, patientIds: [] }, 5)).toBe(false);
  });

  it("caps dot ids at the row value", () => {
    expect(toDotPatientIds({ value: 2, patientIds: ["p1", "p2", "p3"] })).toEqual(["p1", "p2"]);
    expect(toDotPatientIds({ value: 5, patientIds: ["p1", "p2"] })).toEqual(["p1", "p2"]);
  });
});

describe("selected values under a card's list", () => {
  it("lists them in the order they were picked, including one without a row", () => {
    const rows = [
      { label: "A", displayLabel: "Alpha", value: 1 },
      { label: "B", displayLabel: "Beta", value: 2 },
    ];
    expect(getSelectedRowsInPickOrder(rows, ["B", "IA", "A"])).toEqual([
      rows[1],
      { label: "IA", displayLabel: "IA" },
      rows[0],
    ]);
  });

  it("keeps a line of chips at least 24px high and stops at 12 lines", () => {
    expect(computeCardChipsLayout(30)).toEqual({ lineHeight: 26, maxHeight: 312 });
    expect(computeCardChipsLayout(20)).toEqual({ lineHeight: 24, maxHeight: 288 });
  });
});

describe("computeSelectedSectionLayout", () => {
  const layout = (props) =>
    computeSelectedSectionLayout({ rowHeight: 30, sharedHeight: 420, listContentHeight: 3000, ...props });

  it("takes no room when nothing is selected", () => {
    expect(layout({ selectedRowCount: 0 }).outerHeight).toBe(0);
  });

  it("is a header and one row per value, in whole rows", () => {
    expect(layout({ selectedRowCount: 2 })).toMatchObject({ outerHeight: 90, visibleRowCount: 2 });
  });

  it("stops at half of the shared height", () => {
    expect(layout({ selectedRowCount: 20 })).toMatchObject({ outerHeight: 210, visibleRowCount: 6 });
  });

  it("shows two values on a small card", () => {
    expect(layout({ selectedRowCount: 4, sharedHeight: 160 })).toMatchObject({ visibleRowCount: 2 });
  });

  it("uses the room a short list leaves, so the two still fill the shared height", () => {
    const { outerHeight } = layout({ selectedRowCount: 20, listContentHeight: 80 });
    expect(outerHeight).toBe(360);
    expect(outerHeight + 80).toBeGreaterThanOrEqual(420);
  });

  it("always shows at least one value", () => {
    expect(layout({ selectedRowCount: 5, sharedHeight: 70 }).visibleRowCount).toBe(1);
  });
});

describe("computeChartGeometry in a narrow chart", () => {
  it.each([140, 160, 200])("keeps the bar and the count apart and inside a %ipx chart", (chartWidth) => {
    const geometry = computeChartGeometry({
      isCompactDensity: false,
      safeFontScale: 1,
      safeBarRegionScale: 1,
      chartWidth,
      maxLabelLength: 40,
      maxCountLabelLength: 7,
      hasHierarchyRows: true,
      rowCount: 3,
    });
    expect(geometry.barMaxWidth).toBeGreaterThanOrEqual(0);
    expect(geometry.barStartX + geometry.barMaxWidth).toBeLessThanOrEqual(geometry.countColumnStartX);
    expect(geometry.countColumnStartX + 7 * geometry.textFontSize * 0.6).toBeLessThanOrEqual(chartWidth);
  });
});

describe("partitionRowsBySelection with wholeGroupsOnly", () => {
  const rows = [
    row("Stage I", 5, { isExpandedParent: true }),
    row("Stage IA", 2, { isChild: true }),
    row("Stage II", 4),
  ];
  const labels = (partition) => Object.values(partition).filter(Array.isArray).map((part) => part.map((r) => r.label));

  it("keeps a partly selected group in the list, so its other values stay reachable", () => {
    const partition = partitionRowsBySelection(rows, new Set(["Stage IA", "Stage II"]), { wholeGroupsOnly: true });
    expect(labels(partition)).toEqual(expect.arrayContaining([["Stage II"], ["Stage I", "Stage IA"]]));
  });

  it("moves a group whose every row is selected", () => {
    const partition = partitionRowsBySelection(rows, new Set(["Stage I", "Stage IA"]), { wholeGroupsOnly: true });
    expect(labels(partition)).toEqual(expect.arrayContaining([["Stage I", "Stage IA"], ["Stage II"]]));
  });
});

describe("selected chips", () => {
  it("wraps chips onto as many lines as their text needs", () => {
    expect(estimateChipLineCount([], 200, 10)).toBe(0);
    // Each chip is 5 * 5.2 + 40 = 66px wide: two to a 150px line.
    expect(estimateChipLineCount(Array(4).fill("T1 48"), 150, 10)).toBe(2);
    // A chip wider than the line still takes just one.
    expect(estimateChipLineCount(["x".repeat(100)], 150, 10)).toBe(1);
  });

  const layoutFor = (count, sharedHeight) =>
    computeSelectedChipsLayout({
      chipLabels: Array(count).fill("T1 48"),
      chartWidth: 200,
      textFontSize: 10,
      rowHeight: 30,
      sharedHeight,
      listContentHeight: 600,
      isCompactDensity: false,
      minListRows: 2,
    });

  it("grows to show every chip while the list keeps its rows", () => {
    const layout = layoutFor(4, 300);
    expect(layout.visibleLineCount).toBeGreaterThanOrEqual(2);
    expect(layout.outerHeight % 30).toBe(0);
    expect(300 - layout.outerHeight).toBeGreaterThanOrEqual(60);
  });

  it("scrolls rather than take the list's last rows", () => {
    const layout = layoutFor(60, 300);
    expect(300 - layout.outerHeight).toBe(60);
  });
});

describe("the rows of a scrolling list", () => {
  const layoutFor = (availableHeight, options) =>
    computeListRowLayout({ availableHeight, rowHeight: 30, verticalPaddingTop: 4, rowCount: 12, ...options });

  it("ends on a whole row", () => {
    expect(layoutFor(200)).toEqual({ listHeight: 184, rowHeight: 30 }); // 4 + 6 rows
  });

  it("fills its room with whole rows, a little taller or shorter, and leaves no blank space", () => {
    expect(layoutFor(214, { fillsRoom: true })).toEqual({ listHeight: 214, rowHeight: 30 });
    expect(layoutFor(224, { fillsRoom: true })).toEqual({ listHeight: 224, rowHeight: 220 / 7 });
    // Closer to 8 rows than to 7.
    expect(layoutFor(236, { fillsRoom: true })).toEqual({ listHeight: 236, rowHeight: 29 });
  });

  it("never makes room for more rows than there are", () => {
    expect(layoutFor(236, { fillsRoom: true, rowCount: 7 }).rowHeight).toBeCloseTo(232 / 7);
  });

  it("squeezes in a lone hidden row, but not two, and not if the rows get too short", () => {
    // Room for 7 rows of 30.
    expect(layoutFor(214, { fillsRoom: true, rowCount: 8 }).rowHeight).toBe(210 / 8);
    expect(layoutFor(214, { fillsRoom: true, rowCount: 9 }).rowHeight).toBe(30);
    // Room for 3: a fourth would take a quarter off each.
    expect(layoutFor(94, { fillsRoom: true, rowCount: 4 }).rowHeight).toBe(30);
  });

  it("counts the whole rows a list shows at a time, never more than it has", () => {
    const shown = (listHeight, rowCount = 12) =>
      countRowsInView({ rowCount, listHeight, rowHeight: 30, verticalPaddingTop: 4 });
    expect(shown(154)).toBe(5);
    expect(shown(180)).toBe(5);
    expect(shown(184)).toBe(6);
    expect(shown(400, 3)).toBe(3);
    expect(shown(0)).toBe(0);
  });
});

describe("sumRowCounts", () => {
  it("counts a group once, not its values again", () => {
    const rows = [
      row("Stage I", 5, { includedValue: 3 }),
      row("Stage IA", 2, { includedValue: 1, isChild: true }),
      row("Stage II", 4, { includedValue: 0 }),
    ];
    expect(sumRowCounts(rows)).toEqual({ total: 9, included: 3 });
  });

  it("leaves the selected sum out until every row's count is in", () => {
    expect(sumRowCounts([row("A", 5, { includedValue: 3 }), row("B", 4)])).toEqual({ total: 9, included: undefined });
    expect(sumRowCounts([])).toEqual({ total: 0, included: undefined });
  });
});

describe("the Not documented row", () => {
  const rows = [
    row("none", 50, { displayLabel: "Not documented", includedValue: 20, isNotDocumented: true }),
    row("Zeta", 5, { includedValue: 3 }),
    row("Alpha", 90, { includedValue: 1 }),
  ];

  it.each(["value-desc", "value-asc", "alpha-asc", "alpha-desc"])("is last when sorted by %s", (sortMode) => {
    const sorted = sortChartData(normalizeChartData(rows), sortMode).map((item) => item.label);
    expect(sorted).toHaveLength(3);
    expect(sorted[2]).toBe("none");
  });

  it("is last in a custom order and below grouped values", () => {
    const customOrder = createCustomSortIndexMap(["Not documented", "Zeta", "Alpha"]);
    expect(sortChartData(normalizeChartData(rows), "alpha-asc", customOrder).at(-1).label).toBe("none");
    const grouped = [rows[0], { ...rows[1], _isRolledUp: true, _expandable: true }, { ...rows[2], _isChild: true }];
    expect(sortChartData(normalizeChartData(grouped), "value-desc").at(-1).label).toBe("none");
  });

  it("is not part of the total", () => {
    expect(sumRowCounts(rows)).toEqual({ total: 95, included: 4 });
  });
});

describe("doPatientDotsFit", () => {
  // Dots of radius 3 are 6 wide with a ring of 1.35, so they need more than 7.35 between centers.
  it("is true until the next dot's ring would touch", () => {
    expect(doPatientDotsFit(11, 8 + 10 * 7.4, 3)).toBe(true);
    expect(doPatientDotsFit(11, 8 + 10 * 7.3, 3)).toBe(false);
  });

  it("is always true for one dot, and false for more where there is no room at all", () => {
    expect(doPatientDotsFit(1, 0, 3)).toBe(true);
    expect(doPatientDotsFit(2, 0, 3)).toBe(false);
  });

  it("needs more room for the larger dots of a larger text size", () => {
    expect(doPatientDotsFit(11, 90, 3)).toBe(true);
    expect(doPatientDotsFit(11, 90, 5)).toBe(false);
  });

  it("spreads the dots from one end of the track to the other", () => {
    expect(getPatientDotStep(3, 108, 3)).toBe(50);
    expect(getPatientDotStep(1, 108, 3)).toBe(0);
  });
});
