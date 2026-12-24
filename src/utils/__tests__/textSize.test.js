/* eslint-disable testing-library/no-unnecessary-act */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { applyTextScale, getTextScale, stepTextScale, useTextScale } from "../textSize";
import { getTimelineFrame, TIMELINE_PLOT_INSET } from "../../constants/timelineFrame";
import { getTimelineTypeScale } from "../../constants/typography";

const KEY = "filterPageFontScale";
const getRootSize = () => document.documentElement.style.fontSize;

beforeEach(() => {
  localStorage.clear();
  applyTextScale();
});

describe("the Text size setting", () => {
  it("sets the root element's size, which every text size is relative to", () => {
    expect(getRootSize()).toBe("");
    localStorage.setItem(KEY, "1.5");
    applyTextScale();
    expect(getRootSize()).toBe("150%");
  });

  it("steps through the options, saves the choice, and stops at either end", () => {
    stepTextScale(1);
    expect(localStorage.getItem(KEY)).toBe("1.1");
    expect(getRootSize()).toBe("110%");
    for (let press = 0; press < 5; press += 1) {
      stepTextScale(1);
    }
    expect(getTextScale()).toBe(1.5);
    for (let press = 0; press < 9; press += 1) {
      stepTextScale(-1);
    }
    expect(getTextScale()).toBe(0.75);
  });

  it("reads anything it does not offer as 100%", () => {
    ["", "nope", "7", "-1"].forEach((stored) => {
      localStorage.setItem(KEY, stored);
      expect(getTextScale()).toBe(1);
    });
  });

  it("follows a change made in another tab", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const Readout = () => React.createElement("p", null, useTextScale());
    act(() => root.render(React.createElement(Readout)));
    expect(container.textContent).toBe("1");

    localStorage.setItem(KEY, "1.25");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(container.textContent).toBe("1.25");
    expect(getRootSize()).toBe("125%");
    act(() => root.unmount());
  });
});

describe("a timeline at a larger text size", () => {
  it("is laid out narrower and drawn larger, so both timelines keep one frame", () => {
    expect(getTimelineFrame(1200)).toEqual({ scale: 1, width: 1200, compact: false });
    expect(getTimelineFrame(1200, 1.5)).toEqual({ scale: 1.5, width: 800, compact: false });
    // The text is enlarged by the drawing, not a second time here.
    expect(getTimelineTypeScale(1.5)).toEqual(getTimelineTypeScale(1));
  });

  it("only shrinks its text under 100%", () => {
    expect(getTimelineFrame(1200, 0.75)).toEqual({ scale: 1, width: 1200, compact: false });
    expect(getTimelineTypeScale(0.75).rowLabelFont).toBe(9);
  });

  it("turns compact sooner, because its label column is wider", () => {
    expect(getTimelineFrame(650).compact).toBe(false);
    expect(getTimelineFrame(650, 1.5).compact).toBe(true);
    expect(getTimelineFrame(620 + TIMELINE_PLOT_INSET.left / 2, 1.5).compact).toBe(false);
  });
});
