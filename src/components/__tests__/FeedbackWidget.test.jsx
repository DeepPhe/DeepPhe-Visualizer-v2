/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FeedbackWidget, { BUG_REPORT_URL } from "../FeedbackWidget";

describe("FeedbackWidget", () => {
  it("offers a bug report link to the GitHub issues page beside Feedback", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(<FeedbackWidget />));

    const bugLink = container.querySelector(`a[href="${BUG_REPORT_URL}"]`);
    expect(BUG_REPORT_URL).toBe("https://github.com/DeepPhe/DeepPhe-Visualizer-v2/issues");
    expect(bugLink).not.toBeNull();
    expect(bugLink.textContent).toContain("Report a bug");
    expect(bugLink.getAttribute("target")).toBe("_blank");
    expect(bugLink.getAttribute("rel")).toBe("noopener noreferrer");
    expect(container.querySelector('[aria-label="Give feedback about this tool"]')).not.toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
