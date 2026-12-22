/* eslint-disable testing-library/no-unnecessary-act */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import PatientDemographicsPanel from "../PatientDemographicsPanel";

describe("PatientDemographicsPanel", () => {
  it("titles the demographics with a section heading", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => {
      root.render(<PatientDemographicsPanel entries={[{ label: "Age at Dx", value: "50" }]} />);
    });

    expect(container.querySelector("h2").textContent).toBe("Demographics");
    expect(container.querySelector("[data-testid='patient-overview-strip']").textContent).toBe("Age at Dx50");
    act(() => root.unmount());
  });
});
