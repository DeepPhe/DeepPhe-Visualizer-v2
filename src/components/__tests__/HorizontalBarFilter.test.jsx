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

  describe("with 20 patients in a row", () => {
    let clientWidth;
    beforeEach(() => {
      clientWidth = jest.spyOn(Element.prototype, "clientWidth", "get");
    });
    afterEach(() => clientWidth.mockRestore());

    const renderRow = (width, props) => {
      clientWidth.mockReturnValue(width);
      const patientIds = Array.from({ length: 20 }, (_, index) => `PATIENT_${String.fromCharCode(65 + index)}`);
      return renderComponent(
        <HorizontalBarFilter
          title="Test"
          data={[{ label: "Group A", displayLabel: "Group A", value: 20, patientIds }]}
          inlinePatientIdsThreshold={20}
          {...props}
        />
      );
    };

    it("renders one dot per patient where they fit", () => {
      const { container, unmount } = renderRow(600);
      expect(container.querySelectorAll('circle[data-patient-dot="true"]')).toHaveLength(20);
      expect(container.querySelectorAll("circle.horizontal-bar-filter-patient-dot")).toHaveLength(20);
      unmount();
    });

    it("renders a plain bar that selects the value where the dots would touch", async () => {
      const onSelectionChange = jest.fn();
      const { container, unmount } = renderRow(260, { onSelectionChange, showBarBehindDots: true });
      expect(container.querySelectorAll('circle[data-patient-dot="true"]')).toHaveLength(0);
      expect(container.querySelector(".horizontal-bar-filter-patient-strip")).toBeNull();
      expect(container.querySelector(".horizontal-bar-filter-row-bar-behind-dots")).toBeNull();
      const bar = container.querySelector(".horizontal-bar-filter-row-bar");
      expect(Number(bar.getAttribute("width"))).toBeGreaterThan(0);
      expect(bar.textContent).not.toContain("dot");
      await clickAsync(container.querySelector(".horizontal-bar-filter-row-overlay"));
      expect(onSelectionChange).toHaveBeenCalledWith(["Group A"]);
      unmount();
    });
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

    // Two dots this close share one target, which lists their patients.
    const strip = container.querySelector(".horizontal-bar-filter-patient-strip");
    expect(strip).not.toBeNull();
    await clickAsync(strip);
    const item = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      (node) => node.textContent === "PATIENT_BRAVO"
    );
    await clickAsync(item);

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

function getLabelsIn(container, selector) {
  return Array.from(container.querySelectorAll(`${selector} .horizontal-bar-filter-row-overlay`)).map((node) =>
    node.getAttribute("data-row-label")
  );
}
const getSelectedLabels = (container) => getLabelsIn(container, ".horizontal-bar-filter-selected-section");
const getListLabels = (container) => getLabelsIn(container, ".horizontal-bar-filter-chart-viewport");
const getSelectedHeader = (container) =>
  container.querySelector(".horizontal-bar-filter-selected-header")?.textContent;
const without = (...labels) => LETTER_LABELS.filter((label) => !labels.includes(label));

async function pressKey(element, key) {
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    await Promise.resolve();
  });
}

describe("HorizontalBarFilter Selected container", () => {
  // 14 rows is 440px of chart, so a 240px viewport has to scroll.
  const SCROLLING_HEIGHT = 240;
  const render = (props = {}) =>
    renderComponent(
      <ControlledBarFilter title="Procedures" data={LETTER_ROWS} height={SCROLLING_HEIGHT} {...props} />
    );

  it("moves a clicked value into the container at once, outside the scrolling list", async () => {
    const { container, unmount } = render();
    expect(getSelectedHeader(container)).toBeUndefined();

    await clickAsync(getRowOverlay(container, "M"));

    expect(getSelectedHeader(container)).toBe("Selected (1)");
    expect(getSelectedLabels(container)).toEqual(["M"]);
    expect(getListLabels(container)).toEqual(without("M"));

    unmount();
  });

  it("moves a value back to its place in the list when it is clicked in the container", async () => {
    const { container, unmount } = render({ initialSelected: ["B", "M"] });

    await clickAsync(getRowOverlay(container, "B"));
    expect(getSelectedLabels(container)).toEqual(["M"]);
    expect(getListLabels(container)).toEqual(without("M"));

    await clickAsync(getRowOverlay(container, "M"));
    expect(getSelectedHeader(container)).toBeUndefined();
    expect(getListLabels(container)).toEqual(LETTER_LABELS);

    unmount();
  });

  it("keeps the active sort order in the container and in the list", () => {
    const { container, unmount } = render({ initialSelected: ["B", "M"], defaultSort: "alpha-desc" });

    expect(getSelectedLabels(container)).toEqual(["M", "B"]);
    expect(getListLabels(container)).toEqual(without("B", "M").reverse());

    unmount();
  });

  it("leaves a list that fits alone", () => {
    const { container, unmount } = render({
      data: LETTER_ROWS.slice(0, 5),
      initialSelected: ["C", "A"],
    });

    expect(getSelectedHeader(container)).toBeUndefined();
    expect(getListLabels(container)).toEqual(["A", "B", "C", "D", "E"]);

    unmount();
  });

  it("moves a value's whole hierarchy group and counts only the selected values", () => {
    const { container, unmount } = render({
      data: [
        { label: "Stage I", value: 5, _isRolledUp: true, _expandable: true, _isExpandedParent: true },
        { label: "Stage IA", value: 2, _isChild: true },
        { label: "Stage IB", value: 3, _isChild: true },
        ...LETTER_ROWS.slice(0, 11),
      ],
      initialSelected: ["Stage IB"],
    });

    expect(getSelectedLabels(container)).toEqual(["Stage I", "Stage IA", "Stage IB"]);
    expect(getSelectedHeader(container)).toBe("Selected (1)");
    expect(getListLabels(container)).toEqual(LETTER_LABELS.slice(0, 11));

    unmount();
  });

  it("keeps selected values in the container when a search does not match them", () => {
    const { container, unmount } = render({ initialSelected: ["M"], listedLabels: ["A", "B"] });

    expect(getSelectedLabels(container)).toEqual(["M"]);
    expect(getListLabels(container)).toEqual(["A", "B"]);

    unmount();
  });

  it("starts a new search at its first match, but stays put when a value is picked from it", async () => {
    let search;
    function Harness() {
      const [listedLabels, setListedLabels] = React.useState(null);
      search = setListedLabels;
      return <ControlledBarFilter data={LETTER_ROWS} height={SCROLLING_HEIGHT} listedLabels={listedLabels} />;
    }
    const { container, unmount } = renderComponent(<Harness />);
    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");

    viewport.scrollTop = 150;
    await act(async () => search(LETTER_LABELS.slice(0, 12)));
    expect(viewport.scrollTop).toBe(0);

    viewport.scrollTop = 90;
    await act(async () => search(LETTER_LABELS.slice(0, 12)));
    expect(viewport.scrollTop).toBe(90);

    unmount();
  });

  it("says so when nothing is left to list", () => {
    const emptyMessage = (props) => {
      const { container, unmount } = render(props);
      const text = container.querySelector(".horizontal-bar-filter-list-empty")?.textContent;
      unmount();
      return text;
    };

    expect(emptyMessage({ listedLabels: [] })).toBe("No matching values.");
    expect(emptyMessage({ listedLabels: ["M"], initialSelected: ["M"] })).toBe("No other matching values.");
    expect(emptyMessage({ initialSelected: LETTER_LABELS })).toBe("All values are selected.");
  });

  it("ignores the second click of a double-click when another row has moved under it", async () => {
    const { container, unmount } = render();
    const clickWithDetail = async (label, detail) => {
      await act(async () => {
        getRowOverlay(container, label).dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
        await Promise.resolve();
      });
    };

    await clickWithDetail("M", 1);
    await clickWithDetail("L", 2);
    expect(getSelectedLabels(container)).toEqual(["M"]);

    await clickWithDetail("L", 1);
    expect(getSelectedLabels(container)).toEqual(["L", "M"]);

    unmount();
  });

  it("holds the rows after a clicked one still on screen", async () => {
    const { container, unmount } = render();
    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    viewport.scrollTop = 150;

    // The container opens two rows tall and one row leaves the list above "H".
    await clickAsync(getRowOverlay(container, "G"));
    expect(viewport.scrollTop).toBe(180);
    // From then on it grows by the row that leaves, so nothing needs to scroll.
    await clickAsync(getRowOverlay(container, "I"));
    expect(viewport.scrollTop).toBe(180);

    unmount();
  });

  it("shows every selected value as a chip once they no longer fit as rows", async () => {
    const { container, unmount } = render({ initialSelected: ["A", "B", "C"] });
    expect(container.querySelector(".horizontal-bar-filter-selected-chips")).toBeNull();

    await clickAsync(getRowOverlay(container, "M"));
    await clickAsync(getRowOverlay(container, "N"));
    expect(container.querySelector(".horizontal-bar-filter-selected-chips")).not.toBeNull();
    expect(getSelectedHeader(container)).toBe("Selected (5)");
    expect(getSelectedLabels(container).sort()).toEqual(["A", "B", "C", "M", "N"]);

    // A chip takes its value back out of the filter.
    const chip = getRowOverlay(container, "M");
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(chip.getAttribute("aria-label")).toBe("M: 13 patients with this value. Selected.");
    await clickAsync(chip);
    expect(getSelectedLabels(container)).not.toContain("M");
    expect(getListLabels(container)).toContain("M");

    unmount();
  });

  it.each([
    [300, "Scroll to see all"],
    [100, undefined],
  ])("says to scroll only when some chips are out of view (%ipx of chips in 100px)", (contentHeight, hint) => {
    const isScroller = (node) => node.classList.contains("horizontal-bar-filter-selected-chips");
    const scrollHeight = jest.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function get() {
      return isScroller(this) ? contentHeight : 0;
    });
    const clientHeight = jest.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function get() {
      return isScroller(this) ? 100 : 0;
    });
    try {
      const { container, unmount } = render({ initialSelected: LETTER_LABELS.slice(0, 8) });
      expect(container.querySelector(".horizontal-bar-filter-selected-chips")).not.toBeNull();
      expect(container.querySelector(".horizontal-bar-filter-selected-scroll-hint")?.textContent).toBe(hint);
      unmount();
    } finally {
      scrollHeight.mockRestore();
      clientHeight.mockRestore();
    }
  });

  it.each(["Enter", " "])("keeps focus on a value toggled with %p", async (key) => {
    // More than 30 rows are virtualized: only those near the scroll position render.
    const labels = Array.from({ length: 40 }, (_, index) => `Row ${String(index + 1).padStart(2, "0")}`);
    const { container, unmount } = render({
      data: labels.map((label, index) => ({ label, value: index + 1 })),
    });
    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    await act(async () => {
      viewport.scrollTop = 900;
      viewport.dispatchEvent(new Event("scroll"));
      await Promise.resolve();
    });
    await waitFor(() => expect(getRowOverlay(container, "Row 35")).not.toBeNull());

    await focusAsync(getRowOverlay(container, "Row 35"));
    await pressKey(getRowOverlay(container, "Row 35"), key);
    await waitFor(() => expect(document.activeElement?.getAttribute("data-row-label")).toBe("Row 35"));
    expect(getSelectedLabels(container)).toEqual(["Row 35"]);

    // Removed while the list is elsewhere: the list scrolls back to it.
    await act(async () => {
      viewport.scrollTop = 0;
      viewport.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await pressKey(getRowOverlay(container, "Row 35"), key);
    await waitFor(() => expect(document.activeElement?.getAttribute("data-row-label")).toBe("Row 35"));
    expect(getSelectedHeader(container)).toBeUndefined();
    expect(viewport.scrollTop).toBeGreaterThan(700);

    unmount();
  });
});

describe("HorizontalBarFilter selected values kept in place", () => {
  const render = (props = {}) =>
    renderComponent(
      <ControlledBarFilter title="Procedures" data={LETTER_ROWS} height={240} keepSelectedInPlace {...props} />
    );
  const getChips = (container) => [...container.querySelectorAll(".horizontal-bar-filter-selected-chip")];
  const getChipLabels = (container) => getChips(container).map((chip) => chip.getAttribute("data-row-label"));
  const getChip = (container, label) =>
    getChips(container).find((chip) => chip.getAttribute("data-row-label") === label);
  const getListRow = (container, label) =>
    [...container.querySelectorAll(".horizontal-bar-filter-svg .horizontal-bar-filter-row-overlay")].find(
      (row) => row.getAttribute("data-row-label") === label
    );

  it("leaves a clicked value where it is and names it under the list", async () => {
    const { container, unmount } = render();
    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    viewport.scrollTop = 150;
    const rowTop = getListRow(container, "G").getAttribute("y");
    expect(getChips(container)).toHaveLength(0);

    await clickAsync(getListRow(container, "G"));

    expect(getListLabels(container)).toEqual(LETTER_LABELS);
    expect(getListRow(container, "G").getAttribute("y")).toBe(rowTop);
    expect(getListRow(container, "G").getAttribute("aria-pressed")).toBe("true");
    expect(viewport.scrollTop).toBe(150);
    expect(getSelectedHeader(container)).toBeUndefined();
    expect(getChipLabels(container)).toEqual(["G"]);
    expect(container.querySelector(".horizontal-bar-filter-selected-strip").getAttribute("aria-label")).toBe(
      "Selected values, Procedures"
    );

    unmount();
  });

  it("names every selected value, in the order they were picked", async () => {
    const { container, unmount } = render();
    const picks = ["M", "B", "K", "A", "N", "C", "H"];
    for (const label of picks) {
      await clickAsync(getListRow(container, label));
    }

    expect(getChipLabels(container)).toEqual(picks);
    expect(getListLabels(container)).toEqual(LETTER_LABELS);

    unmount();
  });

  it("shows the count of the value's row beside a selected value", () => {
    const { container, unmount } = render({
      data: LETTER_ROWS.map((row) => (row.label === "B" ? { ...row, value: 119, includedValue: 40 } : row)),
      initialSelected: ["B", "Stage IA"],
    });
    expect(getChip(container, "B").textContent).toContain("40 of 119");
    // A value without a row has no count to show, which is not a count of 0.
    expect(getChip(container, "Stage IA").textContent).not.toMatch(/\d/);
    expect(getChip(container, "Stage IA").getAttribute("aria-label")).toBe("Stage IA. Selected.");
    unmount();
  });

  it("has nothing under a list that fits, where every selected row is on screen", () => {
    const { container, unmount } = render({ data: LETTER_ROWS.slice(0, 5), initialSelected: ["C"] });
    expect(getChips(container)).toHaveLength(0);
    unmount();
  });

  it("names a selected value that has no row, such as one in a folded group", () => {
    const { container, unmount } = render({ initialSelected: ["Stage IA"] });
    expect(getChipLabels(container)).toEqual(["Stage IA"]);
    unmount();
  });

  it("removes a value with its chip and moves the keyboard focus to the next one", async () => {
    const { container, unmount } = render({ initialSelected: ["B", "M", "D"] });

    await focusAsync(getChip(container, "M"));
    await pressKey(getChip(container, "M"), "Enter");
    expect(getChipLabels(container)).toEqual(["B", "D"]);
    expect(getListRow(container, "M").getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(getChip(container, "D"));

    // After the last chip the one before it takes the focus, then the list.
    await pressKey(getChip(container, "D"), " ");
    expect(document.activeElement).toBe(getChip(container, "B"));
    await pressKey(getChip(container, "B"), "Enter");
    expect(getChips(container)).toHaveLength(0);
    expect(document.activeElement).toBe(getListRow(container, "A"));

    unmount();
  });

  it("ignores the second click of a double-click on a chip, which lands on the next chip", async () => {
    const { container, unmount } = render({ initialSelected: ["B", "M", "D"] });
    const clickChip = (label, detail) =>
      act(async () => {
        getChip(container, label).dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
        await Promise.resolve();
      });

    await clickChip("B", 1);
    await clickChip("M", 2);
    expect(getChipLabels(container)).toEqual(["M", "D"]);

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

  // Both modes: "20 of 500" is a short solid bar in front of an outlined bar for the 500.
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

describe("HorizontalBarFilter list end and total", () => {
  const rowCountText = (container) => container.querySelector(".horizontal-bar-filter-rows-shown")?.textContent;
  const totalText = (container) => container.querySelector(".horizontal-bar-filter-total-count")?.textContent;
  const explanation = (container) =>
    container.querySelector(".horizontal-bar-filter-total-explanation")?.textContent;

  it("says how many of its rows a scrolling list shows, and keeps saying it on scroll", async () => {
    const { container, unmount } = renderComponent(<HorizontalBarFilter data={LETTER_ROWS} height={240} />);
    const before = rowCountText(container);
    const [, shown, all] = before.match(/(\d+) of (\d+) rows shown, scroll for the rest/);
    expect(Number(all)).toBe(LETTER_ROWS.length);
    expect(Number(shown)).toBeGreaterThan(0);
    expect(Number(shown)).toBeLessThan(LETTER_ROWS.length);

    const viewport = container.querySelector(".horizontal-bar-filter-chart-viewport");
    await act(async () => {
      viewport.scrollTop = 1000;
      viewport.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(rowCountText(container)).toBe(before);
    unmount();
  });

  it("gives no row count when the list shows everything", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter data={LETTER_ROWS.slice(0, 3)} height={240} />
    );
    expect(rowCountText(container)).toBeUndefined();
    unmount();
  });

  it("adds up the counts and says why the total is not the number of patients", () => {
    const rows = [
      { label: "Left", value: 238, includedValue: 18 },
      { label: "Right", value: 200, includedValue: 9 },
    ];
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter data={rows} height={240} patientCount={500} patientsWithValue={420} />
    );
    expect(totalText(container)).toBe("27 of 438");
    expect(explanation(container)).toBe("Some have none, some more than one");
    unmount();
  });

  it("explains nothing when the total is the number of patients", () => {
    const { container, unmount } = renderComponent(
      <HorizontalBarFilter data={[{ label: "Female", value: 500 }]} height={240} patientCount={500} patientsWithValue={500} />
    );
    expect(totalText(container)).toBe("500");
    expect(explanation(container)).toBeUndefined();
    unmount();
  });
});
