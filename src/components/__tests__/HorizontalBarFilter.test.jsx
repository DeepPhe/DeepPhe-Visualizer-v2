/* eslint-disable testing-library/no-unnecessary-act */
/* eslint-disable testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import HorizontalBarFilter from "../HorizontalBarFilter";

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

async function clickAsync(element) {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await Promise.resolve();
  });
}

// Focusing a row opens its MUI tooltip, which is a state update.
async function focusAsync(element) {
  await act(async () => {
    element.focus();
    await Promise.resolve();
  });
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

function getRowLabelOrder(container, labels) {
  const labelSet = new Set(labels);
  return Array.from(container.querySelectorAll("svg text"))
    .map((node) => ({
      label: String(node.textContent || "").trim(),
      y: Number(node.getAttribute("y")),
    }))
    .filter((row) => labelSet.has(row.label) && Number.isFinite(row.y))
    .sort((leftRow, rightRow) => leftRow.y - rightRow.y)
    .map((row) => row.label);
}

describe("HorizontalBarFilter patient dots", () => {
  it("renders row hover highlight when a chart row is hovered", async () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Hover Test"
        data={[
          {
            label: "Group A",
            displayLabel: "Group A",
            value: 12,
          },
        ]}
        onSelectionChange={jest.fn()}
      />
    );

    const interactiveRow = container.querySelector('rect[role="button"]');
    expect(interactiveRow).not.toBeNull();

    const hoverRectBefore = container.querySelector('rect[data-hover-highlight="true"]');
    expect(hoverRectBefore).not.toBeNull();
    expect(hoverRectBefore.getAttribute("opacity")).toBe("0");

    await act(async () => {
      interactiveRow.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      await Promise.resolve();
    });

    const hoverRectDuring = container.querySelector('rect[data-hover-highlight="true"]');
    expect(hoverRectDuring).not.toBeNull();
    expect(hoverRectDuring.getAttribute("opacity")).toBe("1");

    await act(async () => {
      interactiveRow.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
      await Promise.resolve();
    });

    const hoverRectAfter = container.querySelector('rect[data-hover-highlight="true"]');
    expect(hoverRectAfter).not.toBeNull();
    expect(hoverRectAfter.getAttribute("opacity")).toBe("0");

    unmount();
  });

  it("renders stable chart class names for predictable selectors", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Class Test"
        data={[
          {
            label: "Group A",
            displayLabel: "Group A",
            value: 12,
          },
        ]}
        onSelectionChange={jest.fn()}
      />
    );

    expect(container.querySelector(".horizontal-bar-filter")).not.toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-header")).not.toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-toggle-button")).not.toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-sort-cycle-button")).not.toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-chart-region")).not.toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-chart-viewport")).not.toBeNull();
    expect(container.querySelector("svg.horizontal-bar-filter-svg")).not.toBeNull();
    expect(container.querySelector("g.horizontal-bar-filter-row")).not.toBeNull();
    expect(container.querySelector("text.horizontal-bar-filter-row-label")).not.toBeNull();
    expect(container.querySelector("rect.horizontal-bar-filter-row-bar-track")).not.toBeNull();
    expect(container.querySelector("rect.horizontal-bar-filter-row-bar")).not.toBeNull();
    expect(container.querySelector("text.horizontal-bar-filter-row-count")).not.toBeNull();
    expect(container.querySelector("rect.horizontal-bar-filter-row-overlay")).not.toBeNull();

    unmount();
  });

  it("renders an SVG focus ring when a chart row receives keyboard focus", async () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Focus Test"
        data={[
          {
            label: "Group A",
            displayLabel: "Group A",
            value: 8,
          },
        ]}
        onSelectionChange={jest.fn()}
      />
    );

    const interactiveRow = container.querySelector('rect[role="button"]');
    expect(interactiveRow).not.toBeNull();

    expect(container.querySelector('rect[data-focus-ring="true"]')).toBeNull();

    await act(async () => {
      interactiveRow.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      await Promise.resolve();
    });

    expect(container.querySelector('rect[data-focus-ring="true"]')).not.toBeNull();

    await act(async () => {
      interactiveRow.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      await Promise.resolve();
    });

    expect(container.querySelector('rect[data-focus-ring="true"]')).toBeNull();

    unmount();
  });

  it("renders one dot per patient when count is at or below threshold", () => {
    const patientIds = Array.from(
      { length: 20 },
      (_, index) => `PATIENT_${String.fromCharCode(65 + index)}`
    );
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        data={[
          {
            label: "Group A",
            displayLabel: "Group A",
            value: 20,
            patientIds,
          },
        ]}
        inlinePatientIdsThreshold={20}
      />
    );

    const dots = container.querySelectorAll('circle[data-patient-dot="true"]');
    const classDots = container.querySelectorAll("circle.horizontal-bar-filter-patient-dot");
    expect(dots).toHaveLength(20);
    expect(classDots).toHaveLength(20);

    unmount();
  });

  it("does not render dots when patientIds are missing", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        data={[
          {
            label: "U",
            displayLabel: "U",
            value: 15,
          },
        ]}
        inlinePatientIdsThreshold={20}
      />
    );

    const dots = container.querySelectorAll('circle[data-patient-dot="true"]');
    expect(dots).toHaveLength(0);

    unmount();
  });

  it("shows numeric count instead of dots when count is above threshold", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        data={[
          {
            label: "Group B",
            displayLabel: "Group B",
            value: 21,
            patientIds: Array.from(
              { length: 21 },
              (_, index) => `PATIENT_${String.fromCharCode(65 + index)}`
            ),
          },
        ]}
        inlinePatientIdsThreshold={20}
      />
    );

    const dots = container.querySelectorAll('circle[data-patient-dot="true"]');
    expect(dots).toHaveLength(0);
    expect(container.textContent).toContain("21");

    unmount();
  });

  it("opens patient summary on dot click without toggling row selection", async () => {
    const onSelectionChange = jest.fn();
    const getPatientSummary = jest.fn().mockResolvedValue({
      patientId: "PATIENT_BRAVO",
      docCount: 1,
      activeDx: [{ name: "Basal Cell Carcinoma", uncertain: false, docFreq: 1 }],
      negatedDx: [],
      staging: [],
      biomarkers: [],
      procedures: [],
      treatments: [],
      activeFindings: [],
      negatedFindings: [],
    });
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        data={[
          {
            label: "Group C",
            displayLabel: "Group C",
            value: 2,
            patientIds: ["PATIENT_ALPHA", "PATIENT_BRAVO"],
          },
        ]}
        selectedValues={[]}
        onSelectionChange={onSelectionChange}
        getPatientSummary={getPatientSummary}
        inlinePatientIdsThreshold={20}
      />
    );

    const targetDot = container.querySelector(
      'circle.horizontal-bar-filter-patient-dot-hitbox[aria-label^="Patient PATIENT_BRAVO"]'
    );
    expect(targetDot).not.toBeNull();

    await clickAsync(targetDot);

    await waitFor(() => {
      expect(getPatientSummary).toHaveBeenCalledWith("PATIENT_BRAVO");
    });
    await waitFor(() => {
      expect(document.body.textContent).toContain("Patient PATIENT_BRAVO · 1 notes");
    });
    expect(onSelectionChange).not.toHaveBeenCalled();

    unmount();
  });

  it("does not render a misleading zero-note label when note count is unavailable", async () => {
    const getPatientSummary = jest.fn().mockResolvedValue({
      patientId: "PATIENT_OMEGA",
      docCount: 0,
      activeDx: [{ name: "Melanoma", uncertain: false }],
      negatedDx: [],
      staging: [],
      biomarkers: [],
      procedures: [],
      treatments: [],
      activeFindings: [],
      negatedFindings: [],
    });
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="No Count Test"
        data={[
          {
            label: "Group Z",
            displayLabel: "Group Z",
            value: 1,
            patientIds: ["PATIENT_OMEGA"],
          },
        ]}
        getPatientSummary={getPatientSummary}
        inlinePatientIdsThreshold={20}
      />
    );

    const targetDot = container.querySelector(
      'circle.horizontal-bar-filter-patient-dot-hitbox[aria-label^="Patient PATIENT_OMEGA"]'
    );
    expect(targetDot).not.toBeNull();

    await clickAsync(targetDot);

    await waitFor(() => {
      expect(getPatientSummary).toHaveBeenCalledWith("PATIENT_OMEGA");
    });
    await waitFor(() => {
      expect(document.body.textContent).toContain("Patient PATIENT_OMEGA");
    });
    expect(document.body.textContent).not.toContain("Patient PATIENT_OMEGA · 0 notes");

    unmount();
  });

  it("keeps dots visible when display labels are expanded from short codes", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Gender"
        data={[
          {
            label: "U",
            displayLabel: "Unknown",
            value: 3,
            patientIds: ["PATIENT_ALPHA", "PATIENT_BRAVO", "PATIENT_CHARLIE"],
          },
        ]}
        inlinePatientIdsThreshold={20}
      />
    );

    expect(container.textContent).toContain("Unknown");
    const dots = container.querySelectorAll('circle[data-patient-dot="true"]');
    expect(dots).toHaveLength(3);

    unmount();
  });

  it("notifies sort mode changes so external distribution strips can sync", async () => {
    const onSortModeChange = jest.fn();
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        data={[
          {
            label: "B",
            displayLabel: "B",
            value: 4,
          },
          {
            label: "A",
            displayLabel: "A",
            value: 2,
          },
        ]}
        showSortDimensionToggle
        showSortCycleButton={false}
        onSortModeChange={onSortModeChange}
      />
    );

    expect(onSortModeChange).toHaveBeenCalledWith("alpha-asc");
    expect(getRowLabelOrder(container, ["A", "B"])).toEqual(["A", "B"]);

    const countSortButton = container.querySelector('button[aria-label^="Sort by count"]');
    expect(countSortButton).not.toBeNull();
    await clickAsync(countSortButton);

    await waitFor(() => {
      expect(onSortModeChange).toHaveBeenLastCalledWith("value-desc");
      expect(getRowLabelOrder(container, ["A", "B"])).toEqual(["B", "A"]);
    });

    const labelSortButton = container.querySelector('button[aria-label^="Sort by label"]');
    expect(labelSortButton).not.toBeNull();
    await clickAsync(labelSortButton);

    await waitFor(() => {
      expect(onSortModeChange).toHaveBeenLastCalledWith("alpha-asc");
    });

    unmount();
  });

  it("applies custom label sort order while preserving count sort toggle", async () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="TNM"
        data={[
          { label: "T3", displayLabel: "T3", value: 5 },
          { label: "TX", displayLabel: "TX", value: 7 },
          { label: "T0", displayLabel: "T0", value: 1 },
          { label: "T1", displayLabel: "T1", value: 9 },
        ]}
        customSortOrder={["T0", "Tis", "Ta", "T1", "T2", "T3", "T4"]}
        defaultSort="alpha-asc"
        showSortDimensionToggle
        showSortCycleButton={false}
      />
    );

    await waitFor(() => {
      expect(getRowLabelOrder(container, ["T0", "T1", "T3", "TX"])).toEqual([
        "T0",
        "T1",
        "T3",
        "TX",
      ]);
    });

    const countSortButton = container.querySelector('button[aria-label^="Sort by count"]');
    expect(countSortButton).not.toBeNull();
    await clickAsync(countSortButton);

    await waitFor(() => {
      expect(getRowLabelOrder(container, ["T0", "T1", "T3", "TX"])).toEqual([
        "T1",
        "TX",
        "T3",
        "T0",
      ]);
    });

    unmount();
  });

  it("disables a row by its available count, not its numerator", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Test"
        selectedValues={["Female"]}
        onSelectionChange={() => {}}
        data={[
          { label: "Female", displayLabel: "Female", value: 10, includedValue: 4 },
          // Numerator 0, but selecting it would add 3 patients: not disabled.
          { label: "Male", displayLabel: "Male", value: 5, includedValue: 0, availableValue: 3 },
          // Selecting it would add nobody: disabled.
          { label: "Other", displayLabel: "Other", value: 2, includedValue: 0, availableValue: 0 },
          // No available count: falls back to the numerator.
          { label: "Unknown", displayLabel: "Unknown", value: 2, includedValue: 0 },
        ]}
      />
    );

    const overlayFor = (name) =>
      Array.from(container.querySelectorAll("rect.horizontal-bar-filter-row-overlay")).find((node) =>
        String(node.getAttribute("aria-label") || "").startsWith(`${name}:`)
      );
    expect(overlayFor("Male").getAttribute("aria-disabled")).toBeNull();
    expect(overlayFor("Male").getAttribute("aria-label")).toBe(
      "Male: 0 of the 5 patients with this value are in the current selection. Also selecting it would add 3 patients. Not selected."
    );
    expect(overlayFor("Other").getAttribute("aria-disabled")).toBe("true");
    expect(overlayFor("Other").getAttribute("aria-label")).toContain("no patients with this value match the other filters");
    expect(overlayFor("Unknown").getAttribute("aria-disabled")).toBe("true");
    expect(overlayFor("Female").getAttribute("aria-disabled")).toBeNull();

    unmount();
  });
});

// Selections are owned by the parent, so the chart needs a wrapper that acts
// on its onSelectionChange for a toggle to move a row.
function ControlledBarFilter({ initialSelected = [], ...props }) {
  const [selectedValues, setSelectedValues] = React.useState(initialSelected);
  return (
    <HorizontalBarFilter {...props} selectedValues={selectedValues} onSelectionChange={setSelectedValues} />
  );
}

const LETTER_LABELS = Array.from({ length: 14 }, (_, index) => String.fromCharCode(65 + index));
const LETTER_ROWS = LETTER_LABELS.map((label, index) => ({ label, displayLabel: label, value: index + 1 }));

function getRowOverlay(container, label) {
  return container.querySelector(`.horizontal-bar-filter-row-overlay[data-row-label="${label}"]`);
}

describe("HorizontalBarFilter selected values first", () => {
  // 14 rows is 440px of chart, so a 130px viewport has to scroll.
  const SCROLLING_HEIGHT = 130;

  it("pins selected values to the top of a list long enough to scroll", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Procedures"
        data={LETTER_ROWS}
        selectedValues={["M", "B"]}
        onSelectionChange={jest.fn()}
        height={SCROLLING_HEIGHT}
      />
    );

    expect(getRowLabelOrder(container, LETTER_LABELS)).toEqual([
      "B", "M", "A", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "N",
    ]);
    const headerLabel = container.querySelector(".horizontal-bar-filter-selected-header-label");
    expect(headerLabel.textContent).toBe("Selected (2)");
    // The rest of the list restarts the sort order, so it starts at a divider.
    const divider = container.querySelector(".horizontal-bar-filter-selected-divider");
    expect(divider).not.toBeNull();
    expect(divider.parentElement.querySelector(".horizontal-bar-filter-row-label").textContent).toBe("A");

    unmount();
  });

  it("keeps the active sort order within the selected values and within the rest", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Procedures"
        data={LETTER_ROWS}
        selectedValues={["B", "M"]}
        onSelectionChange={jest.fn()}
        defaultSort="alpha-desc"
        height={SCROLLING_HEIGHT}
      />
    );

    expect(getRowLabelOrder(container, LETTER_LABELS)).toEqual([
      "M", "B", "N", "L", "K", "J", "I", "H", "G", "F", "E", "D", "C", "A",
    ]);

    unmount();
  });

  it("leaves the order of a list that fits alone, with no selected header", () => {
    const labels = LETTER_LABELS.slice(0, 5);
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Procedures"
        data={LETTER_ROWS.slice(0, 5)}
        selectedValues={["C", "A"]}
        onSelectionChange={jest.fn()}
      />
    );

    expect(getRowLabelOrder(container, labels)).toEqual(["A", "B", "C", "D", "E"]);
    expect(container.querySelector(".horizontal-bar-filter-selected-header")).toBeNull();
    expect(container.querySelector(".horizontal-bar-filter-selected-divider")).toBeNull();

    unmount();
  });

  it("brings a value's whole hierarchy group up when one of its children is selected", () => {
    const rows = [
      { label: "Stage I", displayLabel: "Stage I", value: 5, _isRolledUp: true, _expandable: true, _isExpandedParent: true },
      { label: "Stage IA", displayLabel: "Stage IA", value: 2, _isChild: true },
      { label: "Stage IB", displayLabel: "Stage IB", value: 3, _isChild: true },
      ...LETTER_LABELS.slice(0, 11).map((label, index) => ({ label, displayLabel: label, value: index + 1 })),
    ];
    const labels = rows.map((row) => row.label);
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Stage"
        data={rows}
        selectedValues={["Stage IB"]}
        onSelectionChange={jest.fn()}
        height={SCROLLING_HEIGHT}
      />
    );

    expect(getRowLabelOrder(container, labels).slice(0, 4)).toEqual(["Stage I", "Stage IA", "Stage IB", "A"]);

    unmount();
  });

  it("keeps focus on a row selected from the keyboard and brings it back into view", async () => {
    const { container, unmount } = renderComponent(
      <ControlledBarFilter title="Procedures" data={LETTER_ROWS} height={SCROLLING_HEIGHT} />
    );

    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    viewport.scrollTop = 300;
    const overlay = getRowOverlay(container, "M");
    await focusAsync(overlay);
    expect(document.activeElement).toBe(overlay);

    await act(async () => {
      overlay.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(document.activeElement?.getAttribute("data-row-label")).toBe("M");
    });
    expect(viewport.scrollTop).toBe(0);
    expect(getRowLabelOrder(container, LETTER_LABELS)[0]).toBe("M");

    unmount();
  });

  it("keeps a clicked row focused without moving the scroll position", async () => {
    const { container, unmount } = renderComponent(
      <ControlledBarFilter title="Procedures" data={LETTER_ROWS} height={SCROLLING_HEIGHT} />
    );

    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    viewport.scrollTop = 300;
    const overlay = getRowOverlay(container, "M");
    await focusAsync(overlay);

    await clickAsync(overlay);

    await waitFor(() => {
      expect(document.activeElement?.getAttribute("data-row-label")).toBe("M");
    });
    expect(viewport.scrollTop).toBe(300);

    unmount();
  });

  it("follows a keyboard-selected row into the selected section of a virtualized list", async () => {
    // More than 30 rows in a 130px viewport renders only the rows near the scroll position.
    const labels = Array.from({ length: 40 }, (_, index) => `Row ${String(index + 1).padStart(2, "0")}`);
    const rows = labels.map((label, index) => ({ label, displayLabel: label, value: index + 1 }));
    const { container, unmount } = renderComponent(
      <ControlledBarFilter title="Procedures" data={rows} height={SCROLLING_HEIGHT} />
    );

    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    await act(async () => {
      viewport.scrollTop = 300;
      viewport.dispatchEvent(new Event("scroll"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(getRowOverlay(container, "Row 16")).not.toBeNull();
    });
    const overlay = getRowOverlay(container, "Row 16");
    await focusAsync(overlay);

    await act(async () => {
      overlay.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(document.activeElement?.getAttribute("data-row-label")).toBe("Row 16");
    });
    expect(viewport.scrollTop).toBe(0);
    expect(getRowLabelOrder(container, labels).slice(0, 3)).toEqual(["Row 16", "Row 01", "Row 02"]);

    unmount();
  });
});

describe("HorizontalBarFilter holds its order under the pointer", () => {
  const press = async (element) => {
    await act(async () => {
      element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
  };
  const leave = async (element) => {
    await act(async () => {
      element.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, relatedTarget: document.body }));
      await Promise.resolve();
    });
  };
  const render = (props = {}) =>
    renderComponent(<ControlledBarFilter title="Procedures" data={LETTER_ROWS} height={130} {...props} />);

  it("leaves a clicked row in place until the pointer leaves the list", async () => {
    const { container, unmount } = render();

    await press(getRowOverlay(container, "M"));
    expect(getRowLabelOrder(container, LETTER_LABELS)).toEqual(LETTER_LABELS);
    expect(container.querySelector(".horizontal-bar-filter-selected-header")).toBeNull();

    await leave(container.querySelector(".horizontal-bar-filter-chart-viewport"));
    expect(getRowLabelOrder(container, LETTER_LABELS)[0]).toBe("M");
    expect(container.querySelector(".horizontal-bar-filter-selected-header-label").textContent).toBe("Selected (1)");

    unmount();
  });

  it("toggles the same value on a second click in the same place", async () => {
    const { container, unmount } = render();
    const overlay = getRowOverlay(container, "M");
    const slot = overlay.getAttribute("y");

    await press(overlay);
    expect(getRowOverlay(container, "M").getAttribute("y")).toBe(slot);
    await press(getRowOverlay(container, "M"));

    await leave(container.querySelector(".horizontal-bar-filter-chart-viewport"));
    expect(getRowLabelOrder(container, LETTER_LABELS)).toEqual(LETTER_LABELS);
    expect(container.querySelector(".horizontal-bar-filter-selected-header")).toBeNull();

    unmount();
  });

  it("keeps the header and divider in place when a pinned value is removed", async () => {
    const { container, unmount } = render({ initialSelected: ["B", "M"] });

    await press(getRowOverlay(container, "B"));
    expect(getRowLabelOrder(container, LETTER_LABELS).slice(0, 3)).toEqual(["B", "M", "A"]);
    expect(container.querySelector(".horizontal-bar-filter-selected-header-label").textContent).toBe("Selected (1)");
    const divider = container.querySelector(".horizontal-bar-filter-selected-divider");
    expect(divider.parentElement.querySelector(".horizontal-bar-filter-row-label").textContent).toBe("A");

    unmount();
  });

  it("drops the hold when the selection is changed from outside", async () => {
    const props = { title: "Procedures", data: LETTER_ROWS, height: 130, onSelectionChange: jest.fn() };
    let setSelected;
    function Harness() {
      const [selected, setState] = React.useState(["M"]);
      setSelected = setState;
      return <HorizontalBarFilter {...props} selectedValues={selected} onSelectionChange={setState} />;
    }
    const { container, unmount } = renderComponent(<Harness />);

    await press(getRowOverlay(container, "K"));
    expect(getRowLabelOrder(container, LETTER_LABELS)[0]).toBe("M");
    await act(async () => {
      setSelected(["N"]);
    });
    expect(getRowLabelOrder(container, LETTER_LABELS)[0]).toBe("N");

    unmount();
  });
});

describe("HorizontalBarFilter bar length mode", () => {
  const ethnicity = [
    { label: "Not Hispanic", value: 391 },
    { label: "Hispanic", value: 56 },
    { label: "Unknown", value: 53 },
  ];

  // jsdom does no layout. Without a width the track is 24px, where the minimum
  // bar width would hide the difference between small shares.
  let clientWidth;
  let rect;
  beforeEach(() => {
    clientWidth = jest.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1200);
    rect = jest
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockReturnValue({ width: 1200, height: 400, top: 0, left: 0, right: 1200, bottom: 400 });
  });
  afterEach(() => {
    clientWidth.mockRestore();
    rect.mockRestore();
  });

  // Each bar's width as a fraction of its track, widest first.
  function barShares(props) {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter title="Ethnicity" data={ethnicity} {...props} />
    );
    const track = Number(
      container.querySelector(".horizontal-bar-filter-row-bar-track").getAttribute("width")
    );
    const shares = Array.from(container.querySelectorAll(".horizontal-bar-filter-row-bar"))
      .map((bar) => Number(bar.getAttribute("width")) / track)
      .sort((a, b) => b - a);
    unmount();
    return shares;
  }

  function expectShares(actual, expected) {
    expect(actual).toHaveLength(expected.length);
    expected.forEach((share, index) => expect(actual[index]).toBeCloseTo(share, 3));
  }

  it("scales to the largest value by default", () => {
    expectShares(barShares({ barLengthTotal: 500 }), [1, 56 / 391, 53 / 391]);
  });

  it("draws each bar as its share of all patients in absolute mode", () => {
    expectShares(barShares({ barLengthMode: "absolute", barLengthTotal: 500 }), [
      391 / 500,
      56 / 500,
      53 / 500,
    ]);
  });

  // Both modes: "20/500" is a short solid bar in front of an outlined bar for the 500.
  it.each([
    ["scaled", [20 / 500, 11 / 500], [1, 391 / 500]],
    ["absolute", [20 / 1000, 11 / 1000], [500 / 1000, 391 / 1000]],
  ])("draws the selected patients in front of the value's total in %s mode", (mode, solid, total) => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Gender"
        data={[
          { label: "female", value: 500, includedValue: 20 },
          { label: "male", value: 391, includedValue: 11 },
        ]}
        barLengthMode={mode}
        barLengthTotal={1000}
      />
    );
    const widths = (selector) =>
      [...container.querySelectorAll(selector)]
        .map((bar) => Number(bar.getAttribute("width")))
        .sort((a, b) => b - a);
    const [track] = widths(".horizontal-bar-filter-row-bar-track");
    expectShares(widths(".horizontal-bar-filter-row-bar").map((width) => width / track), solid);
    // The outline is inset by half its stroke on each side.
    expectShares(
      widths(".horizontal-bar-filter-row-total-bar").map((width) => (width + 1) / track),
      total
    );
    unmount();
  });

  it("draws only the outlined total when none of the selected patients have the value", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter title="Gender" data={[{ label: "female", value: 500, includedValue: 0 }]} />
    );
    expect(container.querySelector(".horizontal-bar-filter-row-bar").getAttribute("width")).toBe("0");
    expect(container.querySelector(".horizontal-bar-filter-row-total-bar")).not.toBeNull();
    unmount();
  });

  it("draws no total bar when the whole value is selected, or with no selection", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Cancer"
        data={[
          { label: "Breast", value: 218, includedValue: 218 },
          { label: "Lung", value: 40 },
        ]}
      />
    );
    expect(container.querySelector(".horizontal-bar-filter-row-total-bar")).toBeNull();
    unmount();
  });

  it("stays scaled until the patient total has loaded", () => {
    expectShares(barShares({ barLengthMode: "absolute", barLengthTotal: null }), [
      1,
      56 / 391,
      53 / 391,
    ]);
  });

  it("never draws a bar longer than its track", () => {
    expect(barShares({ barLengthMode: "absolute", barLengthTotal: 100 })[0]).toBe(1);
  });

  it("uses the same length for the bar behind patient dots", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter
        title="Ethnicity"
        data={[{ label: "Hispanic", value: 3, patientIds: ["p1", "p2", "p3"] }]}
        inlinePatientIdsThreshold={20}
        showBarBehindDots
        barLengthMode="absolute"
        barLengthTotal={12}
      />
    );
    const track = container.querySelector(".horizontal-bar-filter-row-bar-track");
    const bar = container.querySelector(".horizontal-bar-filter-row-bar-behind-dots");
    expect(Number(bar.getAttribute("width")) / Number(track.getAttribute("width"))).toBeCloseTo(
      0.25,
      3
    );
    unmount();
  });
});
