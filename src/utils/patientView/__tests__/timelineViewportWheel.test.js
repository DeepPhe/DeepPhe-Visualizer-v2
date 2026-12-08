import { MAX_ZOOM, ZOOM_STEP, viewportFromWheel } from "../timelineViewport";

const FULL = { zoom: 1, panRatio: 0 };

describe("viewportFromWheel", () => {
  it("leaves plain vertical scrolling to the page", () => {
    expect(viewportFromWheel(FULL, { deltaY: 100 })).toBeNull();
    expect(viewportFromWheel({ zoom: 4, panRatio: 0.2 }, { deltaY: -40 }, { plotWidthPx: 800 })).toBeNull();
  });

  it("zooms in on a pinch out (Ctrl + negative deltaY) and out on a pinch in", () => {
    const zoomedIn = viewportFromWheel(FULL, { ctrlKey: true, deltaY: -20 });
    expect(zoomedIn.zoom).toBeGreaterThan(1);
    const zoomedOut = viewportFromWheel({ zoom: 4, panRatio: 0 }, { ctrlKey: true, deltaY: 20 });
    expect(zoomedOut.zoom).toBeLessThan(4);
  });

  it("treats Cmd + wheel like Ctrl + wheel, and caps one notch at one button step", () => {
    const next = viewportFromWheel(FULL, { metaKey: true, deltaY: -10000 });
    expect(next.zoom).toBeCloseTo(ZOOM_STEP);
    const lineMode = viewportFromWheel(FULL, { ctrlKey: true, deltaY: -3, deltaMode: 1 });
    expect(lineMode.zoom).toBeGreaterThan(1);
  });

  it("keeps the date under the pointer in place while zooming", () => {
    const anchorFraction = 0.25;
    const before = { zoom: 2, panRatio: 0.3 };
    const dateUnderPointer = before.panRatio + anchorFraction / before.zoom;
    const after = viewportFromWheel(before, { ctrlKey: true, deltaY: -50 }, { anchorFraction });
    expect(after.panRatio + anchorFraction / after.zoom).toBeCloseTo(dateUnderPointer);
  });

  it("never zooms past the limits", () => {
    expect(viewportFromWheel({ zoom: MAX_ZOOM, panRatio: 0 }, { ctrlKey: true, deltaY: -100 }).zoom).toBe(MAX_ZOOM);
    expect(viewportFromWheel(FULL, { ctrlKey: true, deltaY: 100 }).zoom).toBe(1);
  });

  it("pans a zoomed chart with a sideways swipe or Shift + wheel, following the fingers", () => {
    const start = { zoom: 2, panRatio: 0.2 };
    const swiped = viewportFromWheel(start, { deltaX: 100, deltaY: 5 }, { plotWidthPx: 1000 });
    expect(swiped.panRatio).toBeCloseTo(0.2 + 100 / (1000 * 2));
    const shifted = viewportFromWheel(start, { shiftKey: true, deltaY: -100 }, { plotWidthPx: 1000 });
    expect(shifted.panRatio).toBeCloseTo(0.2 - 100 / (1000 * 2));
  });

  it("does not take sideways swipes on an unzoomed chart", () => {
    expect(viewportFromWheel(FULL, { deltaX: 100 }, { plotWidthPx: 1000 })).toBeNull();
  });
});
