/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientViewPresentationProvider from "../PatientViewPresentationProvider";
import PatientViewPresentationToggle from "../PatientViewPresentationToggle";
import usePatientViewPresentation from "../../../hooks/usePatientViewPresentation";
import {
  DEFAULT_PATIENT_VIEW_PRESENTATION,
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

  it("opens on the Default view and offers only Default and Compact", () => {
    const seen = { current: null };
    const { container, unmount } = renderRoot(
      <PatientViewPresentationProvider>
        <PatientViewPresentationToggle />
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );

    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);
    expect(seen.current.isImproved).toBe(true);
    const radios = container.querySelectorAll('input[type="radio"]');
    expect(radios).toHaveLength(2);
    expect(container.querySelector('[data-testid="patient-view-presentation-improved"]').checked).toBe(
      true
    );
    expect(container.querySelector('[data-testid="patient-view-presentation-alpha"]')).toBeNull();

    unmount();
  });

  it("treats Beta as Improved plus a different cancer table", () => {
    const seen = { current: null };
    const { container, unmount } = renderRoot(
      <PatientViewPresentationProvider>
        <PatientViewPresentationToggle />
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );

    act(() => {
      container.querySelector('[data-testid="patient-view-presentation-beta"]').click();
    });

    expect(seen.current.presentation).toBe("beta");
    expect(seen.current.isBeta).toBe(true);
    // Everything Improved changes applies to Beta too.
    expect(seen.current.isImproved).toBe(true);
    expect(seen.current.isAlpha).toBe(false);
    expect(localStorage.getItem(PATIENT_VIEW_PRESENTATION_STORAGE_KEY)).toBe("beta");

    act(() => {
      container.querySelector('[data-testid="patient-view-presentation-improved"]').click();
    });
    expect(seen.current.isBeta).toBe(false);
    expect(seen.current.isImproved).toBe(true);

    unmount();
  });

  it("remembers the choice for the next visit, and ignores a retired or bad stored value", () => {
    localStorage.setItem(PATIENT_VIEW_PRESENTATION_STORAGE_KEY, "beta");
    const seen = { current: null };
    const { unmount: unmountFirst } = renderRoot(
      <PatientViewPresentationProvider>
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );
    expect(seen.current.isBeta).toBe(true);
    unmountFirst();

    // Alpha is no longer offered; a visitor who had chosen it gets the default.
    localStorage.setItem(PATIENT_VIEW_PRESENTATION_STORAGE_KEY, "alpha");
    const { unmount: unmountRetired } = renderRoot(
      <PatientViewPresentationProvider>
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );
    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);
    expect(seen.current.isAlpha).toBe(false);
    unmountRetired();

    localStorage.setItem(PATIENT_VIEW_PRESENTATION_STORAGE_KEY, "nonsense");
    const { unmount: unmountSecond } = renderRoot(
      <PatientViewPresentationProvider>
        <Probe seen={seen} />
      </PatientViewPresentationProvider>
    );
    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);
    unmountSecond();
  });

  it("reports the default for a panel rendered without a provider", () => {
    const seen = { current: null };
    const { unmount } = renderRoot(<Probe seen={seen} />);

    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);
    // Writes are ignored rather than throwing.
    act(() => seen.current.setPresentation("alpha"));
    expect(seen.current.presentation).toBe(DEFAULT_PATIENT_VIEW_PRESENTATION);

    unmount();
  });

  it("is announced as a labelled radio group", () => {
    const { container, unmount } = renderRoot(
      <PatientViewPresentationProvider>
        <PatientViewPresentationToggle />
      </PatientViewPresentationProvider>
    );

    const group = container.querySelector('[role="radiogroup"]');
    expect(group).not.toBeNull();
    const label = container.querySelector(`#${group.getAttribute("aria-labelledby")}`);
    expect(label.textContent).toBe("View");
    expect(container.textContent).toBe("ViewDefaultCompact");

    unmount();
  });
});
