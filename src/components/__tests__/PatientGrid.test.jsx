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

describe("PatientGrid accessibility", () => {
  const click = (element) => act(() => element.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  const setSearch = (input, value) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

  it("resizes a column with single clicks from the Columns panel, which is not a menu", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );
    const button = container.querySelector('button[aria-haspopup="dialog"]');
    expect(button.getAttribute("aria-label").startsWith(button.textContent)).toBe(true);
    click(button);

    const panel = document.querySelector('[data-testid="patient-grid-columns-popover"]');
    expect(panel.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(0);
    expect(panel.closest('[role="menu"]')).toBeNull();
    expect(panel.querySelector('[role="menu"], [role="menuitem"]')).toBeNull();

    const readWidth = () =>
      Number(container.querySelector('th[data-column-id="patientId"]').getAttribute("data-column-size"));
    click(panel.querySelector('button[aria-label="Wider Patient ID column"]'));
    expect(readWidth()).toBe(240);
    click(panel.querySelector('button[aria-label="Narrower Patient ID column"]'));
    click(panel.querySelector('button[aria-label="Narrower Patient ID column"]'));
    expect(readWidth()).toBe(160);
    unmount();
  });

  it("names the column width buttons in a tooltip", async () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );
    click(container.querySelector('button[aria-haspopup="dialog"]'));
    const wider = document.querySelector('button[aria-label="Wider Patient ID column"]');
    act(() => wider.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    await waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Wider Patient ID column")
    );
    unmount();
  });

  it("names the row chevron in a tooltip, and a click on it toggles the row only once", async () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );
    const chevron = container.querySelector('button[aria-label="Expand row details"]');
    act(() => chevron.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    await waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Expand row details")
    );
    // If the row's own click ran too, the row would close again.
    click(chevron);
    expect(chevron.getAttribute("aria-label")).toBe("Collapse row details");
    expect(document.querySelector('[role="tooltip"]').textContent).toBe("Collapse row details");
    unmount();
  });

  it("gives the resize handles a real upper limit", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );
    expect(
      container
        .querySelector('[data-testid="patient-grid-column-resizer-patientId"]')
        .getAttribute("aria-valuemax")
    ).toBe("1000");
    unmount();
  });

  it("announces search results in the drawer's table, which has no visible count", () => {
    const { container, unmount } = renderComponent(
      <PatientGrid embedded compactHeader data={[baseRow]} totalCohortCount={1} cohortSize={1} />
    );
    const status = container.querySelector('[data-testid="patient-grid-status"]');
    expect(status.getAttribute("role")).toBe("status");
    expect(status.textContent).toBe("Showing 1 of 1 patients.");
    setSearch(container.querySelector('input[aria-label="Search loaded patient page"]'), "zzz");
    // The same element, or a screen reader would not announce the change.
    expect(container.querySelector('[data-testid="patient-grid-status"]')).toBe(status);
    expect(status.textContent).toBe("No patients match your search.");
    unmount();
  });
});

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
    expect(container.querySelector('button[aria-label="Export page of patients to CSV"]')).not.toBeNull();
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

describe("PatientGrid detail panel long lists", () => {
  const values = (prefix, count) => Array.from({ length: count }, (_, index) => ({ value: `${prefix} ${index + 1}` }));

  async function renderExpandedRow(raw) {
    const row = { ...baseRow, patientId: "TEST-ID-LONG", _raw: raw };
    const view = renderComponent(<PatientGrid embedded data={[row]} totalCohortCount={1} cohortSize={1} />);
    await act(async () => {
      view.container
        .querySelector('button[aria-label="Expand row details"]')
        ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
    return view;
  }

  const clickButton = async (button) => {
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
  };

  it("groups an attribute's values under one heading with a count and folds past five", async () => {
    const { container, unmount } = await renderExpandedRow({
      cancers: [
        {
          classUri: "InvasiveBreastCarcinoma",
          attributes: [
            { name: "Laterality", values: [{ value: "Left" }] },
            { name: "Treatments", values: values("Drug", 8) },
          ],
          tumors: [],
        },
      ],
    });

    const group = await (async () => {
      let found = null;
      await waitFor(() => {
        found = container.querySelector('[role="group"][aria-label="Treatments, 8 findings"]');
        expect(found).not.toBeNull();
      });
      return found;
    })();

    // One heading with the count, the first five values, no repeated "Treatments:" prefix.
    expect(group.textContent).toContain("Treatments(8)");
    expect(group.textContent).toContain("Drug 5");
    expect(group.textContent).not.toContain("Drug 6");
    expect(group.textContent).not.toContain("Treatments: Drug");
    // A lone attribute keeps its single line.
    expect(container.textContent).toContain("Laterality: Left");
    expect(container.querySelector('[role="group"][aria-label^="Laterality"]')).toBeNull();

    const toggle = container.querySelector('button[aria-label="3 more Treatments"]');
    expect(toggle).not.toBeNull();
    expect(toggle.textContent).toBe("+ 3 more");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await clickButton(toggle);
    expect(group.textContent).toContain("Drug 8");
    const openToggle = container.querySelector('button[aria-label="Show fewer Treatments"]');
    expect(openToggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(openToggle.getAttribute("aria-controls"))).not.toBeNull();

    await clickButton(openToggle);
    expect(group.textContent).not.toContain("Drug 6");
    unmount();
  });

  it("shows up to five values with no fold control", async () => {
    const { container, unmount } = await renderExpandedRow({
      cancers: [
        { classUri: "InvasiveBreastCarcinoma", attributes: [{ name: "Procedures", values: values("Proc", 5) }], tumors: [] },
      ],
    });

    await waitFor(() => {
      expect(container.querySelector('[role="group"][aria-label="Procedures, 5 findings"]')).not.toBeNull();
    });
    expect(container.textContent).toContain("Proc 5");
    expect(container.querySelector('button[aria-label^="Show"]')).toBeNull();
    unmount();
  });

  it("labels negated findings only, and gives historic ones the color of the others (#49)", async () => {
    const { container, unmount } = await renderExpandedRow({
      concepts: [
        { id: "c1", dpheGroup: "Finding", preferredText: "Plain" },
        { id: "c2", dpheGroup: "Finding", preferredText: "Old", historic: true, uncertain: true },
        { id: "c3", dpheGroup: "Finding", preferredText: "Absent", negated: true },
      ],
    });
    const named = (name) => Array.from(container.querySelectorAll("span")).find((node) => node.textContent === name);

    await waitFor(() => expect(named("Old")).toBeTruthy());
    expect(named("Old").className).toBe(named("Plain").className);
    expect(named("Absent").parentElement.textContent).toBe("AbsentNegated");
    expect(container.textContent).not.toMatch(/historic|uncertain/i);
    unmount();
  });

  it("folds a long concept group the same way", async () => {
    const concepts = Array.from({ length: 7 }, (_, index) => ({
      id: `c${index}`,
      dpheGroup: "Finding",
      preferredText: `Finding ${index + 1}`,
    }));
    const { container, unmount } = await renderExpandedRow({ concepts });

    const toggle = await (async () => {
      let found = null;
      await waitFor(() => {
        found = container.querySelector('button[aria-label="2 more findings in Finding"]');
        expect(found).not.toBeNull();
      });
      return found;
    })();

    expect(container.textContent).toContain("Finding 5");
    expect(container.textContent).not.toContain("Finding 6");
    await clickButton(toggle);
    expect(container.textContent).toContain("Finding 7");
    unmount();
  });

  it("lets the mouse wheel reach the drawer when the embedded table has nothing to scroll", () => {
    // Emotion writes its rules into the stylesheet objects, so read the rule for the table's box.
    const overscrollOf = (container) => {
      const tableBox = container.querySelector(".MuiTableContainer-root");
      const boxClass = Array.from(tableBox.classList).find((name) => name.startsWith("css-"));
      const rule = Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules || []))
        .find((cssRule) => cssRule.selectorText === `.${boxClass}`);
      return rule?.style.getPropertyValue("overscroll-behavior");
    };

    const embedded = renderComponent(<PatientGrid embedded data={[baseRow]} totalCohortCount={1} cohortSize={1} />);
    // "contain" would stop the wheel at this box, which is as tall as its rows and cannot scroll.
    expect(overscrollOf(embedded.container)).toBe("auto");
    embedded.unmount();

    const standalone = renderComponent(<PatientGrid data={[baseRow]} totalCohortCount={1} cohortSize={1} />);
    expect(overscrollOf(standalone.container)).toBe("contain");
    standalone.unmount();
  });
});
