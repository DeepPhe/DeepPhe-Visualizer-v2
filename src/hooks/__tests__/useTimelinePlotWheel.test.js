/* eslint-disable testing-library/no-unnecessary-act */
import React, { useRef, useState } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import useTimelinePlotWheel from "../useTimelinePlotWheel";

function Harness({ seen }) {
  const ref = useRef(null);
  const [viewport, setViewport] = useState({ zoom: 1, panRatio: 0 });
  useTimelinePlotWheel({
    targetRef: ref,
    viewport,
    setViewport,
    getPlotGeometry: () => ({ anchorFraction: 0.5, plotWidthPx: 1000 }),
  });
  // eslint-disable-next-line no-param-reassign
  seen.current = viewport;
  return React.createElement("div", { ref, "data-testid": "plot" });
}

function wheel(target, init) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

describe("useTimelinePlotWheel", () => {
  it("zooms on Ctrl + wheel, stops the page zooming, and lets plain scrolling through", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const seen = { current: null };
    act(() => root.render(React.createElement(Harness, { seen })));
    const plot = container.querySelector("[data-testid='plot']");

    const pinch = wheel(plot, { ctrlKey: true, deltaY: -40 });
    expect(pinch.defaultPrevented).toBe(true);
    expect(seen.current.zoom).toBeGreaterThan(1);

    // Two quick events before a render still add up.
    const afterOne = seen.current.zoom;
    act(() => {
      plot.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -40 }));
      plot.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -40 }));
    });
    expect(seen.current.zoom).toBeGreaterThan(afterOne * 1.1);

    const scroll = wheel(plot, { deltaY: 60 });
    expect(scroll.defaultPrevented).toBe(false);

    act(() => root.unmount());
    container.remove();
  });
});
