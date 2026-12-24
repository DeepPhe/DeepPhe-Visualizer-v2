/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import HorizontalBarFilter from "../HorizontalBarFilter";

const EXPLANATION = "DeepPhe found no value for this in the patient's documents.";
const DATA = [
  { label: "none", displayLabel: "Not documented", value: 400, isNotDocumented: true, explanation: EXPLANATION },
  { label: "Left", displayLabel: "Left", value: 60 },
  { label: "Right", displayLabel: "Right", value: 40 },
];

function renderFilter(props = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onSelectionChange = jest.fn();
  act(() =>
    root.render(
      <HorizontalBarFilter
        title="Laterality"
        data={DATA}
        selectedValues={[]}
        onSelectionChange={onSelectionChange}
        patientCount={500}
        {...props}
      />
    )
  );
  const query = (selector) => container.querySelector(selector);
  return {
    container,
    query,
    row: query(".is-not-documented"),
    overlay: query('.horizontal-bar-filter-row-overlay[data-row-label="none"]'),
    onSelectionChange,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("the Not documented row of HorizontalBarFilter", () => {
  it("is the last row, under a line, and named without calling it a value", () => {
    const { container, row, overlay, unmount } = renderFilter({ defaultSortMode: "value-desc" });
    const rows = [...container.querySelectorAll(".horizontal-bar-filter-row")];
    expect(rows[rows.length - 1]).toBe(row);
    expect(row.querySelector(".horizontal-bar-filter-row-separator")).not.toBeNull();
    expect(row.querySelector(".horizontal-bar-filter-row-label").textContent).toBe("Not documented");
    expect(overlay.getAttribute("aria-label")).toBe(
      "Not documented: 400 patients with no value documented. Not selected."
    );
    unmount();
  });

  it("is left out of the total and does not shorten the values' bars", () => {
    const { container, query, row, unmount } = renderFilter();
    expect(query(".horizontal-bar-filter-total-count").textContent).toBe("100");
    expect(container.textContent).toContain("Some patients have none");
    expect(row.querySelector(".horizontal-bar-filter-row-bar")).toBeNull();
    const width = (selector, parent) => Number(parent.querySelector(selector).getAttribute("width"));
    const left = query('[data-row-label="Left"]').closest(".horizontal-bar-filter-row");
    expect(width(".horizontal-bar-filter-row-bar", left)).toBeCloseTo(
      width(".horizontal-bar-filter-row-bar-track", left),
      0
    );
    unmount();
  });

  it("has a bar when bars are shares of all patients", () => {
    const { row, unmount } = renderFilter({ barLengthMode: "absolute", barLengthTotal: 500 });
    expect(row.querySelector(".horizontal-bar-filter-row-bar")).not.toBeNull();
    unmount();
  });

  it("explains itself on keyboard focus and is selected with the keyboard", async () => {
    jest.useFakeTimers();
    const { overlay, onSelectionChange, unmount } = renderFilter();
    // jsdom does not count focus() as keyboard focus.
    overlay.matches = () => true;
    act(() => overlay.focus());
    await act(async () => jest.advanceTimersByTime(500));
    const tooltip = document.body.querySelector('[role="tooltip"]');
    expect(tooltip.textContent).toBe(`Not documented. ${EXPLANATION}`);
    expect(overlay.getAttribute("aria-describedby")).toBe(tooltip.id);
    act(() => {
      overlay.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onSelectionChange.mock.calls[0][0]).toEqual(["none"]);
    unmount();
    jest.useRealTimers();
  });
});
