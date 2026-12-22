import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import FilterConceptGroupToggle from "../FilterConceptGroupToggle";

const baseProps = {
  groupId: "staging#concepts",
  contentId: "filter-section-concepts-staging",
  cardNames: ["Disease or Disorder", "Neoplasm"],
  isCollapsed: true,
  onToggle: jest.fn(),
};

function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {
    button: container.querySelector("button"),
    rerender: (next) => act(() => root.render(next)),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("FilterConceptGroupToggle", () => {
  it("names the cards it holds and how many values are selected in them", () => {
    const { button, rerender, unmount } = render(<FilterConceptGroupToggle {...baseProps} />);
    expect(button.textContent.trim()).toBe("More cards: Disease or Disorder, Neoplasm");
    rerender(<FilterConceptGroupToggle {...baseProps} selectedCount={2} />);
    expect(button.textContent).toBe("More cards: Disease or Disorder, Neoplasm 2 selected");
    unmount();
  });

  it("says whether it is open, and points at its cards only while they are there", () => {
    const { button, rerender, unmount } = render(<FilterConceptGroupToggle {...baseProps} />);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.hasAttribute("aria-controls")).toBe(false);
    act(() => button.click());
    expect(baseProps.onToggle).toHaveBeenLastCalledWith("staging#concepts", true);

    rerender(<FilterConceptGroupToggle {...baseProps} isCollapsed={false} />);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe("filter-section-concepts-staging");
    act(() => button.click());
    expect(baseProps.onToggle).toHaveBeenLastCalledWith("staging#concepts", false);
    unmount();
  });
});
