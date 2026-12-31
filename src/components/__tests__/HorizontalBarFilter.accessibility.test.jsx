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

  it("gives a row of crowded dots one target that lists its patients (WCAG 2.5.8)", async () => {
    // Wide enough for 20 dots side by side, but not for 20 targets.
    const clientWidth = jest.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(500);
    const onOpenPatientDocumentView = jest.fn();
    const patientIds = Array.from({ length: 20 }, (_unused, index) => `P${index + 1}`);
    const { container, unmount } = renderFilter({
      data: [
        { label: "A", displayLabel: "A", value: 20, patientIds },
        { label: "B", displayLabel: "B", value: 1, patientIds: ["Q1"] },
      ],
      selectedValues: [],
      onOpenPatientDocumentView,
    });
    // Every dot is drawn, but only the one with room around it is a target.
    expect(container.querySelectorAll("[data-patient-dot]")).toHaveLength(21);
    const dots = container.querySelectorAll(".horizontal-bar-filter-patient-dot-hitbox");
    expect(dots).toHaveLength(1);
    expect(Number(dots[0].getAttribute("r"))).toBeGreaterThanOrEqual(12);

    const strip = container.querySelector(".horizontal-bar-filter-patient-strip");
    expect(strip.getAttribute("aria-label")).toBe("20 patients with A. Choose a patient.");
    expect(Number(strip.getAttribute("height"))).toBeGreaterThanOrEqual(24);

    // A click opens the list on the nearest dot's patient.
    const trackStart = Number(container.querySelector("[data-patient-dot]").getAttribute("cx"));
    const fifth = Number(container.querySelectorAll("[data-patient-dot]")[4].getAttribute("cx"));
    const left = Number(strip.getAttribute("x"));
    strip.getBoundingClientRect = () => ({ left, width: Number(strip.getAttribute("width")) });
    expect(fifth).toBeGreaterThan(trackStart);
    fire(strip, "click", { clientX: fifth });
    await wait(300);
    const items = [...document.body.querySelectorAll('[role="menuitem"]')];
    expect(items.map((item) => item.textContent)).toEqual(patientIds);
    expect(document.activeElement.textContent).toBe("P5");
    fire(document.activeElement, "click");
    expect(onOpenPatientDocumentView).toHaveBeenCalledWith("P5");
    unmount();
    clientWidth.mockRestore();
  });

  it("lets the keyboard scroll a long list of unavailable values (WCAG 2.1.1)", () => {
    const makeRows = (availableValue) =>
      Array.from({ length: 40 }, (_unused, index) => ({
        label: `V${index}`,
        displayLabel: `V${index}`,
        value: 4,
        includedValue: availableValue,
        availableValue,
      }));
    const unavailable = renderFilter({ data: makeRows(0), selectedValues: [], height: 200 });
    const list = unavailable.container.querySelector(".horizontal-bar-filter-chart-viewport");
    expect(list.getAttribute("tabindex")).toBe("0");
    expect(list.getAttribute("aria-label")).toBe("Test values. Scroll with the arrow keys.");
    unavailable.unmount();

    // Where a value takes the focus, the list is no extra stop.
    const available = renderFilter({ data: makeRows(2), selectedValues: [], height: 200 });
    expect(
      available.container.querySelector(".horizontal-bar-filter-chart-viewport").hasAttribute("tabindex")
    ).toBe(false);
    available.unmount();
  });

  it("keeps the focused value when it is scrolled out of view (WCAG 2.4.3)", async () => {
    const data = Array.from({ length: 80 }, (_unused, index) => ({
      label: `V${String(index).padStart(2, "0")}`,
      displayLabel: `V${String(index).padStart(2, "0")}`,
      value: 30,
    }));
    const { container, unmount } = renderFilter({ data, selectedValues: [], height: 200 });
    const first = container.querySelector('[data-row-label="V00"]');
    act(() => first.focus());
    const list = container.querySelector(".horizontal-bar-filter-chart-viewport");
    list.scrollTop = 1500;
    act(() => {
      list.dispatchEvent(new Event("scroll", { bubbles: true }));
    });
    await wait(50);
    expect(container.querySelector('[data-row-label="V50"]')).not.toBeNull();
    expect(container.querySelector('[data-row-label="V20"]')).toBeNull();
    expect(document.activeElement).toBe(first);
    unmount();
  });

  it("scrolls a long patient summary with Page Down and Page Up (WCAG 2.1.1)", async () => {
    const size = (name, value) => jest.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(value);
    const spies = [size("scrollHeight", 900), size("clientHeight", 300)];
    const { dot, unmount } = renderFilter();
    fire(dot, "mouseover");
    await wait(250);
    await wait(50);
    const card = getSummary().querySelector(".MuiPaper-root");
    expect(card.textContent).toContain("Page Down for more");
    const press = (key) =>
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      });
    press("PageDown");
    expect(card.scrollTop).toBe(240);
    press("PageUp");
    expect(card.scrollTop).toBe(0);
    unmount();
    spies.forEach((spy) => spy.mockRestore());
  });

  it("puts a row's label above the row for the keyboard, and at the pointer for the mouse", async () => {
    const { container, unmount } = renderFilter();
    const row = container.querySelector('.horizontal-bar-filter-row-overlay[data-row-label="A"]');
    row.getBoundingClientRect = () => ({
      x: 300, y: 400, left: 300, top: 400, right: 500, bottom: 430, width: 200, height: 30,
    });
    const getLabel = () => document.body.querySelector('[role="tooltip"].MuiTooltip-popper');
    row.matches = () => true;
    act(() => row.focus());
    await wait(250);

    // At the row, not at the corner of the page. jsdom has no widths, so it is not centered here.
    expect(getLabel().style.transform).toContain("translate(300px, 400px)");

    act(() => row.blur());
    await wait(500);
    await wait(500);
    expect(getLabel()).toBeNull();

    fire(row, "mousemove", { clientX: 350, clientY: 410 });
    fire(row, "mouseover", { clientX: 350, clientY: 410 });
    await wait(250);
    expect(getLabel().style.transform).toContain("translate(350px, 410px)");
    unmount();
  });
});
