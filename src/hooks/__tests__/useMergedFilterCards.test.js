/* eslint-disable testing-library/no-unnecessary-act */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useMergedFilterCards } from "../useMergedFilterCards";
import { fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

jest.mock("../../clients/deepphe-data-api", () => ({ fetchDeepPheFilterCountBatch: jest.fn() }));

const loaded = (summaryByClass) => ({
  classes: Object.keys(summaryByClass),
  summaryByClass,
  errorsByClass: {},
  isLoading: false,
  errorMessage: "",
});
const contents = {
  omopData: loaded({ RACE: [{ value: "White", count: 5 }] }),
  attributeData: loaded({ Course: [{ value: "Remission", count: 2 }] }),
  conceptData: loaded({ "Clinical Course of Disease": [{ value: "Remission", count: 3 }] }),
};

let results;
function Probe(props) {
  // The loaders hand over a new object on every render.
  results.push(
    useMergedFilterCards({
      omopData: { ...props.omopData },
      attributeData: { ...props.attributeData },
      conceptData: { ...props.conceptData },
    })
  );
  return null;
}
async function run(props = contents) {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe {...props} />));
  await act(async () => root.render(<Probe {...props} />));
  act(() => root.unmount());
  return results[results.length - 1];
}

describe("useMergedFilterCards", () => {
  let warn;
  beforeEach(() => {
    results = [];
    fetchDeepPheFilterCountBatch.mockReset();
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it("reports the concepts as loading until the combined counts are in, then one card", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: 4 }]);
    const last = await run();
    expect(results[0].conceptData.isLoading).toBe(true);
    expect(last.conceptData.isLoading).toBe(false);
    expect(last.conceptData.summaryByClass["Clinical Course of Disease"]).toEqual([{ value: "Remission", count: 4 }]);
    expect(last.attributeData.classes).toEqual([]);
    expect(Object.keys(last.mergedSourcesByCardKey)).toEqual(["concepts:Clinical Course of Disease"]);
    expect(fetchDeepPheFilterCountBatch).toHaveBeenCalledTimes(1);
  });

  it("keeps its results the same between renders", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: 4 }]);
    const last = await run();
    const previous = results[results.length - 2];
    expect(last.conceptData.summaryByClass).toBe(previous.conceptData.summaryByClass);
    expect(last.mergedSourcesByCardKey).toBe(previous.mergedSourcesByCardKey);
  });

  it.each([
    ["the API cannot count over two classes", () => Promise.reject(new Error("filters[0].type must be one of"))],
    ["a count failed", () => Promise.resolve([{ error: "Query failed", count: 0, patient_ids: [] }])],
    ["a count is missing", () => Promise.resolve([{}])],
  ])("keeps the cards separate when %s", async (_reason, answer) => {
    fetchDeepPheFilterCountBatch.mockImplementation(answer);
    const last = await run();
    expect(last.conceptData.isLoading).toBe(false);
    expect(last.conceptData.summaryByClass).toEqual(contents.conceptData.summaryByClass);
    expect(last.attributeData.summaryByClass).toEqual(contents.attributeData.summaryByClass);
    expect(last.mergedSourcesByCardKey).toEqual({});
  });

  it("asks nothing when there is nothing to combine", async () => {
    const last = await run({ ...contents, attributeData: loaded({}) });
    expect(fetchDeepPheFilterCountBatch).not.toHaveBeenCalled();
    expect(last.conceptData.isLoading).toBe(false);
  });
});
