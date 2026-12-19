/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { BUG_REPORT_URL } from "../components/FeedbackWidget";

jest.mock("../views/filters", () => () => <div>filters view</div>);

function renderApp() {
  const App = require("../App").default;
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<App />);
  });
  return { container, root };
}

describe("App feedback widget", () => {
  const original = process.env.REACT_APP_REAL_DATA;
  let rendered;

  afterEach(() => {
    act(() => rendered.root.unmount());
    rendered.container.remove();
    if (original === undefined) {
      delete process.env.REACT_APP_REAL_DATA;
    } else {
      process.env.REACT_APP_REAL_DATA = original;
    }
  });

  it("shows Report a bug and Feedback by default", () => {
    delete process.env.REACT_APP_REAL_DATA;
    rendered = renderApp();
    expect(rendered.container.querySelector(`a[href="${BUG_REPORT_URL}"]`)).not.toBeNull();
    expect(rendered.container.textContent).toContain("Feedback");
  });

  it("leaves them out of a real-data build", () => {
    process.env.REACT_APP_REAL_DATA = "true";
    rendered = renderApp();
    expect(rendered.container.textContent).toContain("filters view");
    expect(rendered.container.querySelector(`a[href="${BUG_REPORT_URL}"]`)).toBeNull();
    expect(rendered.container.textContent).not.toContain("Feedback");
  });
});
