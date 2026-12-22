/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import PatientDrawer from "../PatientDrawer";

jest.mock("../../../components/EmbeddedPatientView", () => ({
  __esModule: true,
  default: () => <div>Patient view</div>,
}));

function renderDrawer(initialProps) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const show = (props) =>
    act(() =>
      root.render(
        <>
          <h1 id="filters-page-title" tabIndex={-1}>
            Page
          </h1>
          <PatientDrawer
            isExpanded
            cohortSize={2}
            panelId="panel"
            onOpenPatientTab={jest.fn()}
            onClosePatientTab={jest.fn()}
            setActiveDrawerTab={jest.fn()}
            setIsExpanded={jest.fn()}
            setIsMaximized={jest.fn()}
            {...props}
          />
        </>
      )
    );
  show(initialProps);
  return {
    show,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

const LIST = { isVisible: true, activeDrawerTab: 0, openPatientIds: [] };
const ONE_PATIENT = { isVisible: true, activeDrawerTab: 1, openPatientIds: ["P1"] };

describe("PatientDrawer keyboard focus", () => {
  it("moves to the new patient tab when the table with the focus is hidden", () => {
    const { show, unmount } = renderDrawer(LIST);
    act(() => document.querySelector("#drawer-tabpanel-0 input").focus());
    show(ONE_PATIENT);
    expect(document.activeElement.id).toBe("drawer-tab-1");
    unmount();
  });

  it("moves to Selected Patients when the patient tab with the focus closes", () => {
    const { show, unmount } = renderDrawer(ONE_PATIENT);
    act(() => document.getElementById("drawer-tab-1").focus());
    show(LIST);
    expect(document.activeElement.id).toBe("drawer-tab-0");
    unmount();
  });

  it("moves to the page heading when the drawer itself closes", () => {
    const { show, unmount } = renderDrawer(LIST);
    act(() => document.getElementById("drawer-tab-0").focus());
    show({ ...LIST, isVisible: false });
    expect(document.activeElement.id).toBe("filters-page-title");
    unmount();
  });

  it("leaves the focus alone when it was not lost", () => {
    const { show, unmount } = renderDrawer(LIST);
    const toggle = document.querySelector('[data-testid="patient-grid-drawer-minimize"]');
    act(() => toggle.focus());
    show(ONE_PATIENT);
    expect(document.activeElement).toBe(toggle);
    // The button always points at a body that is on the page.
    expect(document.getElementById(toggle.getAttribute("aria-controls"))).not.toBeNull();
    unmount();
  });
});
