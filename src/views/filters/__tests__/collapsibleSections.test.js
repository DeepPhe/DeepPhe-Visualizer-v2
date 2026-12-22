import {
  COLLAPSED_SECTIONS_STORAGE_KEY,
  buildCollapsibleSections,
  getConceptGroupId,
  getHiddenCardKeys,
  getSectionDrawState,
  readCollapseOverrides,
  readSectionColumns,
  resolveCollapsedSectionIds,
  writeCollapseOverrides,
  writeSectionColumns,
  SECTION_COLUMNS_STORAGE_KEY,
} from "../collapsibleSections";

const makeStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
};

const throwingStorage = () => ({
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("quota");
  },
});

const filterSets = [
  {
    id: "demographics",
    filters: [
      { key: "RACE", type: "omop" },
      { key: "GENDER", type: "omop" },
    ],
  },
  {
    // Cohort overview: the omop set and its attribute/concept sibling share an id.
    id: "cancer-type",
    filters: [{ key: "CANCER", type: "omop" }],
  },
  {
    id: "cancer-type",
    filters: [
      { key: "Histology", type: "attributes" },
      { key: "Neoplasm", type: "concepts" },
    ],
  },
  {
    id: "grade",
    filters: [{ key: "Grade", type: "attributes" }],
  },
  {
    id: "uncategorized-concepts",
    filters: [
      { key: "Gene", type: "concepts" },
      { key: "Body Part", type: "concepts" },
    ],
  },
];

describe("buildCollapsibleSections", () => {
  it("makes one section per set and a concept group for sets that mix concepts with other cards", () => {
    const sections = buildCollapsibleSections(filterSets);
    expect(sections.map((section) => section.id)).toEqual([
      "demographics",
      "cancer-type",
      getConceptGroupId("cancer-type"),
      "grade",
      "uncategorized-concepts",
    ]);
    const cancerType = sections.find((section) => section.id === "cancer-type");
    expect(cancerType.cardKeys).toEqual(["omop:CANCER", "attributes:Histology", "concepts:Neoplasm"]);
    expect(sections.find((section) => section.id === getConceptGroupId("cancer-type")).cardKeys).toEqual([
      "concepts:Neoplasm",
    ]);
  });

  it("defaults to concepts collapsed and everything else open", () => {
    const defaults = Object.fromEntries(
      buildCollapsibleSections(filterSets).map((section) => [section.id, section.defaultCollapsed])
    );
    expect(defaults).toEqual({
      demographics: false,
      "cancer-type": false,
      "cancer-type#concepts": true,
      grade: false,
      "uncategorized-concepts": true,
    });
  });

  it("honours a set configured as not expanded by default", () => {
    const sections = buildCollapsibleSections([
      { id: "closed", defaultExpanded: false, filters: [{ key: "A", type: "attributes" }] },
    ]);
    expect(sections[0].defaultCollapsed).toBe(true);
  });

  it("ignores sets with no cards", () => {
    expect(buildCollapsibleSections([{ id: "empty", filters: [] }, null, {}])).toEqual([]);
  });
});

describe("resolveCollapsedSectionIds", () => {
  const sections = buildCollapsibleSections(filterSets);

  it("uses the default rule when nothing is saved", () => {
    expect([...resolveCollapsedSectionIds(sections, {})].sort()).toEqual([
      "cancer-type#concepts",
      "uncategorized-concepts",
    ]);
  });

  it("applies saved choices in both directions", () => {
    const collapsed = resolveCollapsedSectionIds(sections, {
      grade: true,
      "uncategorized-concepts": false,
    });
    expect([...collapsed].sort()).toEqual(["cancer-type#concepts", "grade"]);
  });

  it("ignores saved ids that no longer exist and applies the default to sections that are new", () => {
    const collapsed = resolveCollapsedSectionIds(sections, { "gone-section": true, "gone#concepts": false });
    expect(collapsed.has("gone-section")).toBe(false);
    expect([...collapsed].sort()).toEqual(["cancer-type#concepts", "uncategorized-concepts"]);
  });

  it("copes with a missing or malformed overrides object", () => {
    expect(resolveCollapsedSectionIds(sections, null).size).toBe(2);
    expect(resolveCollapsedSectionIds(sections, "x").size).toBe(2);
  });
});

describe("getHiddenCardKeys and getSectionDrawState", () => {
  const sections = buildCollapsibleSections(filterSets);

  it("hides the concept cards of a collapsed concept group but not the set's other cards", () => {
    const hidden = getHiddenCardKeys(sections, new Set(["cancer-type#concepts"]));
    expect([...hidden]).toEqual(["concepts:Neoplasm"]);
  });

  it("hides every card of a collapsed set", () => {
    const hidden = getHiddenCardKeys(sections, new Set(["cancer-type"]));
    expect([...hidden].sort()).toEqual(["attributes:Histology", "concepts:Neoplasm", "omop:CANCER"]);
  });

  it("returns what to draw for a set", () => {
    const filters = [
      { key: "Histology", type: "attributes" },
      { key: "Neoplasm", type: "concepts" },
    ];
    const open = getSectionDrawState("cancer-type", filters, new Set());
    expect(open.isSetCollapsed).toBe(false);
    expect(open.isConceptGroupCollapsed).toBe(false);
    expect(open.mainFilters.map((filter) => filter.key)).toEqual(["Histology"]);
    expect(open.conceptFilters.map((filter) => filter.key)).toEqual(["Neoplasm"]);

    const conceptsFolded = getSectionDrawState("cancer-type", filters, new Set(["cancer-type#concepts"]));
    expect(conceptsFolded.isConceptGroupCollapsed).toBe(true);
    expect(conceptsFolded.mainFilters.map((filter) => filter.key)).toEqual(["Histology"]);
    // Still returned: the toggle names them.
    expect(conceptsFolded.conceptFilters.map((filter) => filter.key)).toEqual(["Neoplasm"]);

    const setFolded = getSectionDrawState("cancer-type", filters, new Set(["cancer-type"]));
    expect(setFolded.isSetCollapsed).toBe(true);
  });

  it("has no concept group in a set of only concept cards", () => {
    const filters = [{ key: "Neoplasm", type: "concepts" }];
    const drawn = getSectionDrawState("cancer-type", filters, new Set());
    expect(drawn.mainFilters).toEqual(filters);
    expect(drawn.conceptFilters).toEqual([]);
  });
});

describe("saved choices", () => {
  it("round-trips through storage", () => {
    const storage = makeStorage();
    writeCollapseOverrides({ grade: true, "cancer-type#concepts": false }, storage);
    expect(Object.keys(storage.data)).toEqual([COLLAPSED_SECTIONS_STORAGE_KEY]);
    expect(COLLAPSED_SECTIONS_STORAGE_KEY).toBe("dphe.filters.collapsedSections.v1");
    expect(readCollapseOverrides(storage)).toEqual({ grade: true, "cancer-type#concepts": false });
  });

  it("reads nothing from empty or damaged storage", () => {
    expect(readCollapseOverrides(makeStorage())).toEqual({});
    expect(readCollapseOverrides(makeStorage({ [COLLAPSED_SECTIONS_STORAGE_KEY]: "{not json" }))).toEqual({});
    expect(readCollapseOverrides(makeStorage({ [COLLAPSED_SECTIONS_STORAGE_KEY]: "[1,2]" }))).toEqual({});
    expect(readCollapseOverrides(makeStorage({ [COLLAPSED_SECTIONS_STORAGE_KEY]: "null" }))).toEqual({});
  });

  it("keeps only boolean choices", () => {
    const storage = makeStorage({
      [COLLAPSED_SECTIONS_STORAGE_KEY]: JSON.stringify({ a: true, b: "yes", c: 1, d: false }),
    });
    expect(readCollapseOverrides(storage)).toEqual({ a: true, d: false });
  });

  it("works when storage throws on read and on write", () => {
    expect(readCollapseOverrides(throwingStorage())).toEqual({});
    expect(() => writeCollapseOverrides({ a: true }, throwingStorage())).not.toThrow();
  });

  it("saves and reads back the sections' columns, and reads an empty record from bad storage", () => {
    const storage = makeStorage();
    const saved = { layoutKey: "3:standard", columnById: { staging: 2 } };
    writeSectionColumns(saved, storage);
    expect(readSectionColumns(storage)).toEqual(saved);

    const empty = { layoutKey: "", columnById: {} };
    expect(readSectionColumns(makeStorage())).toEqual(empty);
    ["{not json", "null", "[1]", '{"layoutKey":"3:standard"}'].forEach((raw) => {
      expect(readSectionColumns(makeStorage({ [SECTION_COLUMNS_STORAGE_KEY]: raw }))).toEqual(empty);
    });
    expect(readSectionColumns(throwingStorage())).toEqual(empty);
    expect(() => writeSectionColumns(saved, throwingStorage())).not.toThrow();
  });

  it("works when the storage object itself is unreachable", () => {
    const original = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new Error("denied");
      },
    });
    try {
      expect(readCollapseOverrides()).toEqual({});
      expect(() => writeCollapseOverrides({ a: true })).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", original);
    }
  });
});
