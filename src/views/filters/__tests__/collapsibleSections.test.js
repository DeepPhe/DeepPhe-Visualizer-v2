import {
  COLLAPSED_SECTIONS_STORAGE_KEY,
  buildCollapsibleSections,
  getHiddenCardKeys,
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
    defaultExpanded: false,
    filters: [
      { key: "Gene", type: "concepts" },
      { key: "Body Part", type: "concepts" },
    ],
  },
];

describe("buildCollapsibleSections", () => {
  it("makes one section per id, holding the cards of every set with that id", () => {
    expect(buildCollapsibleSections(filterSets)).toEqual([
      { id: "demographics", defaultCollapsed: false, cardKeys: ["omop:RACE", "omop:GENDER"] },
      {
        id: "cancer-type",
        defaultCollapsed: false,
        cardKeys: ["omop:CANCER", "attributes:Histology", "concepts:Neoplasm"],
      },
      { id: "grade", defaultCollapsed: false, cardKeys: ["attributes:Grade"] },
      { id: "uncategorized-concepts", defaultCollapsed: true, cardKeys: ["concepts:Gene", "concepts:Body Part"] },
    ]);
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
    expect([...resolveCollapsedSectionIds(sections, {})]).toEqual(["uncategorized-concepts"]);
  });

  it("applies saved choices in both directions", () => {
    const collapsed = resolveCollapsedSectionIds(sections, {
      grade: true,
      "uncategorized-concepts": false,
    });
    expect([...collapsed].sort()).toEqual(["grade"]);
  });

  it("ignores saved ids that no longer exist and applies the default to sections that are new", () => {
    const collapsed = resolveCollapsedSectionIds(sections, { "gone-section": true, "gone#concepts": false });
    expect(collapsed.has("gone-section")).toBe(false);
    expect([...collapsed].sort()).toEqual(["uncategorized-concepts"]);
  });

  it("copes with a missing or malformed overrides object", () => {
    expect(resolveCollapsedSectionIds(sections, null).size).toBe(1);
    expect(resolveCollapsedSectionIds(sections, "x").size).toBe(1);
  });
});

describe("getHiddenCardKeys", () => {
  const sections = buildCollapsibleSections(filterSets);

  it("hides every card of a collapsed set", () => {
    const hidden = getHiddenCardKeys(sections, new Set(["cancer-type"]));
    expect([...hidden].sort()).toEqual(["attributes:Histology", "concepts:Neoplasm", "omop:CANCER"]);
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
