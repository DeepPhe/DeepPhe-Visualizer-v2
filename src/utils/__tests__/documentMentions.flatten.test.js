import fs from "fs";
import path from "path";
import {
  buildConceptRows,
  buildConfidenceHistogram,
  buildMentionHighlightModel,
  flattenMentionRanges,
} from "../patientView/documentMentions";

// Tests run against the 500-patient dataset (see AGENTS.md, "Test data"). Where that folder
// isn't present, as in GitHub CI, they fall back to the vendored copy of the same patient:
// its documents and concepts are identical, only the ids carry a different run timestamp.
const DATASET_DIR =
  process.env.DEEPPHE_TEST_DATA_DIR || "/Volumes/Samsung-Ext/dev/deep/dphe-2/dphe_output_500/json";
const VENDORED_FIXTURE = path.resolve(__dirname, "../../../mock-api/fixtures/fake_patient1.json");
const PATIENT_ID = "fake_patient1";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// Same assembly as mock-api/server.js loadDirectoryPatient.
function loadTestPatient(patientId) {
  const patientDir = path.join(DATASET_DIR, patientId);
  if (!fs.existsSync(path.join(patientDir, `${patientId}.json`))) {
    return readJson(VENDORED_FIXTURE);
  }
  const documents = fs
    .readdirSync(patientDir)
    .filter((fileName) => /_Doc\.json$/.test(fileName))
    .map((fileName) => readJson(path.join(patientDir, fileName)));
  const { concepts } = readJson(path.join(patientDir, `${patientId}_Concepts.json`));
  return { ...readJson(path.join(patientDir, `${patientId}.json`)), documents, concepts };
}

// The two sources list documents in different orders, so pick them by name.
function documentNamed(patient, name) {
  const document = patient.documents.find((candidate) => candidate.name === name);
  if (!document) {
    throw new Error(`${name} not found in the test patient`);
  }
  return document;
}

function rec(mentionId, begin, end, confidence = 0.5, extra = {}) {
  return {
    mentionId,
    begin,
    end,
    confidence,
    activeConfidence: confidence,
    belowThreshold: false,
    groupOff: false,
    listRank: 0,
    documentOrder: 0,
    negated: false,
    conceptId: `c-${mentionId}`,
    conceptIds: [`c-${mentionId}`],
    ...extra,
  };
}

describe("flattenMentionRanges", () => {
  test("splits at every boundary and every segment carries all covering mentions", () => {
    const text = "0123456789";
    const segments = flattenMentionRanges(text, [rec("a", 1, 6), rec("b", 4, 9), rec("c", 4, 6)]);
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
    const mentionSegments = segments.filter((segment) => segment.type === "mention");
    expect(mentionSegments.map((segment) => [segment.begin, segment.end])).toEqual([
      [1, 4],
      [4, 6],
      [6, 9],
    ]);
    expect(mentionSegments[1].mentions.map((mention) => mention.mentionId).sort()).toEqual(["a", "b", "c"]);
  });

  test("top mention: coloured, then higher active confidence, then later concept, then later mention", () => {
    const top = (...records) => flattenMentionRanges("abcdefghij", records)[0].mention.mentionId;
    const off = rec("off", 0, 10, 0.99, { groupOff: true });
    const low = rec("low", 0, 10, 0.9, { belowThreshold: true });
    expect(top(off, low, rec("on", 0, 10, 0.1))).toBe("on");
    expect(top(off, low)).toBe("low");
    expect(top(rec("a", 0, 10, 0.7, { listRank: 9 }), rec("b", 0, 10, 0.8))).toBe("b");
    expect(top(rec("a", 0, 10, 0.7, { listRank: 2 }), rec("b", 0, 10, 0.7, { listRank: 1 }))).toBe("a");
    expect(top(rec("a", 0, 10, 0.7, { documentOrder: 3 }), rec("b", 0, 10, 0.7))).toBe("a");
  });

  test("is fast on a long document with many overlapping mentions", () => {
    const text = "x".repeat(400000);
    const records = [];
    for (let index = 0; index < 20000; index += 1) {
      records.push(rec(`m${index}`, index * 20, index * 20 + 30));
    }
    const started = Date.now();
    const segments = flattenMentionRanges(text, records);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
  });
});

describe("fixture patient", () => {
  const patient = loadTestPatient(PATIENT_ID);
  const note = documentNamed(patient, "fake_patient1_doc10_NOTE");

  test("all 828 mentions are represented and every document's text is preserved", () => {
    expect(patient.documents).toHaveLength(10);
    let total = 0;
    patient.documents.forEach((document) => {
      const model = buildMentionHighlightModel({ document, concepts: patient.concepts, minConfidence: 0 });
      expect(model.segments.map((segment) => segment.text).join("")).toBe(document.text);
      const represented = new Set();
      model.segments.forEach((segment) => {
        (segment.mentions || []).forEach((mention) => represented.add(mention.mentionId));
      });
      const valid = document.mentions.filter((mention) => mention.end > mention.begin);
      valid.forEach((mention) => expect(represented.has(mention.id)).toBe(true));
      total += represented.size;
    });
    expect(total).toBe(828);
  });

  test("a switched-off group stays in the text, greyed; an enabled mention wins an overlap", () => {
    const document = note;
    const concepts = patient.concepts;
    const all = buildMentionHighlightModel({ document, concepts });
    const mentionSegments = (model) => model.segments.filter((segment) => segment.type === "mention");
    expect(mentionSegments(all).some((segment) => segment.isGreyed)).toBe(false);

    const allOff = buildMentionHighlightModel({
      document,
      concepts,
      disabledGroups: Object.keys(all.groupColorByName),
    });
    expect(mentionSegments(allOff)).toHaveLength(mentionSegments(all).length);
    expect(mentionSegments(allOff).every((segment) => segment.isGreyed)).toBe(true);

    const sideOff = buildMentionHighlightModel({ document, concepts, disabledGroups: ["Side"] });
    mentionSegments(sideOff).forEach((segment) => {
      const hasEnabledMention = segment.mentions.some((mention) => mention.group !== "Side");
      expect(segment.isGreyed).toBe(!hasEnabledMention);
    });
  });

  test("concepts are listed by family, alphabetically, and in data order inside a family", () => {
    const rows = buildConceptRows(note, patient.concepts);
    const order = patient.concepts.map((concept) => concept.id);
    const families = [...new Set(rows.map((row) => row.family))];
    expect(families).toEqual([
      "Anatomy",
      "Attribute",
      "Disorder",
      "Finding",
      "Intervention",
      "Severity",
    ]);
    families.forEach((family) => {
      const positions = rows
        .filter((row) => row.family === family)
        .map((row) => order.indexOf(row.conceptId));
      expect(positions).toEqual([...positions].sort((left, right) => left - right));
    });
  });

  test("a concept is negated when the concept itself is, whatever its mentions belong to", () => {
    const negated = (name) =>
      buildConceptRows(documentNamed(patient, name), patient.concepts)
        .filter((row) => row.negated)
        .map((row) => row.label);
    expect(negated("fake_patient1_doc10_NOTE")).toHaveLength(12);
    expect(negated("fake_patient1_doc10_NOTE")).toContain("Mass");
    expect(negated("fake_patient1_doc8_SP")).toContain("Lymph Node");
    expect(negated("fake_patient1_doc9_SP")).toContain("Lymph Node");
  });

  test("the By Concept histogram counts every concept of the note", () => {
    const document = note;
    const { mentionRecords, conceptRows } = buildMentionHighlightModel({
      document,
      concepts: patient.concepts,
    });
    const total = buildConfidenceHistogram({ mentionRecords, conceptRows })
      .flatMap((bucket) => Object.values(bucket.byConcept))
      .reduce((sum, count) => sum + count, 0);
    expect(conceptRows).toHaveLength(62);
    expect(total).toBe(62);
  });

  test("selection does not filter", () => {
    const document = note;
    const all = buildMentionHighlightModel({ document, concepts: patient.concepts });
    const selected = buildMentionHighlightModel({
      document,
      concepts: patient.concepts,
      selectedConceptIds: [all.mentionRecords[0].conceptId],
    });
    expect(selected.segments.filter((segment) => segment.type === "mention").length).toBe(
      all.segments.filter((segment) => segment.type === "mention").length
    );
    expect(selected.firstSelectedSegmentIndex).toBeGreaterThanOrEqual(0);
    expect(all.firstSelectedSegmentIndex).toBe(-1);
  });
});

describe("concept confidence", () => {
  const document = {
    text: "aaaa bbbb",
    mentions: [
      { id: "m1", begin: 0, end: 4, confidence: 90 },
      { id: "m2", begin: 5, end: 9, confidence: 0.4 },
    ],
  };

  test("concept.confidence is normalised from 0-100 or 0-1, with a highest-mention fallback", () => {
    const rows = buildConceptRows(document, [
      { id: "c1", dpheGroup: "Finding", mentionIds: ["m1", "m1", "x"], confidence: 70 },
      { id: "c2", dpheGroup: "Finding", mentionIds: ["m2"], confidence: 0.25 },
      { id: "c3", dpheGroup: "Finding", mentionIds: ["m1", "m2"] },
    ]);
    const byId = Object.fromEntries(rows.map((row) => [row.conceptId, row]));
    expect(byId.c1.conceptConfidencePercent).toBe(70);
    expect(byId.c1.mentionCount).toBe(1);
    expect(byId.c1.patientMentionCount).toBe(2);
    expect(byId.c2.conceptConfidencePercent).toBe(25);
    expect(byId.c3.conceptConfidencePercent).toBe(90);
  });

  test("the histogram's By Concept mode uses the concept confidence", () => {
    const histogram = buildConfidenceHistogram({
      mentionRecords: [
        { mentionId: "m1", conceptId: "c1", group: "Finding", confidence: 0.95, conceptConfidence: 0.15 },
        { mentionId: "m2", conceptId: "c1", group: "Finding", confidence: 0.5, conceptConfidence: 0.15 },
      ],
      conceptRows: [{ conceptId: "c1", group: "Finding", conceptConfidence: 0.15 }],
    });
    expect(histogram[1].byConcept.Finding).toBe(1);
    expect(histogram[9].byConcept.Finding).toBe(0);
  });

  test("By Concept greying uses concept confidence, By Mention the mention's", () => {
    const concepts = [{ id: "c1", dpheGroup: "Finding", mentionIds: ["m1", "m2"], confidence: 20 }];
    const greyed = (confidenceMode) =>
      buildMentionHighlightModel({ document, concepts, minConfidence: 0.5, confidenceMode })
        .segments.filter((segment) => segment.isGreyed).length;
    expect(greyed("byMention")).toBe(1);
    expect(greyed("byConcept")).toBe(2);
  });

  test("an overlap takes the concept with the highest confidence in the active mode", () => {
    const overlap = {
      text: "aaaa",
      mentions: [
        { id: "m1", begin: 0, end: 4, confidence: 90 },
        { id: "m2", begin: 0, end: 4, confidence: 40 },
      ],
    };
    const concepts = [
      { id: "c1", dpheGroup: "Side", mentionIds: ["m1"], confidence: 30 },
      { id: "c2", dpheGroup: "Mass", mentionIds: ["m2"], confidence: 80 },
    ];
    const top = (confidenceMode) =>
      buildMentionHighlightModel({ document: overlap, concepts, confidenceMode }).segments[0];
    expect(top("byMention").mention.conceptId).toBe("c1");
    expect(top("byConcept").mention.conceptId).toBe("c2");
    expect(top("byConcept").mentions).toHaveLength(2);
  });

  test("a mention of two concepts follows the one whose group is on", () => {
    const shared = { text: "aaaa", mentions: [{ id: "m1", begin: 0, end: 4, confidence: 50 }] };
    const concepts = [
      { id: "c1", dpheGroup: "Side", mentionIds: ["m1"], confidence: 90 },
      { id: "c2", dpheGroup: "Mass", mentionIds: ["m1"], confidence: 70 },
    ];
    const segment = (options) =>
      buildMentionHighlightModel({ document: shared, concepts, confidenceMode: "byConcept", ...options })
        .segments[0];
    expect(segment({}).mention.conceptId).toBe("c1");
    expect(segment({ disabledGroups: ["Side"] }).mention.conceptId).toBe("c2");
    expect(segment({ disabledGroups: ["Side"] }).isGreyed).toBe(false);
    expect(segment({ disabledGroups: ["Side"], minConfidence: 0.8 }).isGreyed).toBe(true);
    expect(segment({ disabledGroups: ["Side", "Mass"] }).isGreyed).toBe(true);
  });
});
