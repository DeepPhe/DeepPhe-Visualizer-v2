import {
  buildMentionHighlightModel,
  getConceptLabel,
  buildConfidenceHistogram,
  buildGroupColorByName,
} from "../patientView/documentMentions";

describe("documentMentions utilities", () => {
  test("buildGroupColorByName uses fixed semantic colors with grey fallback", () => {
    const groupColorByName = buildGroupColorByName([
      { id: "c1", dpheGroup: "Neoplasm" },
      { id: "c2", dpheGroup: "Imaging Device" },
      { id: "c3", dpheGroup: "Unexpected Group" },
      { id: "c4" },
    ]);

    expect(groupColorByName.Neoplasm).toBe("#bbefc9");
    expect(groupColorByName["Imaging Device"]).toBe("#a796f5");
    expect(groupColorByName["Unexpected Group"]).toBe("#ebebeb");
    expect(groupColorByName.Unknown).toBe("#ebebeb");
  });

  test("buildConfidenceHistogram returns 10 buckets with byMention and byConcept counts", () => {
    const histogram = buildConfidenceHistogram({
      mentionRecords: [
        { mentionId: "m1", conceptId: "c1", group: "Neoplasm", confidence: 0.22 },
        { mentionId: "m2", conceptId: "c1", group: "Neoplasm", confidence: 0.81 },
        { mentionId: "m3", conceptId: "c2", group: "Finding", confidence: 0.4 },
        { mentionId: "m4", conceptId: "c3", group: "Finding", confidence: 1.0 },
        { mentionId: "m5", conceptId: "c4", group: "Unexpected Group", confidence: 0.05 },
      ],
      conceptRows: [
        { conceptId: "c1", group: "Neoplasm" },
        { conceptId: "c2", group: "Finding" },
        { conceptId: "c3", group: "Finding" },
        { conceptId: "c4", group: "Unexpected Group" },
      ],
      bucketCount: 10,
    });

    expect(histogram).toHaveLength(10);
    expect(histogram[0].bucket).toBe("10%");
    expect(histogram[9].bucket).toBe("100%");

    expect(histogram[0].byMention["Unexpected Group"]).toBe(1);
    expect(histogram[2].byMention.Neoplasm).toBe(1);
    expect(histogram[4].byMention.Finding).toBe(1);
    expect(histogram[8].byMention.Neoplasm).toBe(1);
    expect(histogram[9].byMention.Finding).toBe(1);

    expect(histogram[0].byConcept["Unexpected Group"]).toBe(1);
    expect(histogram[4].byConcept.Finding).toBe(1);
    expect(histogram[8].byConcept.Neoplasm).toBe(1);
    expect(histogram[9].byConcept.Finding).toBe(1);
    expect(histogram[2].byConcept.Neoplasm).toBe(0);
  });
});

describe("getConceptLabel", () => {
  it("tells a pathologic TNM value from a generic one with the same text (#59)", () => {
    const label = (classUri, preferredText) => getConceptLabel({ classUri, preferredText });
    expect(label("PT3StageFinding", "T3")).toBe("pT3");
    expect(label("T3StageFinding", "T3")).toBe("T3");
    expect(label("PN1miStageFinding", "N1mi")).toBe("pN1mi");
    expect(label("PM0StageFinding", "M0")).toBe("pM0");
    // Already prefixed, or without DeepPhe's text.
    expect(label("PT3StageFinding", "pT3")).toBe("pT3");
    expect(label("PT3StageFinding", "")).toBe("pT3");
  });

  it("leaves every other concept's text alone", () => {
    expect(getConceptLabel({ classUri: "Tamoxifen", preferredText: "Tamoxifen" })).toBe("Tamoxifen");
    expect(getConceptLabel({ classUri: "StageII", preferredText: "Stage II" })).toBe("Stage II");
    expect(getConceptLabel({ classUri: "PTEN", preferredText: "PTEN Gene" })).toBe("PTEN Gene");
  });
});

describe("words that belong to concepts of different confidence", () => {
  const document = {
    text: "ER positive",
    mentions: [{ id: "m1", begin: 0, end: 2, confidence: 0.9 }],
  };
  const concepts = [
    { id: "sure", preferredText: "Estrogen Receptor", dpheGroup: "Gene Product", confidence: 0.95, mentionIds: ["m1"] },
    { id: "unsure", preferredText: "ESR1 Gene", dpheGroup: "Gene", confidence: 0.4, mentionIds: ["m1"] },
  ];
  const getWord = (options) =>
    buildMentionHighlightModel({ document, concepts, confidenceMode: "byConcept", ...options }).segments[0];

  it("names the low-confidence concepts a colored word also has", () => {
    const word = getWord({ minConfidence: 0.8 });
    expect(word.isGreyed).toBe(false);
    expect(word.mention.conceptId).toBe("sure");
    expect(word.lowConceptLabels).toEqual(["ESR1 Gene"]);
  });

  it("says nothing when none is below, all are, or the low one's group is off", () => {
    expect(getWord({ minConfidence: 0 }).lowConceptLabels).toEqual([]);
    expect(getWord({ minConfidence: 0.8, disabledGroups: ["Gene"] }).lowConceptLabels).toEqual([]);
    const allLow = getWord({ minConfidence: 0.99 });
    expect(allLow.isBelowThreshold).toBe(true);
    expect(allLow.lowConceptLabels).toEqual([]);
  });
});
