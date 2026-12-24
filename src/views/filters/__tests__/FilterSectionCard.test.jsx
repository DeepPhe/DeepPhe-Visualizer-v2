/* eslint-disable testing-library/no-unnecessary-act */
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
    expect([...button.firstElementChild.children].map((part) => part.textContent)).toEqual(["Grade", " (Tumor)"]);
    card.unmount();
  });
});

describe("FilterSectionCard kind", () => {
  const getButton = () => document.querySelector(".filter-card-open-button");
  const getDescription = () =>
    document.getElementById(getButton().getAttribute("aria-describedby") || "")?.textContent;

  it("tells screen readers whether the card shows attributes, concepts or both", () => {
    [
      [{ classNameKey: "Grade@tumor", filterType: "attributes" }, "Attribute: "],
      [{ classNameKey: "Neoplasm", filterType: "concepts" }, "Concept (C): "],
      [{ classNameKey: "Test Results", filterType: "concepts", combinesSources: true }, "Attribute and concept: "],
    ].forEach(([props, start]) => {
      const view = render(<FilterSectionCard classDisplayName="Name" {...props} />);
      expect(getDescription().startsWith(start)).toBe(true);
      view.unmount();
    });
  });

  it("has no explanation on a card from the OMOP record", () => {
    const view = render(<FilterSectionCard classNameKey="RACE" classDisplayName="Race" filterType="omop" />);
    expect(getButton().hasAttribute("aria-describedby")).toBe(false);
    expect(getButton().querySelector('[title="Race"]')).not.toBeNull();
    view.unmount();
  });

  it("shows the full name and the explanation on hover, and Escape closes it", () => {
    jest.useFakeTimers();
    const view = render(
      <FilterSectionCard classNameKey="Grade@tumor" classDisplayName="Grade (Tumor)" filterType="attributes" />
    );
    act(() => {
      getButton().dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      jest.advanceTimersByTime(1000);
    });
    expect(document.querySelector('[role="tooltip"]').textContent).toBe(
      "Grade (Tumor)Attribute: a value DeepPhe gave to one of a patient's tumors."
    );
    // The button keeps its own name and description while the tooltip is open.
    expect(getButton().getAttribute("aria-label")).toBe("Grade (Tumor) Details, open filter");
    expect(getDescription()).toBe("Attribute: a value DeepPhe gave to one of a patient's tumors.");
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    act(() => jest.advanceTimersByTime(1000));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    view.unmount();
    jest.useRealTimers();
  });
});
