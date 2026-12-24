/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider, getContrastRatio } from "@mui/material/styles";
import PatientDocumentsCard, {
  getTimelineSvgColors,
  resolveResponsiveTickCount,
} from "../PatientDocumentsCard";
import { getEpisodeMarkerPath } from "../timeline/EpisodeMarker";
import { EPISODE_COLORS, EPISODE_ORDER } from "../../../utils/patientView/timelineChartLayout";
import { THEME_OPTIONS, getThemeByKey } from "../../../themes";
import { transformDocumentTimeline } from "../../../utils/patientView/transformDocumentTimeline";
import { WCAG_AA_TEXT_CONTRAST, WCAG_UI_CONTRAST } from "../../../utils/colorContrast";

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

function buildTimelineData() {
  return transformDocumentTimeline({
    patientId: "patient-1",
    patientName: "Patient One",
    documents: [
      {
        id: "doc-1",
        name: "Document One",
        date: "202503161030",
        type: "Clinical note",
        episode: "Diagnostic",
      },
      {
        id: "doc-2",
        name: "Document Two",
        date: "202503161230",
        type: "Clinical note",
        episode: "Diagnostic",
      },
      {
        id: "doc-3",
        name: "Document Three",
        date: "202503171000",
        type: "Radiology report",
        episode: "Pre-diagnostic",
      },
    ],
  });
}

function buildCollapsedTimelineData() {
  return transformDocumentTimeline({
    patientId: "patient-collapsed",
    patientName: "Collapsed Patient",
    documents: [
      {
        id: "patient-collapsed_16032025025912_D_1",
        name: "Document One",
        date: "202503160259",
        type: "Clinical note",
        episode: "unknown",
      },
      {
        id: "patient-collapsed_16032025025912_D_2",
        name: "Document Two",
        date: "202503160259",
        type: "Clinical note",
        episode: "unknown",
      },
    ],
  });
}

const TIMELINE_THEME_BACKGROUNDS = {
  obsidian: "#1A2332",
  vapor: "#161425",
  govuk: "#F8FAFB",
};

describe("PatientDocumentsCard", () => {
  it("reduces date tick density as the available plot width narrows", () => {
    expect(resolveResponsiveTickCount(1064, 7)).toBe(7);
    expect(resolveResponsiveTickCount(704, 7)).toBe(5);
    expect(resolveResponsiveTickCount(364, 7)).toBe(3);
    expect(resolveResponsiveTickCount(588, 4)).toBe(4);
  });

  it("renders a graphical timeline with document points", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );

    const svg = container.querySelector('svg[aria-label="Patient document timeline chart"]');
    expect(svg).not.toBeNull();
    expect(container.querySelectorAll(".patient-timeline-point")).toHaveLength(3);
    expect(container.querySelectorAll("select")).toHaveLength(0);

    // Height is content-sized: plotTop(8) + rows(2) * rowHeight(32) + axis
    // footer(28) + gap(6) + overview strip for 2 rows(52), plus one stackSpacing(16)
    // because the two clinical notes overlap and stack in their lane.
    const viewBox = svg.getAttribute("viewBox").split(" ").map(Number);
    expect(viewBox[3]).toBe(174);

    const sliderHandle = container.querySelector("[data-testid='document-timeline-slider-end']");
    const handleCoordinates = sliderHandle
      .getAttribute("d")
      .match(/-?\d+(?:\.\d+)?/g)
      .map(Number);
    const handleMaxY = Math.max(...handleCoordinates.filter((_, index) => index % 2 === 1));
    expect(handleMaxY).toBeLessThanOrEqual(viewBox[3] - 1);

    unmount();
  });

  it("defines timeline contrast backgrounds for every configured theme", () => {
    expect(Object.keys(TIMELINE_THEME_BACKGROUNDS).sort()).toEqual(
      THEME_OPTIONS.map(({ key }) => key).sort()
    );
  });

  it("uses WCAG-readable SVG colors in all configured themes", () => {
    THEME_OPTIONS.forEach(({ key }) => {
      const theme = getThemeByKey(key);
      const background = TIMELINE_THEME_BACKGROUNDS[key];
      const colors = getTimelineSvgColors(theme);

      expect(getContrastRatio(colors.textColor, background)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_CONTRAST
      );
      expect(getContrastRatio(colors.axisColor, background)).toBeGreaterThanOrEqual(
        WCAG_UI_CONTRAST
      );
      expect(getContrastRatio(colors.eventRelatedStrokeColor, background)).toBeGreaterThanOrEqual(
        WCAG_UI_CONTRAST
      );
      expect(getContrastRatio(colors.docCountBadgeText, colors.docCountBadgeBackground)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_CONTRAST
      );
    });
  });

  it("renders timeline labels with each theme's contrast colors", () => {
    THEME_OPTIONS.forEach(({ key }) => {
      const theme = getThemeByKey(key);
      const { container, unmount } = renderComponent(
        <ThemeProvider theme={theme}>
          <PatientDocumentsCard timelineData={buildTimelineData()} />
        </ThemeProvider>
      );

      const rowLabel = container.querySelector(".patient-timeline-row-label");
      const tickLabel = container.querySelector(".patient-timeline-tick-label");
      const axisTitle = container.querySelector(".patient-timeline-axis-title");

      expect(rowLabel.getAttribute("fill")).toBe(theme.palette.text.secondary);
      expect(tickLabel.getAttribute("fill")).toBe(theme.palette.text.secondary);
      expect(axisTitle.getAttribute("fill")).toBe(theme.palette.text.secondary);

      unmount();
    });
  });

  it("puts no text under the chart: no selected document, no date range (#24, #65)", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} selectedDocumentId="doc-1" />
    );
    expect(container.textContent).not.toContain("Selected:");
    expect(container.textContent).not.toContain("Showing the full range");
    const chart = container.querySelector('svg[aria-label="Patient document timeline chart"]');
    const trailing = [];
    for (let next = chart.parentElement.nextElementSibling; next; next = next.nextElementSibling) {
      trailing.push(next.textContent);
    }
    // Only the screen-reader instructions follow the chart.
    expect(trailing).toHaveLength(1);
    expect(trailing[0]).toContain("Click a point");
    unmount();
  });

  it("selects a document when its timeline point is clicked", () => {
    const onSelectDocument = jest.fn();
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} onSelectDocument={onSelectDocument} />
    );

    const point = container.querySelector('.patient-timeline-point[data-document-id="doc-2"]');
    expect(point).not.toBeNull();

    act(() => {
      point.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(onSelectDocument).toHaveBeenCalledWith("doc-2");
    unmount();
  });

  it("draws every hit area under the dots, so a stacked dot opens its own document", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );
    const circles = [
      ...container.querySelectorAll(".patient-timeline-point-hitbox, .patient-timeline-point"),
    ].map((node) => node.getAttribute("class"));
    const firstPoint = circles.indexOf("patient-timeline-point");

    expect(firstPoint).toBe(3);
    expect(circles.slice(firstPoint)).toEqual(Array(3).fill("patient-timeline-point"));
    unmount();
  });

  it("draws no rings and no ring key, while the open document's dot stays larger", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard
        timelineData={buildTimelineData()}
        selectedDocumentId="doc-1"
        relatedDocumentIds={["doc-1", "doc-2"]}
        eventRelatedDocumentIds={["doc-2"]}
      />
    );
    const point = (id) => container.querySelector(`[data-document-id="${id}"].patient-timeline-point`);

    expect(container.querySelector(".patient-timeline-relevant-ring")).toBeNull();
    expect(
      container.querySelectorAll(
        "svg[aria-label='Patient document timeline chart'] circle:not(.patient-timeline-point-hitbox)[stroke]"
      )
    ).toHaveLength(0);
    expect(container.querySelector("[data-testid='document-timeline-ring-key']")).toBeNull();
    expect(container.textContent).not.toMatch(/Rings:|Open in viewer|Relevant document/);
    // The episode key stays in the header, beside the title (#26).
    expect(
      container
        .querySelector(".MuiCardHeader-content")
        .querySelector("[data-testid='document-timeline-episode-key']")
    ).not.toBeNull();
    // A relevant dot looks like any other; the open one is larger and has an outline around it.
    expect(point("doc-2").getAttribute("stroke-width")).toBe("1");
    expect(point("doc-1").getAttribute("d")).not.toBe(point("doc-2").getAttribute("d"));
    const outlines = container.querySelectorAll(".patient-timeline-selected-outline");
    expect(outlines).toHaveLength(1);
    expect(outlines[0].getAttribute("d")).toBe(point("doc-1").getAttribute("d"));
    unmount();
  });

  it("zooms from the compact date range slider and syncs reset", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard
        timelineData={buildTimelineData()}
        eventRelatedDocumentIds={["doc-2"]}
      />
    );

    const readSpread = () => {
      const xs = [...container.querySelectorAll(".patient-timeline-point")].map((circle) =>
        Number(circle.getAttribute("data-x"))
      );
      return Math.max(...xs) - Math.min(...xs);
    };
    const selection = () => container.querySelector("[data-testid='document-timeline-slider-selection']");

    const baselineSpread = readSpread();
    const baselineSelectionWidth = Number(selection().getAttribute("width"));
    const endHandle = container.querySelector("[data-testid='document-timeline-slider-end']");
    const selectionEndX =
      Number(selection().getAttribute("x")) + Number(selection().getAttribute("width"));

    act(() => {
      endHandle.dispatchEvent(
        new MouseEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: selectionEndX,
        })
      );
      window.dispatchEvent(
        new MouseEvent("pointermove", {
          bubbles: true,
          cancelable: true,
          clientX: selectionEndX - baselineSelectionWidth / 2,
        })
      );
      window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, cancelable: true }));
    });

    expect(readSpread()).toBeGreaterThan(baselineSpread + 1);
    expect(Number(selection().getAttribute("width"))).toBeLessThan(baselineSelectionWidth);

    act(() => {
      container
        .querySelector('[aria-label="Reset timeline zoom"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(readSpread()).toBeCloseTo(baselineSpread, 3);
    expect(Number(selection().getAttribute("width"))).toBeCloseTo(baselineSelectionWidth, 3);

    unmount();
  });

  it("supports keyboard control for the compact date range slider", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );

    const selection = () => container.querySelector("[data-testid='document-timeline-slider-selection']");
    const endHandle = () => container.querySelector("[data-testid='document-timeline-slider-end']");
    const baselineSelectionWidth = Number(selection().getAttribute("width"));

    expect(selection().getAttribute("role")).toBe("slider");
    expect(selection().getAttribute("aria-label")).toBe("Pan document timeline date range");
    expect(selection().getAttribute("aria-valuetext")).toContain(" to ");
    expect(endHandle().getAttribute("role")).toBe("slider");
    expect(endHandle().getAttribute("aria-label")).toBe("End of document timeline date range");

    act(() => {
      endHandle().dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "ArrowLeft",
        })
      );
    });

    expect(Number(selection().getAttribute("width"))).toBeLessThan(baselineSelectionWidth);
    expect(Number(endHandle().getAttribute("aria-valuenow"))).toBeLessThan(1000);

    unmount();
  });

  it("spreads timeline points along the date axis when zoomed in, and restores on reset", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );

    const readSpread = () => {
      const xs = [...container.querySelectorAll(".patient-timeline-point")].map((circle) =>
        Number(circle.getAttribute("data-x"))
      );
      return Math.max(...xs) - Math.min(...xs);
    };

    const baselineSpread = readSpread();
    expect(baselineSpread).toBeGreaterThan(0);

    const zoomInButton = container.querySelector('[aria-label="Zoom in timeline"]');
    expect(zoomInButton).not.toBeNull();

    act(() => {
      zoomInButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(readSpread()).toBeGreaterThan(baselineSpread + 1);

    const resetButton = container.querySelector('[aria-label="Reset timeline zoom"]');
    act(() => {
      resetButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(readSpread()).toBeCloseTo(baselineSpread, 3);

    unmount();
  });

  it("leaves wheel gestures available for native scrolling instead of zooming", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );

    const svg = container.querySelector('svg[aria-label="Patient document timeline chart"]');
    const wheelEvent = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaY: -120,
    });

    act(() => {
      svg.dispatchEvent(wheelEvent);
    });

    expect(wheelEvent.defaultPrevented).toBe(false);
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("Scrolling moves through the patient view.");

    unmount();
  });

  describe("overview strip", () => {
    // Spread across 14 months and two calendar years, like a real patient.
    function buildLongTimelineData() {
      return transformDocumentTimeline({
        patientId: "patient-long",
        patientName: "Patient Long",
        documents: [
          ["doc-a", "201001250900", "Clinical note"],
          ["doc-b", "201006151000", "Surgical pathology"],
          ["doc-c", "201011221100", "Clinical note"],
          ["doc-d", "201012091200", "Radiology report"],
          ["doc-e", "201101311300", "Surgical pathology"],
          ["doc-f", "201102270900", "Clinical note"],
        ].map(([id, date, type]) => ({ id, name: id, date, type, episode: "Diagnostic" })),
      });
    }

    const byTestId = (container, testId) => container.querySelector(`[data-testid='${testId}']`);
    const texts = (nodes) => [...nodes].map((node) => node.textContent);
    const pointer = (type, clientX) =>
      new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX });

    function dragHandle(container, handleTestId, fromX, toX) {
      act(() => {
        byTestId(container, handleTestId).dispatchEvent(pointer("pointerdown", fromX));
        window.dispatchEvent(pointer("pointermove", toX));
        window.dispatchEvent(pointer("pointerup", toX));
      });
    }

    function readWindow(container) {
      const selection = byTestId(container, "document-timeline-slider-selection");
      const x = Number(selection.getAttribute("x"));
      return { x, end: x + Number(selection.getAttribute("width")) };
    }

    it("keeps the overview axis's end labels fixed while the detail axis follows the handles", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );

      const overviewLabels = () =>
        texts(
          byTestId(container, "document-timeline-overview-axis").querySelectorAll("text")
        );
      const detailLabels = () =>
        texts(byTestId(container, "document-timeline-detail-axis").querySelectorAll("text"));

      const initialOverview = overviewLabels();
      const initialDetail = detailLabels();
      expect(initialOverview[0]).toBe("Jan 2010");
      expect(initialOverview[initialOverview.length - 1]).toBe("Mar 2011");
      // At 100% the handle labels would repeat those end labels.
      expect(byTestId(container, "document-timeline-slider-start-label")).toBeNull();

      const { x, end } = readWindow(container);
      const width = end - x;
      dragHandle(container, "document-timeline-slider-start", x, x + width * 0.7);
      dragHandle(container, "document-timeline-slider-end", end, end - width * 0.1);

      expect(overviewLabels()).toEqual(initialOverview);
      expect(detailLabels()).not.toEqual(initialDetail);

      // The detail axis's end labels and the handle labels name the same dates.
      const startLabel = byTestId(container, "document-timeline-slider-start-label");
      const endLabel = byTestId(container, "document-timeline-slider-end-label");
      expect(startLabel.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}, 2010$/);
      expect(endLabel.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}, 2011$/);
      const detail = detailLabels();
      expect(startLabel.textContent.startsWith(detail[0])).toBe(true);
      expect(endLabel.textContent.startsWith(detail[detail.length - 1])).toBe(true);
      expect(
        byTestId(container, "document-timeline-slider-start").getAttribute("aria-valuetext")
      ).toBe(startLabel.textContent);

      unmount();
    });

    it("never lets the handles cross, by pointer or keyboard", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );

      const { x, end } = readWindow(container);
      dragHandle(container, "document-timeline-slider-start", x, end + 200);
      const afterDrag = readWindow(container);
      expect(afterDrag.x).toBeLessThan(afterDrag.end);
      expect(afterDrag.end).toBeCloseTo(end, 3);

      const startHandle = byTestId(container, "document-timeline-slider-start");
      for (let press = 0; press < 5; press += 1) {
        act(() => {
          startHandle.dispatchEvent(
            new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "ArrowRight" })
          );
        });
      }
      const afterKeys = readWindow(container);
      expect(afterKeys.x).toBeLessThan(afterKeys.end);
      expect(afterKeys.end).toBeCloseTo(end, 3);
      expect(Number(startHandle.getAttribute("aria-valuenow"))).toBeLessThanOrEqual(
        Number(startHandle.getAttribute("aria-valuemax"))
      );

      unmount();
    });

    it("recenters the window when the band is pressed", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );

      act(() => {
        container
          .querySelector('[aria-label="Zoom in timeline"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      const before = readWindow(container);
      const band = byTestId(container, "document-timeline-overview-band");
      const bandRight = Number(band.getAttribute("x")) + Number(band.getAttribute("width"));

      act(() => {
        band.dispatchEvent(pointer("pointerdown", bandRight - 1));
      });

      const after = readWindow(container);
      expect(after.end - after.x).toBeCloseTo(before.end - before.x, 3);
      expect(after.end).toBeCloseTo(bandRight, 3);

      unmount();
    });

    it("draws one miniature tick per document in its report type's row", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );

      const ticks = [...container.querySelectorAll("[data-testid='document-timeline-overview-tick']")];
      expect(ticks).toHaveLength(6);
      expect(ticks.filter((tick) => tick.dataset.row === "Clinical note")).toHaveLength(3);

      // Miniature positions never move with the viewport.
      const before = ticks.map((tick) => tick.getAttribute("x"));
      act(() => {
        container
          .querySelector('[aria-label="Zoom in timeline"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(
        [...container.querySelectorAll("[data-testid='document-timeline-overview-tick']")].map(
          (tick) => tick.getAttribute("x")
        )
      ).toEqual(before);

      unmount();
    });

    it("pans with the header buttons and disables each at its end of the range", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );
      const button = (label) => container.querySelector(`[aria-label="${label}"]`);
      const click = (label) =>
        act(() => {
          button(label).dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });

      expect(button("Pan timeline earlier").disabled).toBe(true);
      expect(button("Pan timeline later").disabled).toBe(true);

      click("Zoom in timeline");
      click("Zoom in timeline");
      expect(container.textContent).toContain("225%");
      const centered = readWindow(container);

      click("Pan timeline later");
      const panned = readWindow(container);
      const windowWidth = centered.end - centered.x;
      // One step is 20% of the visible window, not of the whole range.
      expect(panned.x - centered.x).toBeCloseTo(windowWidth * 0.2, 3);

      for (let press = 0; press < 10; press += 1) {
        if (!button("Pan timeline later").disabled) {
          click("Pan timeline later");
        }
      }
      expect(button("Pan timeline later").disabled).toBe(true);
      expect(button("Pan timeline earlier").disabled).toBe(false);

      unmount();
    });


    it("announces the selected range once the reader stops changing it", () => {
      jest.useFakeTimers();
      const { container, unmount } = renderComponent(
        <PatientDocumentsCard timelineData={buildLongTimelineData()} />
      );
      try {
        const status = byTestId(container, "document-timeline-range-status");
        expect(status.getAttribute("aria-live")).toBe("polite");
        expect(status.textContent).toBe("");

        act(() => {
          container
            .querySelector('[aria-label="Zoom in timeline"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
        expect(status.textContent).toBe("");

        act(() => {
          jest.advanceTimersByTime(300);
        });
        expect(status.textContent).toMatch(
          /^Showing [A-Z][a-z]{2} \d{1,2}, 2010 to [A-Z][a-z]{2} \d{1,2}, 201[01]$/
        );
      } finally {
        unmount();
        jest.useRealTimers();
      }
    });
  });

  it("hides an episode when its dropdown is set to hidden in collapsed-date mode", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildCollapsedTimelineData()} />
    );

    const collapsedModeFilter = container.querySelector("select");
    expect(collapsedModeFilter).not.toBeNull();

    act(() => {
      collapsedModeFilter.value = "__hidden__";
      collapsedModeFilter.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
    });

    expect(
      container.querySelector("[data-testid='document-timeline-hidden-note']").textContent
    ).toBe("2 of 2 documents hidden");

    unmount();
  });

  it("hides the timeline chart when all document timestamps collapse to one value", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildCollapsedTimelineData()} />
    );

    expect(container.querySelector('svg[aria-label="Patient document timeline chart"]')).toBeNull();
    expect(container.querySelectorAll("select")).toHaveLength(1);
    expect(container.textContent).toContain("Timeline chart is hidden because all documents share one timestamp");

    unmount();
  });

  it("selects a document when chosen from an episode dropdown in collapsed-date mode", () => {
    const onSelectDocument = jest.fn();
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard
        timelineData={buildCollapsedTimelineData()}
        onSelectDocument={onSelectDocument}
      />
    );

    const collapsedModeFilter = container.querySelector("select");
    expect(collapsedModeFilter).not.toBeNull();

    act(() => {
      collapsedModeFilter.value = "patient-collapsed_16032025025912_D_2";
      collapsedModeFilter.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
    });

    expect(onSelectDocument).toHaveBeenCalledWith("patient-collapsed_16032025025912_D_2");
    unmount();
  });

  it("collapses to its header, hiding the timeline chart", () => {
    const onToggleExpanded = jest.fn();
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard
        timelineData={buildTimelineData()}
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        collapsiblePanelId="timeline-panel-body"
      />
    );

    const toggle = container.querySelector(
      'button[aria-label="Expand Patient Document Timeline section"]'
    );
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    // The body is not on the page now, so nothing may point at it.
    expect(toggle.getAttribute("aria-controls")).toBeNull();
    expect(
      container.querySelector('svg[aria-label="Patient document timeline chart"]')
    ).toBeNull();
    expect(container.querySelector("#timeline-panel-body")).toBeNull();

    act(() => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    unmount();
  });

  it("offers Reset selection, enabled only while something is selected", () => {
    const onResetSelection = jest.fn();
    const nothing = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} onResetSelection={onResetSelection} />
    );
    const idle = nothing.container.querySelector("[data-testid='document-timeline-reset-selection']");
    expect(idle.textContent).toBe("Reset selection");
    expect(idle.disabled).toBe(true);
    nothing.unmount();

    const selected = renderComponent(
      <PatientDocumentsCard
        timelineData={buildTimelineData()}
        selectedDocumentId="doc-1"
        eventRelatedDocumentIds={["doc-2"]}
        onResetSelection={onResetSelection}
      />
    );
    const button = selected.container.querySelector(
      "[data-testid='document-timeline-reset-selection']"
    );
    expect(button.disabled).toBe(false);
    act(() => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onResetSelection).toHaveBeenCalledTimes(1);
    selected.unmount();
  });

  it("draws a different marker shape for each episode, in the chart and in the key", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );
    const shape = (id) =>
      container.querySelector(`.patient-timeline-point[data-document-id="${id}"]`).getAttribute("d");
    expect(shape("doc-1")).toBe(shape("doc-2"));
    expect(shape("doc-1")).not.toBe(shape("doc-3"));
    const keyShapes = [...container.querySelectorAll("[data-episode-marker] path")].map((path) =>
      path.getAttribute("d")
    );
    expect(keyShapes).toHaveLength(EPISODE_ORDER.length);
    expect(new Set(keyShapes).size).toBe(EPISODE_ORDER.length);
    const allShapes = EPISODE_ORDER.map((episode) => getEpisodeMarkerPath(episode, 4));
    expect(new Set(allShapes).size).toBe(EPISODE_ORDER.length);
    unmount();
  });

  it("hides and shows an episode from the key, and says how many documents are hidden (#45)", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );
    const toggle = () => container.querySelector("[data-episode-toggle='Diagnostic']");
    const note = () =>
      container.querySelector("[data-testid='document-timeline-hidden-note']").textContent;
    const shownIds = () =>
      [...container.querySelectorAll(".patient-timeline-point")]
        .map((point) => point.getAttribute("data-document-id"))
        .sort();
    const height = () =>
      container.querySelector('svg[aria-label="Patient document timeline chart"]').getAttribute("viewBox");
    const fullHeight = height();

    // Everything is shown at first.
    expect(shownIds()).toEqual(["doc-1", "doc-2", "doc-3"]);
    expect(note()).toBe("");
    expect(toggle().tagName).toBe("BUTTON");
    expect(toggle().getAttribute("aria-pressed")).toBe("true");

    act(() => toggle().click());
    expect(shownIds()).toEqual(["doc-3"]);
    expect(note()).toBe("2 of 3 documents hidden");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    // The key keeps the hidden episode, with its count, and the rows stay where they were.
    expect(toggle().textContent).toBe("Diagnostic (2)");
    expect(height()).toBe(fullHeight);

    act(() => toggle().click());
    expect(shownIds()).toEqual(["doc-1", "doc-2", "doc-3"]);
    expect(note()).toBe("");
    unmount();
  });

  it("lists all six episodes in order; one without documents can't be pressed (#87, #88)", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );
    const toggles = [...container.querySelectorAll("[data-episode-toggle]")];
    expect(toggles.map((node) => node.dataset.episodeToggle)).toEqual(EPISODE_ORDER);

    const empty = toggles.find((node) => node.dataset.episodeToggle === "Treatment");
    expect(empty.disabled).toBe(true);
    // The accessible name is the text: it says why the button is off.
    expect(empty.textContent).toBe("Treatment (0), no documents");
    expect(empty.hasAttribute("aria-pressed")).toBe(false);
    expect(empty.querySelector("path").getAttribute("fill")).toBe("none");

    // Hidden by the reader: still a button, with the crossed-out eye in place of the marker.
    const hidden = toggles.find((node) => node.dataset.episodeToggle === "Diagnostic");
    act(() => hidden.click());
    expect(hidden.disabled).toBe(false);
    expect(hidden.querySelector("[data-episode-marker]")).toBeNull();
    expect(hidden.querySelector("[data-testid='VisibilityOffOutlinedIcon']")).not.toBeNull();
    expect(empty.querySelector("[data-episode-marker]")).not.toBeNull();
    unmount();
  });

  // Two diagnostic notes and a treatment note a day apart, and one two years later.
  const buildStackedData = () =>
    transformDocumentTimeline({
      patientId: "patient-stacks",
      patientName: "Stacks",
      documents: [
        ["s-1", "20200101", "Diagnostic"],
        ["s-2", "20200103", "Diagnostic"],
        ["s-3", "20200102", "Treatment"],
        ["s-4", "20220101", "Diagnostic"],
      ].map(([id, day, episode]) => ({
        id,
        name: `Name ${id}`,
        date: `${day}1030`,
        type: "Clinical note",
        episode,
      })),
    });

  it("explains stacked markers in the key, only when the timeline has a stack (#42, #90)", () => {
    // Two episodes: each keeps its own marker, so there is nothing to collapse.
    const data = buildStackedData();
    const without = (...ids) => ({
      ...data,
      reportData: data.reportData.filter(({ id }) => !ids.includes(id)),
    });
    const view = renderComponent(<PatientDocumentsCard timelineData={without("s-2")} />);
    const key = view.container.querySelector("[data-testid='document-timeline-stack-key']");
    expect(key.textContent).toBe("Stacked");
    // The explanation is a tooltip that the keyboard can reach.
    expect(key.tabIndex).toBe(0);
    expect(key.getAttribute("aria-label")).toBe(
      "Stacked markers are separate documents, close in date. Zoom in to spread them out."
    );
    expect(
      view.container.querySelector("[data-testid='document-timeline-stack-toggle']")
    ).toBeNull();
    view.unmount();

    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={without("s-2", "s-3")} />
    );
    expect(container.querySelector("[data-testid='document-timeline-stack-key']")).toBeNull();
    expect(container.querySelector("[data-testid='document-timeline-stack-toggle']")).toBeNull();
    unmount();
  });

  describe("collapsed stacks (#43)", () => {
    const setup = (props = {}) => {
      const onSelectDocument = jest.fn();
      const view = renderComponent(
        <PatientDocumentsCard
          timelineData={buildStackedData()}
          onSelectDocument={onSelectDocument}
          {...props}
        />
      );
      const { container } = view;
      const toggle = () =>
        container.querySelector("[data-testid='document-timeline-stack-toggle']");
      const markers = () =>
        [...container.querySelectorAll(".patient-timeline-point")].map(
          (node) => `${node.dataset.documentId}:${node.dataset.documentCount}`
        );
      const stack = () => container.querySelector(".patient-timeline-point[aria-haspopup='menu']");
      const items = () => [...document.querySelectorAll("[role='menuitem']")];
      const key = (node, type, name) =>
        act(() => {
          node.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
        });
      return { ...view, onSelectDocument, toggle, markers, stack, items, key };
    };

    it("collapses each episode's stack into one marker with a number, and expands it again", () => {
      const { container, unmount, toggle, markers } = setup();
      const height = () =>
        Number(
          container
            .querySelector('svg[aria-label="Patient document timeline chart"]')
            .getAttribute("viewBox")
            .split(" ")[3]
        );
      const status = () =>
        container.querySelector("[data-testid='document-timeline-stack-status']").textContent;
      const expandedHeight = height();
      expect(markers()).toEqual(["s-1:1", "s-3:1", "s-2:1", "s-4:1"]);
      expect(toggle().getAttribute("aria-label")).toBe("Collapse stacks");
      expect(toggle().getAttribute("aria-pressed")).toBe("false");
      expect(status()).toBe("");

      act(() => toggle().click());
      expect(markers()).toEqual(["s-1:2", "s-3:1", "s-4:1"]);
      expect(toggle().getAttribute("aria-pressed")).toBe("true");
      expect(
        [...container.querySelectorAll(".patient-timeline-stack-count")].map((n) => n.textContent)
      ).toEqual(["2"]);
      expect(status()).toContain("Stacks collapsed");
      expect(height()).toBeLessThan(expandedHeight);
      // Collapsing hides nothing.
      expect(container.textContent).toContain("4 docs");
      expect(
        container.querySelector("[data-testid='document-timeline-hidden-note']").textContent
      ).toBe("");

      const hide = container.querySelector("[data-episode-toggle='Diagnostic']");
      act(() => hide.click());
      expect(markers()).toEqual(["s-3:1"]);
      expect(
        container.querySelector("[data-testid='document-timeline-hidden-note']").textContent
      ).toBe("3 of 4 documents hidden");
      act(() => hide.click());

      act(() => toggle().click());
      expect(markers()).toEqual(["s-1:1", "s-3:1", "s-2:1", "s-4:1"]);
      expect(height()).toBe(expandedHeight);
      unmount();
    });

    it("lists a stack's documents in date order and opens the chosen one", () => {
      const { unmount, toggle, stack, items, onSelectDocument } = setup({
        selectedDocumentId: "s-2",
      });
      act(() => toggle().click());
      expect(stack().dataset.selected).toBe("true");
      expect(stack().getAttribute("aria-label")).toBe(
        "2 documents. Type Clinical note. Episode Diagnostic. Dates Jan 1, 2020 to Jan 3, 2020. Includes the open document, Name s-2. Select to list them"
      );

      act(() => stack().dispatchEvent(new MouseEvent("click", { bubbles: true })));
      expect(onSelectDocument).not.toHaveBeenCalled();
      expect(items().map((item) => item.getAttribute("aria-label"))).toEqual([
        "Jan 1, 2020 · Clinical note, Name s-1",
        "Jan 3, 2020 · Clinical note, Name s-2, currently open",
      ]);
      act(() => items()[0].click());
      expect(onSelectDocument.mock.calls).toEqual([["s-1"]]);
      expect(document.activeElement).toBe(stack());
      unmount();
    });

    it("opens the list with Enter, and with Space only when the key is let go", () => {
      const { unmount, toggle, stack, items, key, onSelectDocument } = setup();
      act(() => toggle().click());
      act(() => stack().focus());
      key(stack(), "keydown", " ");
      // Letting go of Space on a list that is already open would open its first document.
      expect(items()).toHaveLength(0);
      key(stack(), "keyup", " ");
      expect(items()).toHaveLength(2);
      expect(onSelectDocument).not.toHaveBeenCalled();
      unmount();

      const other = setup();
      act(() => other.toggle().click());
      act(() => other.stack().focus());
      other.key(other.stack(), "keydown", "Enter");
      expect(other.items()).toHaveLength(2);
      other.unmount();
    });

    it("stays collapsed from document to document, and starts expanded for another patient", () => {
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      const pressed = () =>
        container
          .querySelector("[data-testid='document-timeline-stack-toggle']")
          .getAttribute("aria-pressed");
      const data = buildStackedData();
      act(() => root.render(<PatientDocumentsCard timelineData={data} />));
      act(() =>
        container.querySelector("[data-testid='document-timeline-stack-toggle']").click()
      );
      act(() => root.render(<PatientDocumentsCard timelineData={data} selectedDocumentId="s-4" />));
      expect(pressed()).toBe("true");
      const next = {
        ...data,
        reportData: data.reportData.map((report) => ({ ...report, id: `next-${report.id}` })),
      };
      act(() => root.render(<PatientDocumentsCard timelineData={next} />));
      expect(pressed()).toBe("false");
      act(() => root.unmount());
      container.remove();
    });

    it("keeps the number readable on every episode's color in every theme", () => {
      THEME_OPTIONS.forEach(({ key }) => {
        const colors = getTimelineSvgColors(getThemeByKey(key));
        EPISODE_ORDER.forEach((episode) => {
          const color = colors.episodeColor(episode, EPISODE_COLORS[episode]);
          expect(getContrastRatio(colors.episodeTextColor(color), color)).toBeGreaterThanOrEqual(
            WCAG_AA_TEXT_CONTRAST
          );
        });
      });
    });
  });

  it("gives every episode its own color, readable on every theme's chart (#41)", () => {
    THEME_OPTIONS.forEach(({ key }) => {
      const colors = getTimelineSvgColors(getThemeByKey(key));
      const episodeColors = EPISODE_ORDER.map((episode) =>
        colors.episodeColor(episode, EPISODE_COLORS[episode])
      );
      expect(new Set(episodeColors).size).toBe(EPISODE_ORDER.length);
      episodeColors.forEach((color) => {
        expect(getContrastRatio(color, TIMELINE_THEME_BACKGROUNDS[key])).toBeGreaterThanOrEqual(
          WCAG_UI_CONTRAST
        );
      });
    });
  });

  it("exposes the chart as a group, so its documents and sliders are not hidden", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentsCard timelineData={buildTimelineData()} />
    );
    const chart = container.querySelector('svg[aria-label="Patient document timeline chart"]');
    expect(chart.getAttribute("role")).toBe("group");
    expect(container.querySelector("h2").textContent).toBe("Patient Document Timeline");
    unmount();
  });
});
