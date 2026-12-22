import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import FilterSectionHeader from "../FilterSectionHeader";

function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(element);
  });
  return {
    container,
    rerender: (next) => act(() => root.render(next)),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

const click = (node) =>
  act(() => {
    node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

const baseProps = {
  sectionId: "staging",
  label: "Staging & Disease Extent",
  contentId: "filter-section-content-staging",
  isCollapsed: false,
  onToggle: jest.fn(),
  cardCount: 9,
  selectedCount: 0,
};

describe("FilterSectionHeader", () => {
  beforeEach(() => baseProps.onToggle.mockClear());

  it("renders the label as a button inside the h2 with aria-expanded and aria-controls", () => {
    const { container, unmount } = render(<FilterSectionHeader {...baseProps} />);
    const heading = container.querySelector("h2");
    expect(heading.textContent).toBe("Staging & Disease Extent");
    const button = heading.querySelector("button");
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe("filter-section-content-staging");
    unmount();
  });

  it("reports the toggle with the section id and its current state", () => {
    const { container, unmount } = render(<FilterSectionHeader {...baseProps} />);
    click(container.querySelector("h2 button"));
    expect(baseProps.onToggle).toHaveBeenCalledWith("staging", false);
    unmount();
  });

  it("shows the card count and the selected count when collapsed, and nothing extra when open", () => {
    const open = render(<FilterSectionHeader {...baseProps} selectedCount={3} />);
    expect(open.container.textContent).not.toMatch(/cards?/);
    open.unmount();

    const closed = render(<FilterSectionHeader {...baseProps} isCollapsed selectedCount={3} />);
    const button = closed.container.querySelector("h2 button");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const summary = closed.container.querySelector(`#${button.getAttribute("aria-describedby")}`);
    expect(summary.textContent).toBe("9 cards, 3 selected");
    closed.rerender(<FilterSectionHeader {...baseProps} isCollapsed cardCount={1} selectedCount={0} />);
    expect(closed.container.querySelector(`#filter-section-summary-staging`).textContent).toBe("1 card");
    closed.unmount();
  });
});
