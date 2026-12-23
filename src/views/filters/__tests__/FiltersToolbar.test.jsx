/* eslint-disable testing-library/no-unnecessary-act */
/* eslint-disable testing-library/no-container */
/* eslint-disable testing-library/no-node-access */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import FiltersToolbar from "../FiltersToolbar";
import { UNIT_OF_ANALYSIS_DESCRIPTION } from "../../../constants/uiExplanations";

function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<MemoryRouter>{element}</MemoryRouter>);
  });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("FiltersToolbar patient count", () => {
  it.each([
    ["no filter", { hasActiveFilters: false }, "All 500 patients", 0],
    ["filters", { hasActiveFilters: true }, "24 selected of 500 patients", 2],
    ["a count under way", { hasActiveFilters: true, isSelectedCountLoading: true }, "Counting… of 500 patients", 2],
  ])("is the key to the rows' counts and bars, with %s", (_name, props, expected, swatches) => {
    const { container, unmount } = render(
      <FiltersToolbar totalPatientCount={500} selectedPatientCount={24} {...props} />
    );
    const readout = container.querySelector('[data-testid="patient-count-readout"]');
    expect(readout.textContent).toBe(expected);
    expect(readout.querySelectorAll('[data-testid^="count-key-"]').length).toBe(swatches);
    unmount();
  });
});

describe("FiltersToolbar unit of analysis label", () => {
  [
    ["without active filters", { hasActiveFilters: false, totalPatientCount: 500, selectedPatientCount: 500 }],
    ["with active filters", { hasActiveFilters: true, totalPatientCount: 500, selectedPatientCount: 24 }],
    ["before the total is known", { hasActiveFilters: false, totalPatientCount: null }],
  ].forEach(([name, props]) => {
    it(`shows the exact label ${name}`, () => {
      const { container, unmount } = render(<FiltersToolbar {...props} />);
      const label = container.querySelector('[data-testid="unit-of-analysis-label"]');
      expect(label).not.toBeNull();
      expect(label.textContent).toBe("Unit of analysis: Patient");
      unmount();
    });
  });

  it("is focusable, described by the explanation, and keeps its visible words as its name", () => {
    const { container, unmount } = render(<FiltersToolbar hasActiveFilters totalPatientCount={500} selectedPatientCount={24} />);
    const label = container.querySelector('[data-testid="unit-of-analysis-label"]');
    expect(label.getAttribute("tabindex")).toBe("0");
    expect(label.hasAttribute("aria-label")).toBe(false);
    const description = container.ownerDocument.getElementById(label.getAttribute("aria-describedby"));
    expect(description).not.toBeNull();
    expect(description.textContent).toBe(UNIT_OF_ANALYSIS_DESCRIPTION);
    expect(description.textContent).toBe(
      "Each patient is counted once per filter value, however many times the value appears in their records."
    );
    unmount();
  });

  it("puts the patient count in the status region as text, in the same element as it changes", () => {
    const props = { hasActiveFilters: true, totalPatientCount: 500 };
    const { container, unmount } = render(<FiltersToolbar {...props} selectedPatientCount={24} />);
    const status = container.querySelector('[data-testid="patient-count-status"]');
    expect(status.getAttribute("role")).toBe("status");
    expect(status.textContent).toMatch(/24.*500/);
    unmount();
  });

  it("does not link to the standalone Patient View", () => {
    const { container, unmount } = render(<FiltersToolbar hasActiveFilters={false} totalPatientCount={500} />);
    expect(container.querySelector('a[href="/patient"]')).toBeNull();
    unmount();
  });

  it("sits outside the live patient-count status region", () => {
    const { container, unmount } = render(<FiltersToolbar hasActiveFilters totalPatientCount={500} selectedPatientCount={24} />);
    const label = container.querySelector('[data-testid="unit-of-analysis-label"]');
    const description = container.querySelector("#unit-of-analysis-description");
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(label.closest('[role="status"]')).toBeNull();
    expect(description.closest('[role="status"]')).toBeNull();
    expect(container.querySelector('[role="status"]').textContent).not.toContain("Unit of analysis");
    unmount();
  });
});

describe("FiltersToolbar bar length toggle", () => {
  ["scaled", "absolute"].forEach((mode) => {
    it(`has a stable name, reports its state and calls its handler in ${mode} mode`, () => {
      const onToggle = jest.fn();
      const { container, unmount } = render(
        <FiltersToolbar barLengthMode={mode} onToggleBarLengthMode={onToggle} />
      );
      const button = container.querySelector('button[aria-label="Absolute bar lengths"]');
      expect(button).not.toBeNull();
      expect(button.getAttribute("aria-pressed")).toBe(String(mode === "absolute"));
      act(() => {
        button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onToggle).toHaveBeenCalledTimes(1);
      unmount();
    });
  });
});
