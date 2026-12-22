/* eslint-disable testing-library/no-unnecessary-act */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { usePatientsWithValueByCard } from "../usePatientsWithValueByCard";
import { fetchDeepPheFilterCountBatch } from "../../clients/deepphe-data-api";

jest.mock("../../clients/deepphe-data-api", () => ({ fetchDeepPheFilterCountBatch: jest.fn() }));

const card = (name, instances = ["x", "y"]) => ({
  cardKey: `attributes:${name}`,
  filter: { type: "attributes", class: name, instances },
});
const askedClasses = () =>
  fetchDeepPheFilterCountBatch.mock.calls.map(([queries]) => queries.map((query) => query.filters[0].class));

function renderHook(cards, isEnabled = true) {
  const result = { current: null };
  function Harness({ cards: harnessCards, isEnabled: harnessEnabled }) {
    result.current = usePatientsWithValueByCard(harnessCards, harnessEnabled);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (nextCards, nextEnabled = true) =>
    act(async () => {
      root.render(<Harness cards={nextCards} isEnabled={nextEnabled} />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  return { result, render, start: () => render(cards, isEnabled), unmount: () => act(() => root.unmount()) };
}

describe("usePatientsWithValueByCard", () => {
  beforeEach(() => {
    fetchDeepPheFilterCountBatch.mockReset();
    fetchDeepPheFilterCountBatch.mockImplementation(async (queries) => queries.map(() => ({ count: 7 })));
  });

  it("waits until it is enabled", async () => {
    const { result, render, start, unmount } = renderHook([card("Grade")], false);
    await start();
    expect(fetchDeepPheFilterCountBatch).not.toHaveBeenCalled();
    expect(result.current).toEqual({});
    await render([card("Grade")]);
    expect(result.current).toEqual({ "attributes:Grade": 7 });
    unmount();
  });

  it("asks only about cards it has no answer for, and keeps the answers it has", async () => {
    const { result, render, start, unmount } = renderHook([card("Grade")]);
    await start();
    await render([card("Grade")]);
    expect(askedClasses()).toEqual([["Grade"]]);

    await render([card("Grade"), card("Neoplasm")]);
    expect(askedClasses()).toEqual([["Grade"], ["Neoplasm"]]);
    expect(result.current).toEqual({ "attributes:Grade": 7, "attributes:Neoplasm": 7 });

    // Folded and opened again.
    await render([card("Grade")]);
    expect(result.current).toEqual({ "attributes:Grade": 7 });
    await render([card("Grade"), card("Neoplasm")]);
    expect(askedClasses()).toHaveLength(2);
    unmount();
  });

  it("asks again when a card's values change, and does not show the old answer for them", async () => {
    const { result, render, start, unmount } = renderHook([card("Age", ["50s"])]);
    await start();
    fetchDeepPheFilterCountBatch.mockReturnValue(new Promise(() => {}));
    await render([card("Age", ["50-59"])]);
    expect(fetchDeepPheFilterCountBatch).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual({});
    unmount();
  });

  it("returns nothing after a failure and tries again with the next change", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    fetchDeepPheFilterCountBatch.mockRejectedValueOnce(new Error("offline"));
    const { result, render, start, unmount } = renderHook([card("Grade")]);
    await start();
    expect(result.current).toEqual({});
    expect(warn).toHaveBeenCalledTimes(1);
    await render([card("Grade"), card("Stage")]);
    expect(askedClasses()[1]).toEqual(["Grade", "Stage"]);
    expect(result.current).toEqual({ "attributes:Grade": 7, "attributes:Stage": 7 });
    warn.mockRestore();
    unmount();
  });
});
