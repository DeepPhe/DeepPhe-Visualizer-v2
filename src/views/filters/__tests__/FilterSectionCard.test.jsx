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

describe("FilterSectionCard level", () => {
  it("names the level in the card's title and button, apart from the part that can be cut off", () => {
    const card = render(
      <FilterSectionCard
        classNameKey="Grade@tumor"
        classDisplayName="Grade (Tumor)"
        filterType="attributes"
      />
    );
    const button = card.container.querySelector('button[aria-label="Grade (Tumor) Details, open filter"]');
    expect(button).not.toBeNull();
    const title = button.querySelector('[title="Grade (Tumor)"]');
    expect([...title.children].map((part) => part.textContent)).toEqual(["Grade", " (Tumor)"]);
    card.unmount();
  });
});
