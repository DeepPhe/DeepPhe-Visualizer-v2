import fs from "fs";
import path from "path";
import {
  buildConceptRows,
  buildConfidenceHistogram,
  buildMentionHighlightModel,
  flattenMentionRanges,
} from "../patientView/documentMentions";

const FIXTURE = path.resolve(__dirname, "../../../mock-api/fixtures/fake_patient1.json");

function rec(mentionId, begin, end, confidence = 0.5, extra = {}) {
  return {
    mentionId,
    begin,
    end,
    confidence,
    belowThreshold: false,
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
    expect(mentionSegments[0].endingMentions).toEqual([]);
    expect(mentionSegments[2].endingMentions.map((mention) => mention.mentionId)).toEqual(["b"]);
  });

  test("top mention: above threshold first, then higher confidence, then shorter span", () => {
    const text = "abcdefghij";
    const segments = flattenMentionRanges(text, [
      rec("grey", 0, 10, 0.99, { belowThreshold: true }),
      rec("long", 0, 10, 0.7),
      rec("short", 2, 5, 0.7),
      rec("high", 3, 4, 0.9),
    ]);
    const at = (position) =>
      segments.find((segment) => segment.begin <= position && segment.end > position).mention.mentionId;
    expect(at(0)).toBe("long");
    expect(at(2)).toBe("short");
    expect(at(3)).toBe("high");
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
  const patient = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));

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

  test("a switched-off group removes its mentions; selection does not filter", () => {
    const document = patient.documents[0];
    const all = buildMentionHighlightModel({ document, concepts: patient.concepts });
    const group = all.mentionRecords[0].group;
    const other = all.mentionRecords.find((record) => record.group !== group).group;
    const only = buildMentionHighlightModel({ document, concepts: patient.concepts, enabledGroups: [other] });
    const shown = new Set(
      only.segments.flatMap((segment) => (segment.mentions || []).map((mention) => mention.group))
    );
    expect([...shown]).toEqual([other]);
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
      conceptRows: [{ conceptId: "c1", group: "Finding" }],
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
});
