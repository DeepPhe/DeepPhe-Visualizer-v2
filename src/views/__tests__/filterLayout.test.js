import {
  buildFilterSectionLayout,
  buildTallestAlignedLayout,
  estimateCardHeight,
  packColumnsInOrder,
  packColumnsToFill,
  snapCardHeightToWholeRows,
} from "../filterLayout";
import {
  OVERSIZED_MIN_ROWS_BY_DENSITY,
  buildBalancedMasonryLayout,
  buildFixedColumnMasonryLayout,
  buildSectionColumnsLayout,
  getOversizedRowThreshold,
} from "../filters/layoutConfig";

describe("filterLayout helpers", () => {
  it("keeps sections in their columns when one of them changes height", () => {
    const heights = [300, 500, 400, 200];
    const items = heights.map((height, index) => ({ id: `s${index}`, height }));
    const balanced = buildBalancedMasonryLayout(items, 2, 16);

    const grown = items.map((item) => (item.id === "s1" ? { ...item, height: 1400 } : item));
    const fixed = buildFixedColumnMasonryLayout(grown, balanced.columnById, 2, 16);

    expect(fixed.columnById).toEqual(balanced.columnById);
    const columnHeights = [0, 0];
    grown.forEach((item) => {
      columnHeights[balanced.columnById[item.id] - 1] += item.height + 16;
    });
    expect(fixed.columnHeights).toEqual(columnHeights);
    expect(fixed.height).toBe(Math.max(...columnHeights) + 16);
  });

  it("gives no fixed layout when a section has no column yet", () => {
    expect(buildFixedColumnMasonryLayout([{ id: "a", height: 10 }], {}, 2, 16)).toBeNull();
    expect(buildFixedColumnMasonryLayout([{ id: "a", height: 10 }], { a: 3 }, 2, 16)).toBeNull();
  });

  it("gives folded sections the columns they have when open", () => {
    const heights = [463, 385, 598, 814, 260, 369, 260, 260];
    const open = heights.map((height, index) => ({ id: `s${index}`, height }));
    const folded = open.map((item, index) =>
      index < 2 ? item : { id: item.id, height: 34, unfoldedHeight: item.height }
    );
    const openLayout = buildSectionColumnsLayout(open, {}, 3, 16);
    const foldedLayout = buildSectionColumnsLayout(folded, {}, 3, 16);

    expect(foldedLayout.columnById).toEqual(openLayout.columnById);
    // The page height is that of the folded sections as drawn.
    expect(foldedLayout.height).toBeLessThan(openLayout.height);
    expect(foldedLayout.height).toBe(Math.max(...foldedLayout.columnHeights) + 16);
  });

  it("keeps pinned section columns, and balances when they do not match the sections", () => {
    const items = [300, 34, 34, 34].map((height, index) => ({ id: `s${index}`, height }));
    const pinned = { s0: 1, s1: 2, s2: 1, s3: 2 };
    expect(buildSectionColumnsLayout(items, pinned, 2, 16).columnById).toEqual(pinned);

    const balanced = buildBalancedMasonryLayout(items, 2, 16).columnById;
    expect(buildSectionColumnsLayout(items, { ...pinned, gone: 1 }, 2, 16).columnById).toEqual(balanced);
    expect(buildSectionColumnsLayout(items, { ...pinned, s3: 5 }, 2, 16).columnById).toEqual(balanced);
  });

  it("globally balances outer domains while keeping the priority row anchored", () => {
    const layout = buildBalancedMasonryLayout(
      [390, 606, 914, 1296, 482, 914, 698, 698, 914].map((height, index) => ({
        id: String(index),
        height,
      })),
      3,
      16
    );

    expect([layout.columnById["0"], layout.columnById["1"], layout.columnById["2"]]).toEqual([
      1, 2, 3,
    ]);
    expect(layout.columnById).toEqual({
      0: 1,
      1: 2,
      2: 3,
      3: 1,
      4: 3,
      5: 2,
      6: 1,
      7: 2,
      8: 3,
    });
    expect(Math.max(...layout.columnHeights) - Math.min(...layout.columnHeights)).toBe(166);
  });

  it("keeps the naturally balanced two-column clinical sequence", () => {
    const layout = buildBalancedMasonryLayout(
      [390, 606, 914, 1296, 482, 914, 698, 698, 914].map((height, index) => ({
        id: String(index),
        height,
      })),
      2,
      16
    );

    expect(layout.columnById).toEqual({
      0: 1,
      1: 2,
      2: 1,
      3: 2,
      4: 1,
      5: 2,
      6: 1,
      7: 2,
      8: 1,
    });
  });

  it("estimates card height from row count", () => {
    expect(estimateCardHeight(3)).toBe(228);
    expect(estimateCardHeight(2, 20, 80)).toBe(120);
    expect(estimateCardHeight(-5, 20, 80)).toBe(80);
  });

  it("keeps shorter solo measured cards at their natural height", () => {
    const layout = buildTallestAlignedLayout(
      ["A", "B", "C"],
      { A: 120, B: 120, C: 120 },
      { A: 160, B: 130, C: 130 },
      24,
      3
    );

    expect(layout.tallestFilterBoxHeight).toBe(120);
    expect(layout.tallestMeasuredFilterBoxHeight).toBe(160);
    expect(layout.cardHeightOverrideByClass).toEqual({});
    expect(layout.cardMarginBottomByClass).toEqual({ A: 0, B: 0, C: 0 });
  });

  it("builds full section layout maps and final section height", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["A", "B", "C"],
      measuredCardHeightByClass: { A: 200, B: "180", C: 150 },
      naturalGapPx: 24,
      maxColumns: 2,
      cardBottomMargin: 24,
      categoryMaxHeight: 700,
      rowHeightEstimate: 10,
      cardOverheadEstimate: 50,
    });

    expect(layout.baseCardHeightByClass).toEqual({ A: 200, B: 180, C: 150 });
    expect(layout.measuredCardHeightByClass).toEqual({ A: 200, B: 180, C: 150 });
    expect(layout.resolvedCardHeightByClass).toEqual({ A: 200, B: 180, C: 150 });
    expect(layout.cardHeightOverrideByClass).toEqual({});
    expect(layout.cardMarginBottomByClass).toEqual({ A: 0, B: 24, C: 0 });
    expect(layout.sectionHeight).toBe(378);
  });

  it("falls back to configured base heights and row-count estimates when measurements are missing", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["A", "B"],
      baseCardHeightByClass: { A: 250 },
      rowCountByClass: { B: 4 },
      measuredCardHeightByClass: { A: null, B: undefined },
      naturalGapPx: 24,
      maxColumns: 2,
      cardBottomMargin: 20,
      categoryMaxHeight: 500,
      rowHeightEstimate: 10,
      cardOverheadEstimate: 50,
    });

    expect(layout.baseCardHeightByClass).toEqual({ A: 250, B: 90 });
    expect(layout.measuredCardHeightByClass).toEqual({ A: 0, B: 0 });
    expect(layout.cardHeightOverrideByClass).toEqual({});
    expect(layout.cardMarginBottomByClass).toEqual({ A: 0, B: 0 });
    expect(layout.sectionHeight).toBe(270);
  });

  it("preserves configured order when a responsive column cap bounds the section", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["A", "B", "C", "D"],
      baseCardHeightByClass: { A: 120, B: 120, C: 120, D: 120 },
      measuredCardHeightByClass: { A: 120, B: 120, C: 120, D: 120 },
      naturalGapPx: 24,
      maxColumns: 2,
      cardBottomMargin: 24,
    });

    expect(layout.columnGroups.flat()).toEqual(["A", "B", "C", "D"]);
    expect(layout.cardMarginBottomByClass.A).toBeGreaterThan(0);
    expect(layout.cardMarginBottomByClass.B).toBe(0);
    expect(layout.cardMarginBottomByClass.C).toBeGreaterThan(0);
    expect(layout.cardMarginBottomByClass.D).toBe(0);
  });

  it("keeps staging classes in configured reading order under cap 3", () => {
    const layout = buildFilterSectionLayout({
      classNames: [
        "Stage",
        "T Stage",
        "N Stage",
        "M Stage",
        "Lymph Involvement",
      ],
      baseCardHeightByClass: {
        Stage: 120,
        "T Stage": 120,
        "N Stage": 120,
        "M Stage": 120,
        "Lymph Involvement": 120,
      },
      measuredCardHeightByClass: {
        Stage: 120,
        "T Stage": 120,
        "N Stage": 120,
        "M Stage": 120,
        "Lymph Involvement": 120,
      },
      naturalGapPx: 24,
      maxColumns: 3,
      cardBottomMargin: 24,
    });

    expect(layout.columnGroups.flat()).toEqual([
      "Stage",
      "T Stage",
      "N Stage",
      "M Stage",
      "Lymph Involvement",
    ]);
  });

  it("keeps a naturally tall card in its own column when packing under cap 3", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["Stage", "T Stage", "N Stage", "M Stage", "Lymph Involvement"],
      measuredCardHeightByClass: {
        Stage: 260,
        "T Stage": 250,
        "N Stage": 210,
        "M Stage": 205,
        "Lymph Involvement": 600,
      },
      naturalGapPx: 24,
      maxColumns: 3,
      cardBottomMargin: 24,
    });

    expect(layout.columnGroups.flat()).toEqual([
      "Stage",
      "T Stage",
      "N Stage",
      "M Stage",
      "Lymph Involvement",
    ]);
    const lymphColumn = layout.columnGroups.find((group) => group.includes("Lymph Involvement"));
    expect(lymphColumn).toEqual(["Lymph Involvement"]);
  });

  it("dedicates a column to a 25-row card even when height-balancing would pair it", () => {
    // LongList is the SHORTEST card by measured height, so a pure height packer
    // would pair it with a sibling. Its 25-row count (> threshold 24) overrides
    // that and forces it into its own column.
    const layout = buildFilterSectionLayout({
      classNames: ["LongList", "Short1", "Short2"],
      rowCountByClass: { LongList: 25, Short1: 4, Short2: 4 },
      measuredCardHeightByClass: { LongList: 80, Short1: 300, Short2: 300 },
      naturalGapPx: 24,
      maxColumns: 2,
      cardBottomMargin: 24,
      oversizedRowThreshold: 24,
    });

    const longColumn = layout.columnGroups.find((group) => group.includes("LongList"));
    expect(longColumn).toEqual(["LongList"]);
  });

  it("does not inflate short cards when an oversized sibling activates wrapper packing", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["LongList", "FourRows", "TwoRows"],
      rowCountByClass: { LongList: 25, FourRows: 4, TwoRows: 2 },
      measuredCardHeightByClass: {
        LongList: 212,
        FourRows: 172,
        TwoRows: 112,
      },
      desiredCardHeightByClass: {
        LongList: 804,
        FourRows: 172,
        TwoRows: 112,
      },
      naturalGapPx: 16,
      maxColumns: 3,
      cardBottomMargin: 24,
      stackableCardMaxHeight: 212,
      oversizedRowThreshold: 24,
    });

    expect(layout.columnGroups).toEqual([
      ["LongList"],
      ["FourRows"],
      ["TwoRows"],
    ]);
    expect(layout.cardHeightOverrideByClass).toEqual({});
    expect(layout.resolvedCardHeightByClass).toEqual({
      LongList: 212,
      FourRows: 172,
      TwoRows: 112,
    });
  });

  it("does not dedicate a column to a card with only 24 rows (boundary)", () => {
    // Same shapes as above but one row fewer: not oversized, so the height
    // packer is free to pair the short LongList card with a sibling.
    const layout = buildFilterSectionLayout({
      classNames: ["LongList", "Short1", "Short2"],
      rowCountByClass: { LongList: 24, Short1: 4, Short2: 4 },
      measuredCardHeightByClass: { LongList: 80, Short1: 300, Short2: 300 },
      naturalGapPx: 24,
      maxColumns: 2,
      cardBottomMargin: 24,
      oversizedRowThreshold: 24,
    });

    const longColumn = layout.columnGroups.find((group) => group.includes("LongList"));
    expect(longColumn.length).toBeGreaterThan(1);
  });

  it("derives the per-density oversized threshold as one below the inclusive minimum", () => {
    expect(getOversizedRowThreshold("standard")).toBe(OVERSIZED_MIN_ROWS_BY_DENSITY.standard - 1);
    expect(getOversizedRowThreshold("compact")).toBe(OVERSIZED_MIN_ROWS_BY_DENSITY.compact - 1);
    expect(getOversizedRowThreshold("compact-plus")).toBe(OVERSIZED_MIN_ROWS_BY_DENSITY["compact-plus"] - 1);
  });

  it("falls back to the standard density threshold for unknown modes", () => {
    expect(getOversizedRowThreshold("nope")).toBe(getOversizedRowThreshold("standard"));
    expect(getOversizedRowThreshold(undefined)).toBe(getOversizedRowThreshold("standard"));
  });

  it("qualifies a card with exactly the configured minimum rows", () => {
    const compactMin = OVERSIZED_MIN_ROWS_BY_DENSITY.compact;
    const threshold = getOversizedRowThreshold("compact");
    expect(compactMin > threshold).toBe(true); // the minimum count claims a column
    expect(compactMin - 1 > threshold).toBe(false); // one fewer does not
  });

  it("keeps demographics cards content-sized with only the rendered gap", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["AGE_AT_DX", "RACE", "GENDER", "ETHNICITY"],
      baseCardHeightByClass: {
        AGE_AT_DX: 480,
        RACE: 516,
        GENDER: 228,
        ETHNICITY: 228,
      },
      measuredCardHeightByClass: {
        AGE_AT_DX: 480,
        RACE: 516,
        GENDER: 228,
        ETHNICITY: 228,
      },
      naturalGapPx: 24,
      maxColumns: 3,
      cardBottomMargin: 24,
    });

    expect(layout.columnGroups).toEqual([
      ["AGE_AT_DX"],
      ["RACE"],
      ["GENDER", "ETHNICITY"],
    ]);

    const getResolvedCardHeight = (className) =>
      Math.max(
        Number(layout.baseCardHeightByClass[className]) || 0,
        Number(layout.cardHeightOverrideByClass[className]) || 0
      );
    const columnHeights = layout.columnGroups.map((group) =>
      group.reduce(
        (sum, className) =>
          sum +
          getResolvedCardHeight(className) +
          (Number(layout.cardMarginBottomByClass[className]) || 0),
        0
      )
    );

    expect(columnHeights).toEqual([480, 516, 480]);
    expect(layout.resolvedCardHeightByClass.AGE_AT_DX).toBe(480);
    expect(layout.resolvedCardHeightByClass.RACE).toBe(516);
    expect(layout.cardMarginBottomByClass.GENDER).toBe(24);
    expect(layout.cardMarginBottomByClass.ETHNICITY).toBe(0);
  });

  // --- Validation cases for the three DP improvements ---

  it("lex tiebreak (sumSq) picks balanced partition when maxHeight is tied", () => {
    // [400][200][100,100] and [400][200,100][100] both give maxH=400.
    // sumSq: 400²+200²+224²=250176 vs 400²+324²+100²=274976.
    // New algorithm must pick the lower-sumSq partition.
    const layout = buildTallestAlignedLayout(
      ["A", "B", "C", "D"],
      { A: 400, B: 200, C: 100, D: 100 },
      {},
      24,
      3
    );
    expect(layout.columnGroups).toEqual([["A"], ["B"], ["C", "D"]]);
  });

  it("column-count search selects k giving smallest maxHeight", () => {
    // k=3: maxH=100; k=2: maxH=224; k=1: maxH=348. k=3 must win.
    const layout = buildTallestAlignedLayout(
      ["A", "B", "C"],
      { A: 100, B: 100, C: 100 },
      {},
      24,
      3
    );
    expect(layout.columnGroups).toEqual([["A"], ["B"], ["C"]]);
  });

  it("column-count search prefers fewer columns when maxH and sumSq are tied across k values", () => {
    // gap=0, heights=[100,100,0].
    // k=2: [A][B,C] => maxH=100, sumSq=100²+100²=20000.
    // k=3: [A][B][C] => maxH=100, sumSq=100²+100²+0²=20000.
    // Same lex tuple — smaller k (2) must win.
    const layout = buildTallestAlignedLayout(
      ["A", "B", "C"],
      { A: 100, B: 100, C: 0 },
      {},
      0,
      3
    );
    expect(layout.columnGroups).toEqual([["A"], ["B", "C"]]);
  });

  it("uses measured heights in the DP, not base estimates", () => {
    // base [100,100,300]: optimal k=2 split is [A,B][C] (maxH=max(224,300)=300).
    // measured [300,100,100]: optimal k=2 split is [A][B,C] (maxH=max(300,224)=300).
    // After Change 3 the DP runs on measured heights, so result must be [A][B,C].
    const layout = buildTallestAlignedLayout(
      ["A", "B", "C"],
      { A: 100, B: 100, C: 300 },
      { A: 300, B: 100, C: 100 },
      24,
      2
    );
    expect(layout.columnGroups).toEqual([["A"], ["B", "C"]]);
  });

  it("keeps mixed solo and multi-card columns at natural heights", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["A", "B", "C", "D", "E"],
      measuredCardHeightByClass: {
        A: 520,
        B: 360,
        C: 240,
        D: 240,
        E: 220,
      },
      naturalGapPx: 24,
      maxColumns: 3,
      cardBottomMargin: 24,
    });

    expect(layout.columnGroups).toEqual([["A"], ["B", "C"], ["D", "E"]]);
    expect(layout.columnGroups.flat()).toEqual(["A", "B", "C", "D", "E"]);

    const getColumnHeight = (group) =>
      group.reduce(
        (sum, className) =>
          sum +
          (Number(layout.resolvedCardHeightByClass[className]) || 0) +
          (Number(layout.cardMarginBottomByClass[className]) || 0),
        0
      );
    const columnHeights = layout.columnGroups.map(getColumnHeight);

    expect(columnHeights).toEqual([520, 624, 484]);
    expect(layout.sectionHeight).toBe(648);
  });

  it("stacks short Compact+ cards while keeping capped tall cards as solo columns", () => {
    const layout = buildFilterSectionLayout({
      classNames: [
        "Grade",
        "Disease Grade Qualifier",
        "Test Results",
        "Pathologic Process",
      ],
      measuredCardHeightByClass: {
        Grade: 228,
        "Disease Grade Qualifier": 228,
        "Test Results": 300,
        "Pathologic Process": 241,
      },
      rowCountByClass: {
        Grade: 7,
        "Disease Grade Qualifier": 7,
        "Test Results": 24,
        "Pathologic Process": 9,
      },
      naturalGapPx: 8,
      maxColumns: 3,
      cardBottomMargin: 12,
      stackableCardMaxHeight: 300,
      allowNonContiguousPacking: true,
    });

    expect(layout.columnGroups).toEqual([
      ["Grade", "Disease Grade Qualifier"],
      ["Test Results"],
      ["Pathologic Process"],
    ]);
    expect(layout.cardHeightOverrideByClass).toEqual({});
    expect(layout.scrollableCardStretchByClass["Test Results"]).toBe(464);
    expect(layout.scrollableCardStretchByClass["Pathologic Process"]).toBe(444);
  });

  it("LPT distributes equal-height Compact+ cards across bins, balancing by height", () => {
    const layout = buildFilterSectionLayout({
      classNames: [
        "Tissue",
        "Topography, minor",
        "Quadrant",
        "Clockface",
        "Laterality",
        "Body Part",
        "Body Fluid or Substance",
      ],
      measuredCardHeightByClass: {
        Tissue: 300,
        "Topography, minor": 300,
        Quadrant: 181,
        Clockface: 300,
        Laterality: 101,
        "Body Part": 300,
        "Body Fluid or Substance": 121,
      },
      rowCountByClass: {
        Tissue: 18,
        "Topography, minor": 16,
        Quadrant: 8,
        Clockface: 16,
        Laterality: 3,
        "Body Part": 22,
        "Body Fluid or Substance": 4,
      },
      naturalGapPx: 8,
      maxColumns: 3,
      cardBottomMargin: 12,
      categoryMaxHeight: 700,
      stackableCardMaxHeight: 300,
      allowNonContiguousPacking: true,
    });

    const bodyPartColumn = layout.columnGroups.find((group) =>
      group.includes("Body Part")
    );

    // LPT pairs Body Part (300px) with Tissue (300px) — equal heights fill the
    // same bin. Natural order within the column is preserved.
    expect(bodyPartColumn).toEqual(["Tissue", "Body Part"]);
  });
});

describe("planning the Masonry's real columns", () => {
  // The Staging section as measured in Standard density: card order, natural
  // heights (long cards capped at 212), and how much of each list is hidden.
  const CLASS_NAMES = [
    "Stage",
    "T Stage",
    "N Stage",
    "M Stage",
    "Generic TNM Finding",
    "Pathologic TNM Finding",
    "Lymph Involvement",
    "Lymph Node",
    "Metastatic Site",
    "Behavior",
    "Finding",
  ];
  const NATURAL = {
    Stage: 153,
    "T Stage": 93,
    "N Stage": 123,
    "M Stage": 93,
    "Generic TNM Finding": 212,
    "Pathologic TNM Finding": 212,
    "Lymph Involvement": 153,
    "Lymph Node": 153,
    "Metastatic Site": 93,
    "Behavior": 123,
    Finding: 212,
  };
  // What each card would be with no cap: content that scrolls has more to show.
  const DESIRED = { ...NATURAL, "Generic TNM Finding": 331, "Pathologic TNM Finding": 421, Finding: 1261 };
  const GAP = 16;

  it("places cards the way a Masonry does: in order, into the shortest column", () => {
    const columns = packColumnsInOrder(CLASS_NAMES, NATURAL, 2, GAP);

    // The grouping the running app shows.
    expect(columns).toEqual([
      ["Stage", "M Stage", "Pathologic TNM Finding", "Lymph Node", "Behavior"],
      [
        "T Stage",
        "N Stage",
        "Generic TNM Finding",
        "Lymph Involvement",
        "Metastatic Site",
        "Finding",
      ],
    ]);
    expect(packColumnsInOrder(["a", "b", "c"], { a: 10, b: 10, c: 10 }, 5, 0)).toEqual([
      ["a"],
      ["b"],
      ["c"],
    ]);
    expect(packColumnsInOrder([], {}, 2, GAP)).toEqual([]);
    // A single column is just a stack.
    expect(packColumnsInOrder(["a", "b"], { a: 5, b: 5 }, 1, GAP)).toEqual([["a", "b"]]);
  });

  it("lets a scrolling card grow into free space in its own column, and no further", () => {
    const layout = buildFilterSectionLayout({
      classNames: CLASS_NAMES,
      measuredCardHeightByClass: NATURAL,
      desiredCardHeightByClass: DESIRED,
      rowCountByClass: Object.fromEntries(CLASS_NAMES.map((name) => [name, 5])),
      naturalGapPx: GAP,
      maxColumns: 11,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });

    expect(layout.plansMasonryColumns).toBe(true);
    expect(layout.columnGroups).toHaveLength(2);

    const tallest = Math.max(
      ...layout.columnGroups.map(
        (group) =>
          group.reduce((sum, name) => sum + NATURAL[name], 0) + (group.length - 1) * GAP
      )
    );
    const left = layout.columnGroups[0];
    const leftNatural = left.reduce((sum, name) => sum + NATURAL[name], 0) + (left.length - 1) * GAP;
    const grown = layout.scrollableCardStretchByClass["Pathologic TNM Finding"];

    // It takes the column's free space...
    expect(grown).toBe(212 + (tallest - leftNatural));
    // ...but never past what it has to show.
    expect(grown).toBeLessThanOrEqual(DESIRED["Pathologic TNM Finding"]);
    // The tallest column has no free space, so its cards stay as they are.
    expect(layout.scrollableCardStretchByClass["Generic TNM Finding"]).toBeUndefined();
    expect(layout.scrollableCardStretchByClass.Finding).toBeUndefined();
    // Short cards never stretch, which is what left empty panels before.
    expect(layout.scrollableCardStretchByClass.Stage).toBeUndefined();
  });

  it("levels a lone scrolling card with the taller column beside it (Cancer Type & Primary Site)", () => {
    // Cancer (1 row) over Topography, major | Location: both long lists are
    // capped at 212, so the right column ends a card-and-a-gap short.
    const names = ["Cancer", "Location", "Topography, major"];
    const natural = { Cancer: 93, Location: 212, "Topography, major": 212 };
    const desired = { Cancer: 93, Location: 1000, "Topography, major": 1000 };
    const row = 30;
    const layout = buildFilterSectionLayout({
      classNames: names,
      measuredCardHeightByClass: natural,
      desiredCardHeightByClass: desired,
      rowCountByClass: { Cancer: 1, Location: 30, "Topography, major": 30 },
      rowQuantumByClass: { Cancer: row, Location: row, "Topography, major": row },
      naturalGapPx: GAP,
      maxColumns: 2,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });

    expect(layout.columnGroups).toEqual([["Cancer", "Topography, major"], ["Location"]]);
    const leftHeight = natural.Cancer + GAP + natural["Topography, major"];
    const grown = layout.scrollableCardStretchByClass.Location;
    // Location takes the slack and ends exactly level with the taller column
    // (a partial last row is fine: it reads as "scroll for more").
    expect(grown).toBeGreaterThan(natural.Location);
    expect(grown).toBe(leftHeight);
    expect(grown).toBeLessThanOrEqual(desired.Location);
    // The tallest column and the short card keep their natural heights.
    expect(layout.scrollableCardStretchByClass["Topography, major"]).toBeUndefined();
    expect(layout.scrollableCardStretchByClass.Cancer).toBeUndefined();
  });

  it("shares a short column's slack between its scrolling cards (Tumor Anatomy)", () => {
    const names = ["Tissue", "Topography, minor", "Quadrant", "Clockface", "Laterality"];
    const natural = { Tissue: 212, "Topography, minor": 212, Quadrant: 212, Clockface: 150, Laterality: 150 };
    const desired = { Tissue: 500, "Topography, minor": 212, Quadrant: 300, Clockface: 150, Laterality: 150 };
    const layout = buildFilterSectionLayout({
      classNames: names,
      measuredCardHeightByClass: natural,
      desiredCardHeightByClass: desired,
      rowCountByClass: { Tissue: 12, "Topography, minor": 5, Quadrant: 8, Clockface: 3, Laterality: 3 },
      rowQuantumByClass: Object.fromEntries(names.map((name) => [name, 30])),
      naturalGapPx: GAP,
      maxColumns: 3,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });

    expect(layout.columnGroups).toEqual([["Tissue", "Quadrant"], ["Topography, minor", "Clockface", "Laterality"]]);
    const stretch = layout.scrollableCardStretchByClass;
    const leftHeight = (stretch.Tissue || 212) + GAP + (stretch.Quadrant || 212);
    const rightHeight = 212 + GAP + 150 + GAP + 150;
    expect(stretch.Tissue).toBeGreaterThan(212);
    expect(stretch.Quadrant).toBeGreaterThan(212);
    expect(stretch.Tissue).toBeLessThanOrEqual(desired.Tissue);
    expect(stretch.Quadrant).toBeLessThanOrEqual(desired.Quadrant);
    expect(leftHeight).toBe(rightHeight);
  });

  it("levels exactly when the slack is not a whole number of rows, and never past the content", () => {
    const names = ["Cancer", "Location", "Topography, major"];
    const build = (locationDesired, topographyDesired = 890) =>
      buildFilterSectionLayout({
        classNames: names,
        measuredCardHeightByClass: { Cancer: 93, Location: 194, "Topography, major": 194 },
        desiredCardHeightByClass: { Cancer: 93, Location: locationDesired, "Topography, major": topographyDesired },
        rowCountByClass: { Cancer: 1, Location: 20, "Topography, major": 29 },
        rowQuantumByClass: { Cancer: 30, Location: 30, "Topography, major": 30 },
        naturalGapPx: GAP,
        maxColumns: 2,
        stackableCardMaxHeight: 212,
        masonryColumnCount: 2,
      });
    // 93 + 16 + 194 = 303 beside Location's 194: 109px of slack, 3 rows and 19px.
    expect(build(650).scrollableCardStretchByClass.Location).toBe(303);
    // The 109px is more than Location has left to show: it stops at its content.
    expect(build(250, 194).scrollableCardStretchByClass.Location).toBe(250);
    // With a longer card to put there instead, that card takes the space and the columns end level.
    const swapped = build(250);
    expect(swapped.columnGroups).toEqual([["Cancer", "Location"], ["Topography, major"]]);
    expect(swapped.scrollableCardStretchByClass).toEqual({ "Topography, major": 303 });
    // A column that is already level is left alone.
    const level = buildFilterSectionLayout({
      classNames: ["A", "B"],
      measuredCardHeightByClass: { A: 194, B: 194 },
      desiredCardHeightByClass: { A: 650, B: 650 },
      rowCountByClass: { A: 20, B: 20 },
      rowQuantumByClass: { A: 30, B: 30 },
      naturalGapPx: GAP,
      maxColumns: 2,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });
    expect(level.scrollableCardStretchByClass).toEqual({});
  });

  it("never grows a card past its own content, even with plenty of room", () => {
    const layout = buildFilterSectionLayout({
      classNames: ["Short list", "Long list", "Filler"],
      measuredCardHeightByClass: { "Short list": 212, "Long list": 100, Filler: 600 },
      // Long list is short enough to fit already, so it has nothing to grow into.
      desiredCardHeightByClass: { "Short list": 230, "Long list": 100, Filler: 600 },
      rowCountByClass: { "Short list": 8, "Long list": 2, Filler: 20 },
      naturalGapPx: GAP,
      maxColumns: 3,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });

    // Short list wants 18px more; it gets exactly that, however much room there is.
    expect(layout.scrollableCardStretchByClass["Short list"]).toBe(230);
    expect(layout.scrollableCardStretchByClass["Long list"]).toBeUndefined();
  });

  it("leaves a section alone when nothing in it scrolls, or there is one column", () => {
    const flat = buildFilterSectionLayout({
      classNames: ["a", "b", "c"],
      measuredCardHeightByClass: { a: 100, b: 120, c: 90 },
      desiredCardHeightByClass: { a: 100, b: 120, c: 90 },
      rowCountByClass: { a: 2, b: 3, c: 2 },
      naturalGapPx: GAP,
      maxColumns: 3,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 2,
    });
    expect(flat.plansMasonryColumns).toBe(false);
    expect(flat.scrollableCardStretchByClass).toEqual({});

    const single = buildFilterSectionLayout({
      classNames: CLASS_NAMES,
      measuredCardHeightByClass: NATURAL,
      desiredCardHeightByClass: DESIRED,
      rowCountByClass: Object.fromEntries(CLASS_NAMES.map((name) => [name, 5])),
      naturalGapPx: GAP,
      maxColumns: 11,
      stackableCardMaxHeight: 212,
      masonryColumnCount: 1,
    });
    expect(single.plansMasonryColumns).toBe(false);
  });

  it("plans from natural heights, so the plan doesn't move as cards grow", () => {
    const first = packColumnsInOrder(CLASS_NAMES, NATURAL, 2, GAP);
    // Same plan whether or not a card has been stretched: planning reads the
    // natural heights, which the measurement hook preserves.
    const second = packColumnsInOrder(CLASS_NAMES, { ...NATURAL }, 2, GAP);
    expect(second).toEqual(first);
  });
});

describe("sharing free column space between scrolling cards", () => {
  const GAP = 16;
  // One column holding two scrolling cards next to a taller column.
  const build = (desired) =>
    buildTallestAlignedLayout(
      ["big", "hides-a-lot", "spacer", "tall"],
      { big: 300, "hides-a-lot": 212, spacer: 100, tall: 900 },
      { big: 300, "hides-a-lot": 212, spacer: 100, tall: 900 },
      GAP,
      2,
      212,
      {
        forcedColumnGroups: [["big", "hides-a-lot", "spacer"], ["tall"]],
        scrollableCardByClass: { big: true, "hides-a-lot": true },
        desiredCardHeightByClass: desired,
        slackDistributionMode: "proportional",
      }
    );

  it("finishes a card that needs little, and hands the rest to the one that needs more", () => {
    // Column is 300+212+100+2*16 = 644 against 900: 256px free.
    const layout = build({ big: 320, "hides-a-lot": 700, spacer: 100, tall: 900 });
    const stretch = layout.scrollableCardStretchByClass;

    // "big" only needs 20px more: filled completely, so it stops scrolling...
    expect(stretch.big).toBe(320);
    // ...and everything it didn't need goes to the card hiding the most.
    expect(stretch["hides-a-lot"]).toBe(212 + (256 - 20));
  });

  it("splits free space equally between cards that both need more than their share", () => {
    const layout = build({ big: 700, "hides-a-lot": 512, spacer: 100, tall: 900 });
    const stretch = layout.scrollableCardStretchByClass;

    // big hides 400px and the other 300px; each takes half of the 256px free.
    expect(stretch.big - 300).toBeCloseTo(128, 5);
    expect(stretch["hides-a-lot"] - 212).toBeCloseTo(128, 5);
    // No free space is wasted while either card still scrolls.
    expect(stretch.big - 300 + (stretch["hides-a-lot"] - 212)).toBeCloseTo(256, 5);
  });

  it("leaves space unused rather than growing past what there is to show", () => {
    const layout = build({ big: 310, "hides-a-lot": 220, spacer: 100, tall: 900 });
    const stretch = layout.scrollableCardStretchByClass;

    expect(stretch.big).toBe(310);
    expect(stretch["hides-a-lot"]).toBe(220);
  });
});

describe("ending a scrolling card on a whole row", () => {
  // Measured from the running app: 30px rows starting 10px into the chart, and
  // 36px of card chrome (header plus a 1px border either side).
  const METRICS = { rowHeight: 30, firstRowOffset: 10, chromeHeight: 36 };

  it("rounds down to the last whole row that fits", () => {
    // 36 + 10 + 30*n
    expect(snapCardHeightToWholeRows(212, METRICS)).toBe(196);
    expect(snapCardHeightToWholeRows(196, METRICS)).toBe(196);
    expect(snapCardHeightToWholeRows(380, METRICS)).toBe(376);
    // Never taller than it was asked to be.
    [150, 212, 333, 380, 519].forEach((height) => {
      expect(snapCardHeightToWholeRows(height, METRICS)).toBeLessThanOrEqual(height);
    });
  });

  it("leaves the height alone without usable measurements, or when no row fits", () => {
    expect(snapCardHeightToWholeRows(212, undefined)).toBe(212);
    expect(snapCardHeightToWholeRows(212, { rowHeight: 0, chromeHeight: 36 })).toBe(212);
    expect(snapCardHeightToWholeRows(212, { rowHeight: 30 })).toBe(212);
    // Less than one row of room: leave it, rather than showing none.
    expect(snapCardHeightToWholeRows(60, METRICS)).toBe(60);
    expect(snapCardHeightToWholeRows(Number.NaN, METRICS)).toBeNaN();
  });

  it("scales with the row height, so it holds at other font sizes", () => {
    const large = { rowHeight: 37.5, firstRowOffset: 12, chromeHeight: 40 };
    const snapped = snapCardHeightToWholeRows(300, large);
    expect((snapped - 40 - 12) / 37.5).toBe(Math.round((snapped - 40 - 12) / 37.5));
    expect(snapped).toBeLessThanOrEqual(300);
    expect(300 - snapped).toBeLessThan(37.5);
  });
});

describe("handing out free column space in whole rows", () => {
  const GAP = 16;
  const ROW = 30;
  const tallFor = (slack) => 620 + slack;
  const layoutFor = (slack, desired, quanta) =>
    buildTallestAlignedLayout(
      ["a", "b", "c", "tall"],
      { a: 196, b: 196, c: 196, tall: tallFor(slack) },
      { a: 196, b: 196, c: 196, tall: tallFor(slack) },
      GAP,
      2,
      212,
      {
        forcedColumnGroups: [["a", "b", "c"], ["tall"]],
        scrollableCardByClass: { a: true, b: true, c: true },
        desiredCardHeightByClass: desired,
        rowQuantumByClass: quanta,
        slackDistributionMode: "proportional",
      }
    );
  const HUNGRY = { a: 500, b: 700, c: 600, tall: 1000 };
  const ROWS = { a: ROW, b: ROW, c: ROW, tall: ROW };

  it("gives one whole row to one card rather than three unusable slivers", () => {
    // 37px free: one 30px row, and the 7px left over goes to the same card
    // (as a partial last row) so the column still ends level.
    const stretch = layoutFor(37, HUNGRY, ROWS).scrollableCardStretchByClass;
    const grown = ["a", "b", "c"].filter((name) => stretch[name] !== undefined);

    expect(grown).toHaveLength(1);
    // The neediest card (b hides the most) takes it.
    expect(grown[0]).toBe("b");
    expect(stretch.b).toBe(196 + 37);
  });

  it("spreads rows evenly across needy cards as room allows", () => {
    // 100px: three whole rows, one each; the 10px left goes to the neediest.
    const stretch = layoutFor(100, HUNGRY, ROWS).scrollableCardStretchByClass;
    expect(stretch.a - 196).toBe(ROW);
    expect(stretch.b - 196).toBe(ROW + 10);
    expect(stretch.c - 196).toBe(ROW);

    // 130px: four rows, so the neediest gets the extra, plus the 10px left.
    const more = layoutFor(130, HUNGRY, ROWS).scrollableCardStretchByClass;
    expect(more.b - 196).toBe(2 * ROW + 10);
    expect((more.a - 196) + (more.b - 196) + (more.c - 196)).toBe(130);
  });

  it("uses only what fits, and lets a card that needs less than a row finish", () => {
    // Less than one row free: the card that stretches fills it exactly.
    expect(layoutFor(20, HUNGRY, ROWS).scrollableCardStretchByClass).toEqual({ b: 196 + 20 });

    // "a" has only 12px more to show. With 45px free the neediest card takes a
    // whole row (30), and the 15 left is enough for "a" to finish completely.
    const finishing = layoutFor(45, { ...HUNGRY, a: 208 }, ROWS).scrollableCardStretchByClass;
    expect(finishing.a).toBe(208);
    // ... and the 3px beyond that goes to the neediest, so the column is level.
    expect(finishing.b).toBe(196 + ROW + 3);
    // With only 40, the row goes to the neediest and 10 is too little to finish
    // "a", so the neediest also takes that 10 and "a" stays put.
    const tight = layoutFor(40, { ...HUNGRY, a: 208 }, ROWS).scrollableCardStretchByClass;
    expect(tight.b).toBe(196 + 40);
    expect(tight.a).toBeUndefined();
  });

  it("falls back to an even split when row heights are unknown", () => {
    const stretch = layoutFor(90, HUNGRY, {}).scrollableCardStretchByClass;
    expect(stretch.a - 196).toBeCloseTo(30, 5);
    expect(stretch.b - 196).toBeCloseTo(30, 5);
    expect(stretch.c - 196).toBeCloseTo(30, 5);
  });
});

describe("packColumnsToFill", () => {
  // The Patient section: only Age at Dx has rows out of view.
  const names = ["Age at Dx", "Race", "Gender", "Ethnicity"];
  const heights = { "Age at Dx": 280, Race: 237, Gender: 117, Ethnicity: 177 };
  const growth = { "Age at Dx": 60 };

  it("moves a card when the short column has nothing that can grow", () => {
    expect(packColumnsInOrder(names, heights, 2, 16)).toEqual([
      ["Age at Dx", "Ethnicity"],
      ["Race", "Gender"],
    ]);
    expect(packColumnsToFill(names, heights, growth, 2, 16)).toEqual([
      ["Age at Dx", "Gender"],
      ["Race", "Ethnicity"],
    ]);
  });

  it("keeps the first plan when a card in the short column can grow", () => {
    expect(packColumnsToFill(names, heights, { Race: 200 }, 2, 16)).toEqual(
      packColumnsInOrder(names, heights, 2, 16)
    );
  });

  it("never makes the section taller, loses a card or changes the order within a column", () => {
    const heightOf = (columns) =>
      Math.max(...columns.map((column) => column.reduce((sum, name) => sum + sizes[name] + 16, -16)));
    let sizes;
    for (let seed = 1; seed <= 40; seed += 1) {
      const cards = Array.from({ length: 3 + (seed % 6) }, (_, index) => `c${index}`);
      sizes = Object.fromEntries(cards.map((name, index) => [name, 90 + ((seed * 37 + index * 71) % 200)]));
      const columnCount = 2 + (seed % 2);
      const columns = packColumnsToFill(cards, sizes, { c1: 50 }, columnCount, 16);
      expect(columns.flat().sort()).toEqual([...cards].sort());
      columns.forEach((column) => expect(column).toEqual(cards.filter((name) => column.includes(name))));
      expect(heightOf(columns)).toBeLessThanOrEqual(heightOf(packColumnsInOrder(cards, sizes, columnCount, 16)) + 1);
    }
  });
});
