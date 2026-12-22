/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientOverviewStrip from "../PatientOverviewStrip";

function renderComponent(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(element);
  });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("PatientOverviewStrip", () => {
  it("shows each field's label over its value, in order", () => {
    const { container, unmount } = renderComponent(
      <PatientOverviewStrip
        entries={[
          { label: "Gender", value: "female" },
          { label: "Age at Dx", value: "50" },
          { label: "Race/Ethnicity", value: "white" },
        ]}
      />
    );

    try {
      const strip = container.querySelector("[data-testid='patient-overview-strip']");
      expect(strip).not.toBeNull();
      expect(strip.textContent).toBe("GenderfemaleAge at Dx50Race/Ethnicitywhite");
      // It draws no surface of its own: it sits inside a section header.
      expect(strip.children).toHaveLength(3);
    } finally {
      unmount();
    }
  });

  it("renders nothing without entries, so an empty strip leaves no gap in the header", () => {
    const { container, unmount } = renderComponent(<PatientOverviewStrip entries={[]} />);
    expect(container.querySelector("[data-testid='patient-overview-strip']")).toBeNull();
    unmount();
  });
});
