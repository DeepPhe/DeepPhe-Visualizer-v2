/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FeedbackWidget from "../FeedbackWidget";

describe("FeedbackWidget", () => {
  const original = process.env.REACT_APP_REAL_DATA;
  let container;
  let root;

  const render = () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<FeedbackWidget />));
  };

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    if (original === undefined) {
      delete process.env.REACT_APP_REAL_DATA;
    } else {
      process.env.REACT_APP_REAL_DATA = original;
    }
  });

  it("shows Feedback as its only button, and opens the form", () => {
    delete process.env.REACT_APP_REAL_DATA;
    render();
    const controls = container.querySelectorAll("a, button");
    expect(controls).toHaveLength(1);
    expect(controls[0].textContent).toBe("Feedback");
    expect(controls[0].getAttribute("aria-label")).toBe("Give feedback about this tool");

    act(() => controls[0].click());
    expect(document.querySelector('[role="dialog"]').textContent).toContain("Share your thoughts");
  });

  it("is left out of a real-data build", () => {
    process.env.REACT_APP_REAL_DATA = "true";
    render();
    expect(container.textContent).toBe("");
  });
});
