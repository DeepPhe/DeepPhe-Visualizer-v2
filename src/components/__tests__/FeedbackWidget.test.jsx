/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FeedbackWidget from "../FeedbackWidget";

describe("FeedbackWidget", () => {
  it("shows Feedback as its only button", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(<FeedbackWidget />));

    const controls = container.querySelectorAll("a, button");
    expect(controls).toHaveLength(1);
    expect(controls[0].textContent).toBe("Feedback");
    expect(controls[0].getAttribute("aria-label")).toBe("Give feedback about this tool");

    act(() => root.unmount());
    container.remove();
  });
});
