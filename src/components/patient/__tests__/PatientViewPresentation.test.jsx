/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientViewPresentationProvider from "../PatientViewPresentationProvider";
import usePatientViewPresentation from "../../../hooks/usePatientViewPresentation";
import {
  DEFAULT_PATIENT_VIEW_PRESENTATION,
  PATIENT_VIEW_PRESENTATION,
  PATIENT_VIEW_PRESENTATION_OPTIONS,
  PATIENT_VIEW_PRESENTATION_STORAGE_KEY,
} from "../../../constants/patientViewPresentation";

function renderRoot(element) {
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

function Probe({ seen }) {
  const presentation = usePatientViewPresentation();
  // eslint-disable-next-line no-param-reassign
  seen.current = presentation;
  return <span data-testid="probe">{presentation.presentation}</span>;
}

describe("patient view presentation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("has one presentation, the compact one, and no switch for it", () => {
    expect(PATIENT_VIEW_PRESENTATION_OPTIONS).toHaveLength(1);
    expect(DEFAULT_PATIENT_VIEW_PRESENTATION).toBe(PATIENT_VIEW_PRESENTATION.BETA);

    const seen = { current: null };
    const { container, unmount } = renderRoot(
      <PatientViewPresentationProvider>
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );

    expect(seen.current.presentation).toBe("beta");
    expect(seen.current.isBeta).toBe(true);
    // Everything the improved family changes applies to it too.
    expect(seen.current.isImproved).toBe(true);
    expect(seen.current.isAlpha).toBe(false);
    expect(container.querySelector('input[type="radio"]')).toBeNull();
    expect(container.querySelector('[role="radiogroup"]')).toBeNull();

    unmount();
  });

  it("moves a visitor who had chosen the retired Default or Alpha view, or has a bad stored value, to Compact", () => {
    const seen = { current: null };
    ["improved", "alpha", "nonsense"].forEach((stored) => {
      localStorage.setItem(PATIENT_VIEW_PRESENTATION_STORAGE_KEY, stored);
      const { unmount } = renderRoot(
        <PatientViewPresentationProvider>
          <Probe seen={seen} />
        </PatientViewPresentationProvider>
      );
      expect(seen.current.presentation).toBe("beta");
      expect(seen.current.isBeta).toBe(true);
      expect(seen.current.isAlpha).toBe(false);
      unmount();
    });
  });

  it("reports Compact for a panel rendered without a provider", () => {
    const seen = { current: null };
    const { unmount } = renderRoot(<Probe seen={seen} />);

    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);
    expect(seen.current.isBeta).toBe(true);
    // Writes are ignored rather than throwing.
    act(() => seen.current.setPresentation("alpha"));
    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);

    unmount();
  });
});
