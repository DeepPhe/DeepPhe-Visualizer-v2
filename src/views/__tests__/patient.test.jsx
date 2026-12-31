/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/render-result-naming-convention */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import PatientView from "../patient";
import {
  loadPatientFilterSummary,
  loadPatientProfile,
  loadRandomPatientId,
} from "../../controllers/patient";
import { resetStaticEventRelationTimelineCacheForTests } from "../../clients/eventRelationTimeline";

jest.mock("../../controllers/patient", () => ({
  loadPatientFilterSummary: jest.fn(),
  loadPatientProfile: jest.fn(),
  loadRandomPatientId: jest.fn(),
}));

function renderComponent(element, { initialEntries = ["/patient"] } = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <MemoryRouter
        initialEntries={initialEntries}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        {element}
      </MemoryRouter>
    );
  });

  return {
    container,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

async function waitFor(assertion, timeoutMs = 3000) {
  const start = Date.now();

  while (true) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() - start > timeoutMs) {
        throw error;
      }

      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
  }
}

async function clickLoadPatientButton(container) {
  const submitButton = Array.from(container.querySelectorAll("button")).find((button) =>
    String(button.textContent || "").toLowerCase().includes("load patient")
  );
  expect(submitButton).toBeDefined();

  await act(async () => {
    submitButton?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}

async function submitPatientId(container, patientId) {
  const input = container.querySelector('input[name="patient-id"]');
  expect(input).not.toBeNull();

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async () => {
    nativeValueSetter?.call(input, patientId);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

  await clickLoadPatientButton(container);
}

async function clickRandomButton(container) {
  const randomButton = Array.from(container.querySelectorAll("button")).find((button) =>
    String(button.textContent || "").toLowerCase().includes("random")
  );
  expect(randomButton).toBeDefined();

  await act(async () => {
    randomButton?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}

const TEST_EVENT_RELATION_TSV = [
  "PatientID\tConceptID\tRelation1\tDate1\tRelation2\tDate2",
  "fake_patient1\tfake_patient1_30072025201756_C_22\tOn\t2010-01-31\tOn\t2010-01-31",
].join("\n");

const originalFetch = global.fetch;

function mockEventRelationTimelineFetch() {
  global.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    text: async () => TEST_EVENT_RELATION_TSV,
  }));
}

describe("PatientView", () => {
  beforeEach(() => {
    loadPatientFilterSummary.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.clearAllMocks();
    resetStaticEventRelationTimelineCacheForTests();
    if (originalFetch) {
      global.fetch = originalFetch;
    } else {
      delete global.fetch;
    }
  });

  test("has the Accessibility menu, and follows the saved settings", () => {
    localStorage.setItem("filterPageHighContrast", "true");
    const rendered = renderComponent(<PatientView />);

    try {
      act(() => {
        rendered.container
          .querySelector('[data-testid="accessibility-menu-button"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      const panel = document.body.querySelector('[role="dialog"]');
      const [contrast, motion] = panel.querySelectorAll('input[type="checkbox"]');
      expect(contrast.checked).toBe(true);
      expect(motion.checked).toBe(false);
      expect(panel.querySelector('[aria-label="Text size"]').textContent).toBe("100%");

      act(() => {
        motion.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(localStorage.getItem("filterPageReducedMotion")).toBe("true");
    } finally {
      localStorage.removeItem("filterPageHighContrast");
      localStorage.removeItem("filterPageReducedMotion");
      rendered.unmount();
    }
  });

  test("loads and renders patient details", async () => {
    mockEventRelationTimelineFetch();
    loadPatientProfile.mockResolvedValueOnce({
      patientId: "fake_patient1",
      patientName: "fake_patient1",
      demographics: {
        patientName: "fake_patient1",
        gender: "F",
        firstEncounterDate: "2019-01-01",
        lastEncounterDate: "2020-01-01",
      },
      documents: [
        {
          id: "doc-1",
          name: "Doc 1",
          date: "202001011000",
          episode: "Diagnostic",
          type: "Clinical note",
          text: "This is clinical note text.",
          mentions: [],
        },
      ],
      concepts: [
        {
          id: "fake_patient1_30072025201756_C_22",
          name: "Carboplatin",
          dpheGroup: "Chemo/immuno/hormone Therapy Regimen",
          mentionIds: [],
        },
      ],
      cancers: [],
    });

    const rendered = renderComponent(<PatientView />);

    try {
      await submitPatientId(rendered.container, "fake_patient1");

      await waitFor(() => {
        expect(loadPatientProfile).toHaveBeenCalledWith("fake_patient1");
      });

      await waitFor(() => {
        expect(rendered.container.textContent).toContain("Loaded patient: fake_patient1");
      });

      expect(rendered.container.textContent).toContain("Patient Details");
      expect(rendered.container.textContent).toContain("Patient Document Timeline");
      expect(rendered.container.textContent).toContain("Event Timeline");
      expect(rendered.container.textContent).toContain("Patient Summary");
      // No document opens by itself: the viewer would cover the timelines (#54).
      expect(rendered.container.textContent).not.toContain("Document viewer opened");
      expect(document.body.querySelector('[data-testid="patient-document-drawer"]')).toBeNull();
      const getReportScope = () =>
        rendered.container.querySelector('[data-testid="event-relation-scope"] option[value="current-report"]');
      expect(getReportScope().disabled).toBe(true);
      expect(
        rendered.container.querySelector('svg[aria-label="Patient document timeline chart"]')
      ).not.toBeNull();

      const rowIds = Array.from(
        rendered.container.querySelectorAll(
          '[data-testid="patient-cancer-panel"], [data-testid="patient-timeline-panel"], [data-testid="patient-event-relation-panel"], [data-testid="patient-summary-panel"]'
        )
      ).map((node) => node.getAttribute("data-testid"));
      expect(rowIds).toEqual([
        "patient-cancer-panel",
        "patient-timeline-panel",
        "patient-event-relation-panel",
        "patient-summary-panel",
      ]);

      act(() => {
        rendered.container
          .querySelector(".patient-timeline-point")
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await waitFor(() => {
        expect(document.body.querySelector('[data-testid="patient-document-drawer"]')).not.toBeNull();
      });
      expect(rendered.container.textContent).toContain("Document viewer opened: Doc 1");

      act(() => {
        document.body.querySelector('button[aria-label="Close document"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await waitFor(() => {
        expect(document.body.querySelector('[data-testid="patient-document-drawer"]')).toBeNull();
      });
      // Nothing had the focus when it opened, so closing it has no button to return to.
      await waitFor(() => {
        expect(document.activeElement.textContent).toBe("Loaded patient: fake_patient1");
      });
      expect(document.title).toBe("fake_patient1, Patient View - DeepPhe Visualizer");
      expect(getReportScope().disabled).toBe(false);
      expect(rendered.container.textContent).toContain("Current report: Doc 1");
      expect(rendered.container.textContent).not.toContain("Document viewer opened: Doc 1");
      act(() => {
        Array.from(rendered.container.querySelectorAll("button"))
          .find((button) => button.textContent === "Open report")
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await waitFor(() => {
        expect(document.body.querySelector('[data-testid="patient-document-drawer"]')).not.toBeNull();
      });
    } finally {
      rendered.unmount();
    }
  });

  test("loads a patient directly from the patientId URL query parameter", async () => {
    mockEventRelationTimelineFetch();
    loadPatientProfile.mockResolvedValueOnce({
      patientId: "fake_patient1",
      patientName: "fake_patient1",
      demographics: {},
      documents: [
        {
          id: "doc-1",
          name: "Doc 1",
          date: "202001011000",
          episode: "Diagnostic",
          type: "Clinical note",
          text: "This is clinical note text.",
          mentions: [],
        },
      ],
      concepts: [],
      cancers: [],
    });

    const rendered = renderComponent(<PatientView />, {
      initialEntries: ["/patient?patientId=fake_patient1"],
    });

    try {
      await waitFor(() => {
        expect(loadPatientProfile).toHaveBeenCalledWith("fake_patient1");
      });

      await waitFor(() => {
        expect(rendered.container.textContent).toContain("Loaded patient: fake_patient1");
      });

      const input = rendered.container.querySelector('input[name="patient-id"]');
      expect(input?.value).toBe("fake_patient1");
      expect(document.body.querySelector('[data-testid="patient-document-drawer"]')).toBeNull();
    } finally {
      rendered.unmount();
    }
  });

  test("shows error when patient lookup fails", async () => {
    loadPatientProfile.mockRejectedValueOnce(new Error("No patient found"));

    const rendered = renderComponent(<PatientView />);

    try {
      await submitPatientId(rendered.container, "missing-patient");

      await waitFor(() => {
        expect(rendered.container.textContent).toContain("No patient found");
      });
    } finally {
      rendered.unmount();
    }
  });

  test("fills patient input with a random patient ID", async () => {
    loadRandomPatientId.mockResolvedValueOnce("test_patient_random_1");

    const rendered = renderComponent(<PatientView />);

    try {
      await clickRandomButton(rendered.container);

      await waitFor(() => {
        expect(loadRandomPatientId).toHaveBeenCalledTimes(1);
      });

      const input = rendered.container.querySelector('input[name="patient-id"]');
      expect(input).not.toBeNull();
      expect(input?.value).toBe("test_patient_random_1");
    } finally {
      rendered.unmount();
    }
  });
});
