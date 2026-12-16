import { resolveSummarySelection } from "../patientView/summarySelection";

describe("resolveSummarySelection with DeepPhe concept ids", () => {
  const patientData = {
    concepts: [
      { id: "c1", classUri: "Nausea", preferredText: "Nausea", mentionIds: ["m1"] },
      { id: "c2", classUri: "Nausea", preferredText: "Nausea", negated: true, mentionIds: ["m2"] },
    ],
    documents: [
      { id: "d1", mentions: [{ id: "m1", classUri: "Nausea", confidence: 90 }] },
      { id: "d2", mentions: [{ id: "m2", classUri: "Nausea", confidence: 80 }] },
    ],
  };

  it("links an item to its own concept's documents, not to its negated twin's", () => {
    const selection = resolveSummarySelection(patientData, { name: "Nausea", negated: true, conceptIds: ["c2"] });
    expect(selection.documentIds).toEqual(["d2"]);
    expect(selection.conceptIds).toEqual(["c2"]);
  });

  it("falls back to class and name matching when the ids are unknown", () => {
    const selection = resolveSummarySelection(patientData, { name: "Nausea", conceptIds: ["gone"] });
    expect(selection.documentIds).toEqual(["d1", "d2"]);
  });
});
