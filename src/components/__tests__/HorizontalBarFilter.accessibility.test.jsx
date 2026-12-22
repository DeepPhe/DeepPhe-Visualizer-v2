/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import HorizontalBarFilter from "../HorizontalBarFilter";

const SUMMARY = { patientId: "P1", docCount: 2, activeDx: [{ name: "Carcinoma", docFreq: 1 }] };

function renderFilter(props = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() =>
    root.render(
      <HorizontalBarFilter
        title="Test"
        data={[
          { label: "A", displayLabel: "A", value: 1, patientIds: ["P1"] },
          { label: "B", displayLabel: "B", value: 4, includedValue: 0, availableValue: 0 },
        ]}
        selectedValues={["A"]}
        onSelectionChange={jest.fn()}
        onOpenPatientDocumentView={jest.fn()}
        getPatientSummary={jest.fn().mockResolvedValue(SUMMARY)}
        inlinePatientIdsThreshold={20}
        {...props}
      />
    )
  );
  return {
    container,
    dot: container.querySelector(".horizontal-bar-filter-patient-dot-hitbox"),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

const wait = (ms) => act(async () => jest.advanceTimersByTime(ms));
const fire = (element, type, init) =>
  act(() => {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }));
  });
const getSummary = () => document.body.querySelector('[role="tooltip"].MuiPopper-root');
const pressEscape = () =>
  act(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });

describe("HorizontalBarFilter accessibility", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it("opens the patient summary on focus, describes the dot with it, and closes it on Escape", async () => {
    const { dot, unmount } = renderFilter();
    // jsdom does not count focus() as keyboard focus.
    dot.matches = () => true;
    act(() => dot.focus());
    await wait(250);

    expect(getSummary().textContent).toContain("Patient P1");
    expect(dot.getAttribute("aria-describedby")).toBe(getSummary().id);

    pressEscape();
    await wait(400);
    expect(getSummary()).toBeNull();
    expect(document.activeElement).toBe(dot);
    unmount();
  });

  it("keeps the summary open while the pointer is on it", async () => {
    const { dot, unmount } = renderFilter();
    fire(dot, "mouseover");
    await wait(250);
    const summary = getSummary();
    expect(summary).not.toBeNull();

    fire(dot, "mouseout", { relatedTarget: document.body });
    await wait(100);
    fire(summary, "mouseover");
    await wait(2000);
    expect(getSummary()).not.toBeNull();

    fire(summary, "mouseout", { relatedTarget: document.body });
    await wait(400);
    expect(getSummary()).toBeNull();
    unmount();
  });

  it("closes the summary once the pointer has left the dot", async () => {
    const { dot, unmount } = renderFilter();
    fire(dot, "mouseover");
    await wait(250);
    fire(dot, "mouseout", { relatedTarget: document.body });
    await wait(400);
    expect(getSummary()).toBeNull();
    unmount();
  });

  it("keeps the button role on a value that can't be chosen", () => {
    const { container, unmount } = renderFilter();
    const row = container.querySelector('.horizontal-bar-filter-row-overlay[data-row-label="B"]');
    expect(row.getAttribute("role")).toBe("button");
    expect(row.getAttribute("aria-disabled")).toBe("true");
    expect(row.hasAttribute("tabindex")).toBe(false);
    unmount();
  });

  it("draws unselected dots at full strength, with a 24 px target where there is room", () => {
    const { container, dot, unmount } = renderFilter({ selectedValues: ["B"] });
    expect(container.querySelector(".horizontal-bar-filter-patient-dot").getAttribute("fill-opacity")).toBe("1");
    expect(Number(dot.getAttribute("r")) * 2).toBeGreaterThanOrEqual(24);
    unmount();
  });

  it("gives the expand arrow a target 24 px wide", () => {
    const { container, unmount } = renderFilter({
      data: [{ label: "A", displayLabel: "A", value: 9, _expandable: true }],
      selectedValues: [],
      onRowToggleExpand: jest.fn(),
    });
    const hitbox = container.querySelector(".horizontal-bar-filter-row-expand-hitbox");
    expect(Number(hitbox.getAttribute("width"))).toBeGreaterThanOrEqual(24);
    unmount();
  });
});
