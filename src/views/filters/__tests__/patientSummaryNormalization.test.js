import {
  buildPatientSummaryFromFilterSummary,
  resolveDocumentCountFromPayload,
  transformSummaryToGridRow,
} from "../patientSummaryNormalization";

describe("transformSummaryToGridRow", () => {
  it("preserves the document count from the filter summary", () => {
    const row = transformSummaryToGridRow({
      patient_id: "patient-1",
      doc_count: 12,
    });

    expect(row.docCount).toBe(12);
  });

  it("falls back to the document ID collection length", () => {
    const row = transformSummaryToGridRow({
      patient_id: "patient-2",
      document_ids: ["doc-1", "doc-2", "doc-3"],
    });

    expect(row.docCount).toBe(3);
  });
});

describe("resolveDocumentCountFromPayload", () => {
  it("reads nested document count metadata", () => {
    expect(resolveDocumentCountFromPayload({ data: { document_count: "1,234" } })).toBe(1234);
  });

  it("falls back to nested document arrays", () => {
    expect(resolveDocumentCountFromPayload({ data: { documents: [{ id: "a" }, { id: "b" }] } })).toBe(2);
  });
});

describe("DeepPhe summary shape", () => {
  const value = (text, flags = {}) => ({ value: text, ...flags });
  const summary = {
    patient_id: "patient-3",
    concepts: [{ id: "c1", preferredText: "Invasive Breast Carcinoma" }],
    cancers: [
      {
        conceptIds: ["c1"],
        classUri: "InvasiveBreastCarcinoma",
        historic: true,
        attributes: [
          { name: "Stage", values: [value("II")] },
          { name: "Estrogen Receptor Status", values: [value("Positive")] },
          { name: "Procedures", values: [value("Physical Examination"), value("Mastectomy", { negated: true })] },
        ],
        tumors: [
          {
            classUri: "Mass",
            attributes: [
              { name: "Grade", values: [value("2"), value("2")] },
              { name: "Stage", values: [value("IV", { negated: true })] },
            ],
          },
        ],
      },
      { classUri: "MelanomaRuledOut", negated: true },
    ],
  };

  it("shows DeepPhe's labels and values verbatim, with flags spelled out", () => {
    const row = transformSummaryToGridRow(summary);

    expect(row.activeDx).toBe("Invasive Breast Carcinoma (historic)");
    expect(row.stage).toBe("II, IV (negated)");
    expect(row.grade).toBe("2");
    expect(row.attributeSummaries["Estrogen Receptor Status"].full).toBe("Positive");
    expect(row.attributeSummaries.Procedures.full).toBe("Physical Examination, Mastectomy (negated)");
    expect(row.attributeSummaries.Genes).toEqual({ display: "—", full: "" });
  });

  it("does not let a negated stage set the sort rank", () => {
    expect(transformSummaryToGridRow(summary).stageSortRank).toBe(2);
  });

  it("builds the hover summary from cancers and attributes", () => {
    const hover = buildPatientSummaryFromFilterSummary([{ json_text: JSON.stringify(summary) }], "patient-3");

    expect(hover.activeDx).toEqual([{ name: "Invasive Breast Carcinoma", uncertain: false }]);
    expect(hover.negatedDx).toEqual([{ name: "MelanomaRuledOut" }]);
    expect(hover.biomarkers).toEqual([{ name: "Estrogen Receptor Status: Positive" }]);
    expect(hover.procedures).toEqual([{ name: "Physical Examination" }]);
  });

  it("lists a value once in the hover summary when a cancer and its tumor both have it", () => {
    const attributes = [
      { name: "Test Results", values: [value("Hyperlipidemia", { historic: true, confidence: 64 })] },
      { name: "Treatments", values: [value("Tamoxifen")] },
      { name: "Stage", values: [value("II")] },
    ];
    const historicAndCurrent = { name: "Test Results", values: [value("Hyperlipidemia")] };
    const cancer = { classUri: "BreastCarcinoma", attributes, tumors: [{ classUri: "Mass", attributes }] };
    const repeated = { patient_id: "patient-4", cancers: [cancer, { ...cancer, attributes: [historicAndCurrent] }] };
    const hover = buildPatientSummaryFromFilterSummary([{ json_text: JSON.stringify(repeated) }], "patient-4");

    // Different flags are different findings.
    expect(hover.activeFindings).toEqual([{ name: "Hyperlipidemia (historic)" }, { name: "Hyperlipidemia" }]);
    expect(hover.treatments).toEqual([{ name: "Tamoxifen" }]);
    expect(hover.staging).toEqual([{ name: "Stage: II" }]);
    // Two cancers with the same name are two cancers.
    expect(hover.activeDx).toHaveLength(2);
  });
});
