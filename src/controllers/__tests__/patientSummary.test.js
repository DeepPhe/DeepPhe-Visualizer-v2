import {
  formatFlagged,
  getAttributeValues,
  getConceptGroups,
  getSummaryCancers,
  getSummaryDetailSections,
  groupSectionItems,
} from "../patientSummary";

const summary = {
  concepts: [
    {
      id: "c1",
      dpheGroup: "Neoplasm",
      preferredText: "Invasive Breast Carcinoma",
      classUri: "InvasiveBreastCarcinoma",
      confidence: 95,
      codifications: [{ source: "CUI", codes: ["C1134719"] }],
    },
    { id: "c2", dpheGroup: "Intervention or Procedure", preferredText: "Physical Examination" },
    { id: "c3", dpheGroup: "Finding", preferredText: "Nausea" },
    { id: "c4", dpheGroup: "Finding", preferredText: "Nausea", negated: true },
  ],
  cancers: [
    {
      classUri: "InvasiveBreastCarcinoma",
      conceptIds: ["c1"],
      uncertain: true,
      attributes: [
        { name: "Estrogen Receptor Status", values: [{ value: "Positive", conceptIds: ["c5"] }] },
        { name: "HER2/Neu Status", values: [{ value: "" }] },
      ],
      tumors: [
        {
          classUri: "UnmappedTumor",
          conceptIds: [],
          attributes: [{ name: "Estrogen Receptor Status", values: [{ value: "Negative" }] }],
        },
      ],
    },
  ],
};

describe("patient summary controller", () => {
  it("labels a cancer with its concept's preferredText and falls back to classUri", () => {
    const [cancer] = getSummaryCancers(summary);
    expect(cancer.label).toBe("Invasive Breast Carcinoma");
    expect(cancer.uncertain).toBe(true);
    expect(cancer.codifications).toEqual([{ source: "CUI", codes: ["C1134719"] }]);
    expect(cancer.tumors[0].label).toBe("UnmappedTumor");
  });

  it("groups concepts by dpheGroup and keeps affirmed and negated twins", () => {
    const groups = getConceptGroups(summary);
    expect(groups.map(({ group }) => group)).toEqual(["Neoplasm", "Intervention or Procedure", "Finding"]);
    expect(groups[2].concepts.map(({ label, negated }) => [label, negated])).toEqual([
      ["Nausea", false],
      ["Nausea", true],
    ]);
  });

  it("keeps routine procedures", () => {
    expect(getConceptGroups(summary)[1].concepts[0].label).toBe("Physical Examination");
  });

  it("reads one attribute's values from cancers and tumors, verbatim", () => {
    expect(getAttributeValues(summary, "Estrogen Receptor Status").map(({ value }) => value)).toEqual([
      "Positive",
      "Negative",
    ]);
  });

  it("builds a section per cancer, tumor and dpheGroup, showing an empty value as a dash", () => {
    const sections = getSummaryDetailSections(summary);
    expect(sections.map(({ label }) => label)).toEqual([
      "Cancer",
      "Cancer, Tumor 1",
      "Neoplasm",
      "Intervention or Procedure",
      "Finding",
    ]);
    expect(sections[0].items.map(({ name }) => name)).toEqual([
      "Invasive Breast Carcinoma",
      "Estrogen Receptor Status: Positive",
      "HER2/Neu Status: —",
    ]);
    expect(sections[0].items[1].conceptIds).toEqual(["c5"]);
  });

  it("spells out DeepPhe's flags", () => {
    expect(formatFlagged("Nausea", { negated: true, historic: true })).toBe("Nausea (negated, historic)");
    expect(formatFlagged("Nausea", {})).toBe("Nausea");
  });

  it("returns nothing for an empty or missing summary", () => {
    expect(getSummaryDetailSections(null)).toEqual([]);
    expect(getSummaryDetailSections({})).toEqual([]);
  });

  it("tags attribute lines with their attribute and groups repeated attributes", () => {
    const [cancer] = getSummaryDetailSections({
      cancers: [
        {
          classUri: "InvasiveBreastCarcinoma",
          attributes: [
            { name: "Laterality", values: [{ value: "Left" }] },
            { name: "Treatments", values: [{ value: "Chemotherapy" }, { value: "Docetaxel", historic: true }] },
            { name: "Stage", values: [{ value: "III" }] },
          ],
          tumors: [],
        },
      ],
    });

    expect(cancer.items.map(({ attribute }) => attribute)).toEqual([undefined, "Laterality", "Treatments", "Treatments", "Stage"]);

    const blocks = groupSectionItems(cancer.items);
    expect(blocks.map(({ label, items }) => [label, items.length])).toEqual([
      ["", 1],
      ["Laterality", 1],
      ["Treatments", 2],
      ["Stage", 1],
    ]);
    expect(blocks[2].items.map(({ value }) => value)).toEqual(["Chemotherapy", "Docetaxel"]);
    expect(blocks[2].items[1].historic).toBe(true);
  });

  it("keeps items without an attribute as plain items, in order, and tolerates no items", () => {
    const blocks = groupSectionItems([{ name: "A" }, { name: "B" }]);
    expect(blocks.map(({ items }) => items[0].name)).toEqual(["A", "B"]);
    expect(groupSectionItems(undefined)).toEqual([]);
  });
});
