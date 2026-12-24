/* eslint-disable testing-library/no-unnecessary-act */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useNotDocumentedCounts } from "../useNotDocumentedCounts";
import { fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

jest.mock("../../clients/deepphe-data-api", () => ({ fetchDeepPheFilterCountBatch: jest.fn() }));

const loaded = (summaryByClass, extra) => ({ summaryByClass, isLoading: false, errorMessage: "", ...extra });
const contents = {
  omopData: loaded({ RACE: [{ value: "White", count: 5 }] }),
  attributeData: loaded({ Stage: [{ value: "StageII", count: 2 }] }),
  conceptData: loaded({}),
};
const NO_PLAN = [];

let results;
function Probe({ data }) {
  // The loaders hand over a new object on every render.
  const copies = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, { ...value }]));
  results.push(useNotDocumentedCounts(copies, NO_PLAN));
  return null;
}
async function run(data = contents) {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe data={data} />));
  await act(async () => root.render(<Probe data={data} />));
  act(() => root.unmount());
  return results[results.length - 1];
}

describe("useNotDocumentedCounts", () => {
  let warn;
  beforeEach(() => {
    results = [];
    fetchDeepPheFilterCountBatch.mockReset();
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it("asks once for all cards and is pending until the counts are in", async () => {
    fetchDeepPheFilterCountBatch.mockResolvedValue([{ count: 0 }, { count: 3 }]);
    const last = await run();
    expect(results[0]).toEqual({ countBySources: {}, isPending: true, hasFailed: false });
    expect(last).toEqual({ countBySources: { "omop:RACE": 0, "attributes:Stage": 3 }, isPending: false, hasFailed: false });
    expect(last.countBySources).toBe(results[results.length - 2].countBySources);
    expect(fetchDeepPheFilterCountBatch).toHaveBeenCalledTimes(1);
  });

  it("has no counts with an API that cannot count them, and stops waiting", async () => {
    fetchDeepPheFilterCountBatch.mockRejectedValue(
      Object.assign(new Error("filters[0].type must be one of"), { status: 400 })
    );
    expect(await run()).toEqual({ countBySources: {}, isPending: false, hasFailed: false });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the server fails", Object.assign(new Error("Internal error"), { status: 500 })],
    ["the network fails", new TypeError("Failed to fetch")],
  ])("says so when %s", async (_name, error) => {
    fetchDeepPheFilterCountBatch.mockRejectedValue(error);
    expect(await run()).toEqual({ countBySources: {}, isPending: false, hasFailed: true });
  });

  it("stops holding the page back when the answer is late, and still uses it", async () => {
    jest.useFakeTimers();
    let answer;
    fetchDeepPheFilterCountBatch.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Probe data={contents} />));
    expect(results[results.length - 1].isPending).toBe(true);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(results[results.length - 1]).toEqual({ countBySources: {}, isPending: false, hasFailed: false });
    await act(async () => answer([{ count: 0 }, { count: 3 }]));
    expect(results[results.length - 1].countBySources).toEqual({ "omop:RACE": 0, "attributes:Stage": 3 });
    act(() => root.unmount());
    jest.useRealTimers();
  });

  it("asks nothing while a list is loading or failed", async () => {
    await run({ ...contents, conceptData: loaded({}, { isLoading: true }) });
    const last = await run({ ...contents, conceptData: loaded({}, { errorMessage: "No concepts" }) });
    expect(fetchDeepPheFilterCountBatch).not.toHaveBeenCalled();
    expect(last.isPending).toBe(false);
  });
});
