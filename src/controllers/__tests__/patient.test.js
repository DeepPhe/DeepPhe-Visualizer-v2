import {
  loadPatientDocumentEpisodeCounts,
  loadPatientProfile,
  loadRandomPatientId,
} from "../patient";
import {
  fetchAttributesSummary,
  fetchCancersSummary,
  fetchConceptsSummary,
  fetchOmopSummary,
  fetchPatient,
  fetchPatientCancers,
  fetchPatientConcepts,
  fetchPatientDocumentEpisodes,
  fetchPatientDocuments,
} from "../../clients/deepphe-data-api";

// loadPatientProfile also pulls the bundled demographics asset; stub it so unit
// tests do no real I/O.
jest.mock("../../clients/patientDemographics", () => ({
  fetchPatientDemographics: jest.fn(async () => []),
}));

jest.mock("../../clients/deepphe-data-api", () => ({
  fetchAttributesSummary: jest.fn(),
  fetchCancersSummary: jest.fn(),
  fetchConceptsSummary: jest.fn(),
  fetchOmopSummary: jest.fn(),
  fetchPatient: jest.fn(),
  fetchPatientCancers: jest.fn(),
  fetchPatientConcepts: jest.fn(),
  fetchPatientDocumentEpisodes: jest.fn(),
  fetchPatientDocuments: jest.fn(),
}));

describe("loadPatientProfile", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test("hydrates cancers and concepts from patient sub-resource endpoints", async () => {
    fetchPatient.mockResolvedValueOnce([
      {
        id: "patient-1",
        name: "patient-1",
        mentions: [],
        mentionRelations: [],
      },
      {
        id: "doc-1",
        name: "Document 1",
        type: "Clinical Note",
        date: "202501010900",
        episode: "Diagnostic",
        mentions: [{ id: "mention-1", begin: 0, end: 4 }],
        mentionRelations: [],
      },
    ]);

    fetchPatientDocuments.mockResolvedValueOnce([
      {
        id: "doc-1",
        name: "Document 1",
        type: "Clinical Note",
        date: "202501010900",
        episode: "Diagnostic",
        text: "Sample report text",
        mentions: [{ id: "mention-1", begin: 0, end: 4 }],
        mentionRelations: [],
      },
    ]);

    fetchPatientCancers.mockResolvedValueOnce([
      {
        id: "cancer-1",
        classUri: "Melanoma",
        attributes: [
          {
            name: "Location",
            id: "attr-1",
            values: [
              {
                id: "fact-1",
                classUri: "Skin",
                value: "Skin",
                conceptIds: ["concept-1"],
              },
            ],
          },
        ],
        tumors: [
          {
            id: "tumor-1",
            attributes: [
              {
                name: "Histology",
                id: "tumor-attr-1",
                values: [{ id: "tumor-fact-1", classUri: "Melanoma", value: "Melanoma" }],
              },
            ],
          },
        ],
      },
    ]);

    fetchPatientConcepts.mockResolvedValueOnce({
      concepts: [
        {
          id: "concept-1",
          classUri: "Melanoma",
          mentionIds: ["mention-1"],
          dpheGroup: "Neoplasm",
        },
      ],
      conceptRelations: [
        {
          type: "hasFinding",
          sourceId: "concept-1",
          targetId: "concept-2",
        },
      ],
    });

    const profile = await loadPatientProfile("patient-1");

    expect(fetchPatient).toHaveBeenCalledWith("patient-1");
    expect(fetchPatientDocuments).toHaveBeenCalledWith("patient-1", {
      documentIds: undefined,
      excludeProperties: undefined,
    });
    expect(fetchPatientCancers).toHaveBeenCalledWith("patient-1");
    expect(fetchPatientConcepts).toHaveBeenCalledWith("patient-1");

    expect(profile.patientId).toBe("patient-1");
    expect(profile.documents).toHaveLength(1);
    expect(profile.cancers).toHaveLength(1);
    expect(profile.cancers[0].tumors).toHaveLength(1);
    expect(profile.concepts).toHaveLength(1);
    expect(profile.conceptRelations).toHaveLength(1);
  });

  test("rejects an unknown patient ID instead of showing an empty patient", async () => {
    // What the real API answers for an ID it doesn't have.
    fetchPatient.mockResolvedValueOnce([]);
    fetchPatientDocuments.mockResolvedValueOnce([]);
    fetchPatientCancers.mockRejectedValueOnce(new Error("404"));
    fetchPatientConcepts.mockRejectedValueOnce(new Error("404"));
    await expect(loadPatientProfile("nope_999")).rejects.toThrow('No patient was found with the ID "nope_999".');
  });

  test("still loads a patient who has no documents", async () => {
    fetchPatient.mockResolvedValueOnce([]);
    fetchPatientDocuments.mockResolvedValueOnce([]);
    fetchPatientCancers.mockResolvedValueOnce([]);
    fetchPatientConcepts.mockResolvedValueOnce([]);
    await expect(loadPatientProfile("patient-1")).resolves.toMatchObject({ patientId: "patient-1" });
  });
});

describe("loadPatientDocumentEpisodeCounts", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test("uses the episodes endpoint when it returns keyed counts", async () => {
    fetchPatientDocumentEpisodes.mockResolvedValueOnce({
      unknown: 12,
      treatment: 6,
    });

    const counts = await loadPatientDocumentEpisodeCounts("patient-1");

    expect(fetchPatientDocumentEpisodes).toHaveBeenCalledWith("patient-1", {
      documentIds: undefined,
      excludeProperties: undefined,
    });
    expect(fetchPatientDocuments).not.toHaveBeenCalled();
    expect(counts).toEqual({
      unknown: 12,
      treatment: 6,
    });
  });

  test("normalizes array payloads from the episodes endpoint", async () => {
    fetchPatientDocumentEpisodes.mockResolvedValueOnce([
      { episode: "Unknown", count: 2 },
      { episode: "Treatment Plan", count: "3" },
      { episodeType: "Follow Up", total: 1 },
    ]);

    const counts = await loadPatientDocumentEpisodeCounts("patient-1");

    expect(counts).toEqual({
      unknown: 2,
      treatment: 3,
      "follow-up": 1,
    });
  });

  test("falls back to grouping raw documents when episodes endpoint fails", async () => {
    fetchPatientDocumentEpisodes.mockRejectedValueOnce(new Error("Cannot GET"));
    fetchPatientDocuments.mockResolvedValueOnce([
      { id: "doc-1", episode: "Unknown" },
      { id: "doc-2", episode: "Treatment" },
      { id: "doc-3", episode: "treatment plan" },
      { id: "doc-4", episode: "" },
    ]);

    const counts = await loadPatientDocumentEpisodeCounts("patient-1");

    expect(fetchPatientDocuments).toHaveBeenCalledWith("patient-1", {
      documentIds: undefined,
      excludeProperties: undefined,
    });
    expect(counts).toEqual({
      unknown: 2,
      treatment: 2,
    });
  });
});

describe("loadRandomPatientId", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test("returns a random patient ID aggregated from summary endpoints", async () => {
    fetchAttributesSummary.mockResolvedValueOnce({
      classes: ["Behavior"],
      instancesByClass: {
        Behavior: [
          { classUri: "B1", patient_ids: ["P-1", "P-2"] },
          { classUri: "B2", patient_ids: ["P-3"] },
        ],
      },
    });
    fetchCancersSummary.mockResolvedValueOnce({
      classes: ["Melanoma"],
      instancesByClass: {
        Melanoma: [{ classUri: "Melanoma", patient_ids: ["P-2", "P-4"] }],
      },
    });
    fetchConceptsSummary.mockResolvedValueOnce({
      classes: ["ConceptA"],
      instancesByClass: {
        ConceptA: [{ classUri: "ConceptA", patient_ids: ["P-5"] }],
      },
    });
    fetchOmopSummary.mockResolvedValueOnce({
      classes: ["GENDER"],
      instancesByClass: {
        GENDER: [{ gender: "Female", patient_ids: ["P-6"] }],
      },
    });

    const mathRandomSpy = jest.spyOn(Math, "random").mockReturnValueOnce(0.62);
    const patientId = await loadRandomPatientId();
    mathRandomSpy.mockRestore();

    expect(fetchAttributesSummary).toHaveBeenCalledWith({ includePatientIds: true });
    expect(fetchCancersSummary).toHaveBeenCalledWith({ includePatientIds: true });
    expect(fetchConceptsSummary).toHaveBeenCalledWith({ includePatientIds: true });
    expect(fetchOmopSummary).toHaveBeenCalledWith({ includePatientIds: true });

    expect(["P-1", "P-2", "P-3", "P-4", "P-5", "P-6"]).toContain(patientId);
  });

  test("throws when no patient IDs are available", async () => {
    fetchAttributesSummary.mockResolvedValueOnce({ classes: [], instancesByClass: {} });
    fetchCancersSummary.mockResolvedValueOnce({ classes: [], instancesByClass: {} });
    fetchConceptsSummary.mockResolvedValueOnce({ classes: [], instancesByClass: {} });
    fetchOmopSummary.mockResolvedValueOnce({ classes: [], instancesByClass: {} });

    await expect(loadRandomPatientId()).rejects.toThrow(
      "No patient IDs were available for random selection."
    );
  });
});
