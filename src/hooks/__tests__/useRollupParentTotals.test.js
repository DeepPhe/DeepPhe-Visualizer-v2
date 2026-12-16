/* eslint-disable testing-library/no-unnecessary-act */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useRollupParentTotals } from "../useRollupParentTotals";
import { getRollupParentTotals } from "../../controllers/attributes";

jest.mock("../../controllers/attributes", () => ({
  getRollupParentTotals: jest.fn(),
}));

const rows = [
  { label: "T1StageFinding", value: 120 },
  { label: "PT1aStageFinding", value: 66 },
  { label: "T2StageFinding", value: 40 },
];

function renderHook(initialProps) {
  const result = { current: null };
  function Harness({ chartDataByClass, classNames }) {
    result.current = useRollupParentTotals(chartDataByClass, classNames);
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  const render = (props) => act(() => root.render(React.createElement(Harness, props)));
  render(initialProps);
  return { result, rerender: render, unmount: () => act(() => root.unmount()) };
}

const flush = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

describe("useRollupParentTotals", () => {
  beforeEach(() => {
    getRollupParentTotals.mockReset();
  });

  it("asks for the multi-child parents once and returns their totals", async () => {
    getRollupParentTotals.mockResolvedValue({ "T Stage": { T1: 185 } });
    const { result, rerender, unmount } = renderHook({
      chartDataByClass: { "T Stage": rows },
      classNames: ["T Stage"],
    });

    expect(result.current).toEqual({});
    await flush();
    expect(result.current).toEqual({ "T Stage": { T1: 185 } });
    expect(getRollupParentTotals).toHaveBeenCalledWith([
      { className: "T Stage", parentKey: "T1", instances: expect.arrayContaining(["T1StageFinding", "PT1aStageFinding"]) },
    ]);

    // Same rows under a new identity: no second request.
    rerender({ chartDataByClass: { "T Stage": [...rows] }, classNames: ["T Stage"] });
    await flush();
    expect(getRollupParentTotals).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({ "T Stage": { T1: 185 } });
    unmount();
  });

  it("returns no totals when the request fails, so the chart keeps its estimate", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    getRollupParentTotals.mockRejectedValue(new Error("offline"));
    const { result, unmount } = renderHook({ chartDataByClass: { "T Stage": rows }, classNames: ["T Stage"] });

    await flush();
    expect(result.current).toEqual({});
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    unmount();
  });
});
