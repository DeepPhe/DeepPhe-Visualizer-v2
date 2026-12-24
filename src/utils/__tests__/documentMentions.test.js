import {
  buildMentionHighlightModel,
  getConceptLabel,
  buildConfidenceHistogram,
  buildGroupColorByName,
} from "../patientView/documentMentions";

describe("documentMentions utilities", () => {
  test("buildGroupColorByName colors a group by its family, grey when it has none", () => {
    const groupColorByName = buildGroupColorByName([
      { id: "c1", dpheGroup: "Neoplasm" },
      { id: "c5", dpheGroup: "Mass" },
      { id: "c2", dpheGroup: "Imaging Device" },
      { id: "c3", dpheGroup: "Unexpected Group" },
      { id: "c4" },
    ]);

    expect(groupColorByName.Neoplasm).toBe("#c9fecc");
    expect(groupColorByName.Mass).toBe(groupColorByName.Neoplasm);
    expect(groupColorByName["Imaging Device"]).toBe("#a796f5");
    expect(groupColorByName["Unexpected Group"]).toBe("#ebebeb");
    expect(groupColorByName.Unknown).toBe("#ebebeb");
  });

  test("buildConfidenceHistogram returns 10 buckets and counts each concept once", () => {
    const histogram = buildConfidenceHistogram({
      conceptRows: [
        { conceptId: "c1", group: "Neoplasm", conceptConfidence: 0.81 },
        { conceptId: "c2", group: "Finding", conceptConfidence: 0.4 },
        { conceptId: "c3", group: "Finding", conceptConfidence: 1.0 },
        { conceptId: "c4", group: "Unexpected Group", conceptConfidence: 0.05 },
      ],
      bucketCount: 10,
    });

    expect(histogram).toHaveLength(10);
    expect(histogram[0].bucket).toBe("10%");
    expect(histogram[9].bucket).toBe("100%");
    expect(histogram[0].conceptCounts["Unexpected Group"]).toBe(1);
    expect(histogram[4].conceptCounts.Finding).toBe(1);
    expect(histogram[8].conceptCounts.Neoplasm).toBe(1);
    expect(histogram[9].conceptCounts.Finding).toBe(1);
    const total = histogram
      .flatMap((bucket) => Object.values(bucket.conceptCounts))
      .reduce((sum, count) => sum + count, 0);
    expect(total).toBe(4);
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
    buildMentionHighlightModel({ document, concepts, ...options }).segments[0];

  it("names the low-confidence concepts a colored word also has", () => {
    const word = getWord({ minConfidence: 0.8 });
    expect(word.isBelowLevel).toBe(false);
    expect(word.mention.conceptId).toBe("sure");
    expect(word.lowConceptLabels).toEqual(["ESR1 Gene"]);
  });

  it("says nothing when none is below, all are, or the low one's group is off", () => {
    expect(getWord({ minConfidence: 0 }).lowConceptLabels).toEqual([]);
    expect(getWord({ minConfidence: 0.8, disabledGroups: ["Gene"] }).lowConceptLabels).toEqual([]);
    const allLow = getWord({ minConfidence: 0.99 });
    expect(allLow.isBelowLevel).toBe(true);
    expect(allLow.lowConceptLabels).toEqual([]);
  });

  it("does not count a concept exactly at the level as below it", () => {
    const model = (minConfidence) => buildMentionHighlightModel({ document, concepts, minConfidence });
    expect([...model(0.4).conceptIdsBelowLevel]).toEqual([]);
    expect([...model(0.41).conceptIdsBelowLevel]).toEqual(["unsure"]);
    expect(model(0.95).segments[0].isBelowLevel).toBe(false);
    expect(model(0.96).segments[0].isBelowLevel).toBe(true);
  });

  it("greys a word whose only concept at the level is in a group that is off", () => {
    const word = getWord({ minConfidence: 0.8, disabledGroups: ["Gene Product"] });
    expect(word.isGreyed).toBe(true);
    expect(word.isBelowLevel).toBe(false);
  });

  it("never hides mentions of a note that has no concepts", () => {
    const [word] = buildMentionHighlightModel({ document, concepts: [], minConfidence: 1 }).segments;
    expect(word.type).toBe("mention");
    expect(word.isBelowLevel).toBe(false);
  });
});
