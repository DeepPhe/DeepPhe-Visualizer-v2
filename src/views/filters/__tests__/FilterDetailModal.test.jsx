/* eslint-disable testing-library/no-unnecessary-act */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FilterDetailModal from "../FilterDetailModal";

function renderDialog(detail, props = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() =>
    root.render(
      <FilterDetailModal
        open
        onClose={() => {}}
        activeFilterDetail={{ classDisplayName: "Name", chartData: [], ...detail }}
        searchQuery=""
        chartData={[]}
        sortDimension="count"
        sortDirection="desc"
        onSearchQueryChange={() => {}}
        onSortDimensionChange={() => {}}
        onSortDirectionToggle={() => {}}
        {...props}
      />
    )
  );
  const dialog = document.querySelector('[role="dialog"]');
  const describedBy = dialog.getAttribute("aria-describedby");
  return {
    explanation: describedBy ? document.getElementById(describedBy).textContent : null,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("FilterDetailModal", () => {
  it("says whether its values are attributes, concepts or both", () => {
    const cases = [
      [{ type: "attributes", className: "Grade@cancer" }, {}, /^Attribute: a value DeepPhe gave to a patient's cancer\.$/],
      [{ type: "concepts", className: "Neoplasm" }, {}, /^Concept \(C\): /],
      [{ type: "concepts", className: "Test Results" }, { combinesSources: true }, /^Attribute and concept: /],
    ];
    cases.forEach(([detail, props, expected]) => {
      const view = renderDialog(detail, props);
      expect(view.explanation).toMatch(expected);
      view.unmount();
    });
  });

  it("adds nothing for a card from the OMOP record", () => {
    const view = renderDialog({ type: "omop", className: "RACE" });
    expect(view.explanation).toBeNull();
    view.unmount();
  });
});
