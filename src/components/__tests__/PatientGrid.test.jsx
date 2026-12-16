/* eslint-disable testing-library/no-unnecessary-act */
/* eslint-disable testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientGrid from "../PatientGrid";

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
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

async function waitFor(assertion, timeoutMs = 2000) {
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

const baseRow = {
  patientId: "TEST-ID-001",
  docCount: 17,
  ageAtDx: "52",
  gender: "female",
  race: "white",
  ethnicity: "Unknown",
  cancerType: "Breast",
  stage: "Stage IIA",
  stageSortRank: 6,
  grade: "2",
  activeDx: "Breast Lobular Carcinoma",
  attributeSummaries: {
    Genes: { display: "ERBB2 Gene", full: "ERBB2 Gene", overflow: 0 },
    Treatments: { display: "Docetaxel", full: "Docetaxel", overflow: 0 },
    Procedures: { display: "Core biopsy", full: "Core biopsy", overflow: 0 },
    "Test Results": { display: "Atypia", full: "Atypia", overflow: 0 },
  },
  _raw: {},
};

describe("PatientGrid column sizing", () => {
  it("shows the document count column", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );

    const header = container.querySelector('thead th[data-column-id="docCount"]');
    const cell = container.querySelector('tbody td[data-column-id="docCount"]');

    expect(header?.textContent).toContain("Document Count");
    expect(cell?.textContent).toBe("17");

    unmount();
  });

  it("renders drag handles for resizable columns", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );

    const resizeHandles = container.querySelectorAll('[data-testid^="patient-grid-column-resizer-"]');
    expect(resizeHandles.length).toBeGreaterThan(0);
    expect(container.querySelector('[data-testid="patient-grid-column-resizer-patientId"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="patient-grid-column-resizer-expand"]')).toBeNull();

    unmount();
  });

  it("updates Patient ID column width when drag-resized", async () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );

    const patientIdHeader = container.querySelector('thead th[data-column-id="patientId"]');
    const patientIdResizeHandle = container.querySelector('[data-testid="patient-grid-column-resizer-patientId"]');

    expect(patientIdHeader).not.toBeNull();
    expect(patientIdResizeHandle).not.toBeNull();
    expect(Number(patientIdHeader?.getAttribute("data-column-size"))).toBe(200);

    await act(async () => {
      patientIdResizeHandle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 200 }));
      document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 280 }));
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      await Promise.resolve();
    });

    let nextSize = Number(patientIdHeader?.getAttribute("data-column-size"));
    await waitFor(() => {
      nextSize = Number(patientIdHeader?.getAttribute("data-column-size"));
      expect(nextSize).not.toBe(200);
    });
    expect(nextSize).toBeGreaterThanOrEqual(130);

    unmount();
  });

  it("supports keyboard resizing for patient columns", async () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );

    const patientIdHeader = container.querySelector('thead th[data-column-id="patientId"]');
    const patientIdResizeHandle = container.querySelector('[data-testid="patient-grid-column-resizer-patientId"]');

    expect(patientIdResizeHandle?.getAttribute("tabindex")).toBe("0");
    expect(patientIdResizeHandle?.getAttribute("aria-valuenow")).toBe("200");

    await act(async () => {
      patientIdResizeHandle?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(Number(patientIdHeader?.getAttribute("data-column-size"))).toBe(210);
    });

    unmount();
  });

  it("keeps page-scoped tools explicit and patient identity columns pinned", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={25} cohortSize={25} totalPages={3} />
    );

    expect(container.querySelector('input[placeholder="Search current page…"]')).not.toBeNull();
    expect(container.querySelector('input[aria-label="Search loaded patient page"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Export current patient page to CSV"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Sort Patient ID on current page"]')).not.toBeNull();
    expect(container.textContent).toContain("Search, sort, and export apply to this loaded page.");
    expect(container.querySelector('tbody td[data-column-id="expand"]')?.getAttribute("data-pinned-column")).toBe(
      "true"
    );
    expect(container.querySelector('tbody td[data-column-id="patientId"]')?.getAttribute("data-pinned-column")).toBe(
      "true"
    );

    unmount();
  });
});

describe("PatientGrid detail panel actions", () => {
  it("starts the confidence slider at 0% and hides drawer findings below a raised threshold", async () => {
    const rowWithConfidenceDetails = {
      ...baseRow,
      patientId: "TEST-ID-CONFIDENCE",
      _raw: {
        concepts: [
          { id: "c1", dpheGroup: "Finding", preferredText: "High Confidence Finding", confidence: 90 },
          { id: "c2", dpheGroup: "Finding", preferredText: "Low Confidence Finding", confidence: 20 },
        ],
      },
    };

    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[rowWithConfidenceDetails]} totalCohortCount={1} cohortSize={1} />
    );

    const expandButton = container.querySelector('button[aria-label="Expand row details"]');
    await act(async () => {
      expandButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    let slider = null;
    await waitFor(() => {
      slider = container.querySelector('input[aria-label="Minimum patient drawer finding confidence percent"]');
      expect(slider).not.toBeNull();
    });

    expect(slider.getAttribute("min")).toBe("0");
    expect(slider.getAttribute("max")).toBe("100");
    expect(slider.value).toBe("0");
    expect(container.textContent).toContain("Confidence: >=0%");
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("High Confidence Finding");
    expect(container.textContent).toContain("Low Confidence Finding");
    expect(container.textContent).not.toContain("hidden below");

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      valueSetter?.call(slider, "75");
      slider.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(container.textContent).toContain("Confidence: >=75%");
    });
    expect(container.textContent).toContain("High Confidence Finding");
    expect(container.textContent).not.toContain("Low Confidence Finding");
    expect(container.textContent).toContain("1 finding hidden below 75% confidence.");

    unmount();
  });

  it("opens document viewer from expanded patient summary button", async () => {
    const onPatientOpen = jest.fn();
    const rowWithDetails = {
      ...baseRow,
      patientId: "TEST-ID-OPEN",
      _raw: {
        concepts: [{ id: "c1", dpheGroup: "Neoplasm", preferredText: "Invasive Breast Carcinoma" }],
      },
    };

    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[rowWithDetails]} totalCohortCount={1} cohortSize={1} onPatientOpen={onPatientOpen} />
    );

    const expandButton = container.querySelector('button[aria-label="Expand row details"]');
    expect(expandButton).not.toBeNull();

    await act(async () => {
      expandButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    let showInViewerButton = null;
    await waitFor(() => {
      showInViewerButton = Array.from(container.querySelectorAll("button")).find((buttonNode) =>
        String(buttonNode.textContent || "").includes("Show in Document Viewer")
      );
      expect(showInViewerButton).not.toBeNull();
    });

    await act(async () => {
      showInViewerButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(onPatientOpen).toHaveBeenCalledTimes(1);
    expect(onPatientOpen).toHaveBeenCalledWith("TEST-ID-OPEN");

    unmount();
  });
});
