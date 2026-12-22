import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FilterSectionCard from "../FilterSectionCard";

function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("FilterSectionCard concept marker", () => {
  it("puts a C on concept filter cards only", () => {
    const concept = render(
      <FilterSectionCard classNameKey="Tissue" classDisplayName="Tissue" filterType="concepts" />
    );
    expect(concept.container.querySelector("[data-testid='concept-marker']").textContent).toBe("C");
    expect(
      concept.container.querySelector('button[aria-label="Tissue Details, open concept filter"]')
    ).not.toBeNull();
    concept.unmount();

    const attribute = render(
      <FilterSectionCard classNameKey="Quadrant" classDisplayName="Quadrant" filterType="attributes" />
    );
    expect(attribute.container.querySelector("[data-testid='concept-marker']")).toBeNull();
    expect(attribute.container.querySelector('button[aria-label="Quadrant Details, open filter"]')).not.toBeNull();
    attribute.unmount();
  });
});
